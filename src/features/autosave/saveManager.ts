/**
 * Framework-agnostic autosave manager for notes.
 *
 * Guarantees:
 * - every note has its own debounce timer and its own draft, so edits are bound to
 *   the note id at the moment of the edit and never leak into another note;
 * - at most one save request per note is in flight; edits made during a request
 *   are coalesced and the latest version is sent after the request completes;
 * - a failed save keeps the draft pending; it is retried on the next edit or flush.
 */
import {
  toAppError,
  type AppError,
  type Note,
  type NoteId,
  type UpdateNoteParams,
} from "../../api/tauri";

export interface NoteDraft {
  title: string;
  body: string;
}

/**
 * Save state of a note:
 * - `pending`: edits are waiting for the debounce timer (or for a request in flight);
 * - `saving`: a request is in flight and there are no newer edits;
 * - `saved`: everything is confirmed by the backend;
 * - `error`: the last save failed, the draft is kept for a retry;
 * - `idle`: the manager knows nothing about the note (e.g. after `cancel`).
 */
export type SaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

export interface SaveManagerOptions {
  save: (params: UpdateNoteParams) => Promise<Note>;
  onSaved?: (note: Note) => void;
  onError?: (noteId: NoteId, error: AppError) => void;
  onStatusChange?: (noteId: NoteId, status: SaveStatus) => void;
  /** Called when the unconfirmed draft of a note (see `getDraft`) changes; `null` when none. */
  onDraftChange?: (noteId: NoteId, draft: NoteDraft | null) => void;
  debounceMs?: number;
}

export const DEFAULT_DEBOUNCE_MS = 500;

interface Entry {
  /** Latest edit that has not been sent yet. */
  draft: NoteDraft | null;
  /** Draft currently being sent. */
  sending: NoteDraft | null;
  timer: ReturnType<typeof setTimeout> | null;
  /** Last value reported through `onDraftChange`. */
  reportedDraft: NoteDraft | null;
  /** Settles (never rejects) when the current request finishes. */
  inFlight: Promise<void> | null;
  cancelled: boolean;
}

export class SaveManager {
  private readonly entries = new Map<NoteId, Entry>();
  private readonly options: SaveManagerOptions;
  private readonly debounceMs: number;

  constructor(options: SaveManagerOptions) {
    this.options = options;
    this.debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  }

  /** Records the latest draft of a note and (re)starts its debounce timer. */
  schedule(noteId: NoteId, draft: NoteDraft): void {
    const entry = this.getOrCreateEntry(noteId);
    entry.draft = { title: draft.title, body: draft.body };
    this.setStatus(noteId, "pending");
    this.reportDraft(noteId, entry);
    this.clearTimer(entry);
    entry.timer = setTimeout(() => {
      entry.timer = null;
      void this.flush(noteId);
    }, this.debounceMs);
  }

  /**
   * Sends the pending draft of a note right away (after any request in flight).
   * Resolves when that save has finished, successfully or not.
   */
  async flush(noteId: NoteId): Promise<void> {
    const entry = this.entries.get(noteId);
    if (!entry) {
      return;
    }
    this.clearTimer(entry);
    while (entry.inFlight) {
      await entry.inFlight;
    }
    if (entry.cancelled || entry.draft === null) {
      return;
    }
    await this.send(noteId, entry);
  }

  /** Flushes every note; resolves when all pending saves have finished. */
  async flushAll(): Promise<void> {
    await Promise.all([...this.entries.keys()].map((noteId) => this.flush(noteId)));
  }

  /**
   * Drops the pending draft of a note (e.g. when the note is deleted) and waits
   * for a request already in flight, whose errors are ignored.
   */
  async cancel(noteId: NoteId): Promise<void> {
    const entry = this.entries.get(noteId);
    if (!entry) {
      return;
    }
    entry.cancelled = true;
    entry.draft = null;
    this.clearTimer(entry);
    this.entries.delete(noteId);
    this.setStatus(noteId, "idle");
    this.reportDraft(noteId, entry);
    if (entry.inFlight) {
      await entry.inFlight;
    }
  }

  /** Whether the note has edits that are not yet confirmed by the backend. */
  hasPending(noteId: NoteId): boolean {
    const entry = this.entries.get(noteId);
    return entry !== undefined && (entry.draft !== null || entry.inFlight !== null);
  }

  /** The most recent unconfirmed draft of a note, if any. */
  getDraft(noteId: NoteId): NoteDraft | null {
    const entry = this.entries.get(noteId);
    return entry?.draft ?? entry?.sending ?? null;
  }

  private send(noteId: NoteId, entry: Entry): Promise<void> {
    const draft = entry.draft;
    if (draft === null) {
      return Promise.resolve();
    }
    entry.draft = null;
    entry.sending = draft;
    this.setStatus(noteId, "saving");

    // Started in a microtask so that `inFlight` is set before the request can settle.
    const request = Promise.resolve().then(async () => {
      try {
        const saved = await this.options.save({ noteId, title: draft.title, body: draft.body });
        if (!entry.cancelled) {
          this.options.onSaved?.(saved);
          // Newer edits made during the request keep the note pending.
          this.setStatus(noteId, entry.draft === null ? "saved" : "pending");
        }
      } catch (error) {
        if (!entry.cancelled) {
          // Keep the failed draft unless a newer edit has already replaced it.
          entry.draft ??= draft;
          this.setStatus(noteId, "error");
          this.reportDraft(noteId, entry);
          this.options.onError?.(noteId, toAppError(error));
        }
      } finally {
        entry.sending = null;
        entry.inFlight = null;
        if (!entry.cancelled) {
          this.reportDraft(noteId, entry);
        }
        this.removeIfIdle(noteId, entry);
      }
    });

    entry.inFlight = request;
    return request;
  }

  /** Reports the current unconfirmed draft if it changed since the last report. */
  private reportDraft(noteId: NoteId, entry: Entry): void {
    const current = entry.cancelled ? null : (entry.draft ?? entry.sending ?? null);
    if (current !== entry.reportedDraft) {
      entry.reportedDraft = current;
      this.options.onDraftChange?.(noteId, current);
    }
  }

  private setStatus(noteId: NoteId, status: SaveStatus): void {
    this.options.onStatusChange?.(noteId, status);
  }

  private getOrCreateEntry(noteId: NoteId): Entry {
    let entry = this.entries.get(noteId);
    if (!entry) {
      entry = {
        draft: null,
        sending: null,
        timer: null,
        reportedDraft: null,
        inFlight: null,
        cancelled: false,
      };
      this.entries.set(noteId, entry);
    }
    return entry;
  }

  private clearTimer(entry: Entry): void {
    if (entry.timer !== null) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }
  }

  private removeIfIdle(noteId: NoteId, entry: Entry): void {
    const idle = entry.draft === null && entry.timer === null && entry.inFlight === null;
    if (idle && this.entries.get(noteId) === entry) {
      this.entries.delete(noteId);
    }
  }
}
