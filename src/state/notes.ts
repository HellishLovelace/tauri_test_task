import { atom } from "jotai";
import {
  createNote,
  deleteNote,
  getNotes,
  toAppError,
  updateNote,
  type Note,
  type NoteId,
} from "../api/tauri";
import { SaveManager, type NoteDraft, type SaveStatus } from "../features/autosave/saveManager";
import { pushErrorAtom } from "./errors";
import { mergeNotes } from "./mergeNotes";
import { appStore } from "./store";

export type { Note, NoteId };

export type NotesStatus = "idle" | "loading" | "ready" | "error";

export const notesAtom = atom<Note[]>([]);

export const notesStatusAtom = atom<NotesStatus>("idle");

/** Currently selected note; `null` when nothing is selected. Survives page navigation. */
export const selectedNoteIdAtom = atom<NoteId | null>(null);

/** Notes as shown in the list: most recently updated first. */
export const sortedNotesAtom = atom((get) =>
  [...get(notesAtom)].sort((a, b) => b.updatedAt - a.updatedAt),
);

export const selectedNoteAtom = atom((get) => {
  const id = get(selectedNoteIdAtom);
  return id === null ? null : (get(notesAtom).find((note) => note.id === id) ?? null);
});

/**
 * Merges a note confirmed by the backend into the list.
 * Older responses never overwrite newer data. Editor inputs keep their own draft state.
 */
export const applySavedNoteAtom = atom(null, (_get, set, saved: Note) => {
  set(notesAtom, (notes) =>
    notes.map((note) => (note.id === saved.id && saved.updatedAt >= note.updatedAt ? saved : note)),
  );
});

export type { NoteDraft, SaveStatus };

const draftsWritableAtom = atom<Partial<Record<NoteId, NoteDraft>>>({});

/**
 * Unsaved drafts per note, mirrored from the save manager (read-only for the UI).
 * A missing key means the note has no edits waiting to be confirmed by the backend.
 */
export const draftsAtom = atom((get) => get(draftsWritableAtom));

/** Save status per note, mirrored from the save manager. Missing key means "idle". */
export const saveStatusesAtom = atom<Partial<Record<NoteId, SaveStatus>>>({});

export const selectedNoteSaveStatusAtom = atom((get): SaveStatus => {
  const id = get(selectedNoteIdAtom);
  return id === null ? "idle" : (get(saveStatusesAtom)[id] ?? "idle");
});

/** Removes a note from the list; if it was selected, selects its neighbor (or nothing). */
export const removeNoteLocallyAtom = atom(null, (get, set, noteId: NoteId) => {
  if (get(selectedNoteIdAtom) === noteId) {
    const ordered = get(sortedNotesAtom);
    const index = ordered.findIndex((note) => note.id === noteId);
    const neighbor = ordered[index + 1] ?? ordered[index - 1] ?? null;
    set(selectedNoteIdAtom, neighbor?.id ?? null);
  }
  set(notesAtom, (notes) => notes.filter((note) => note.id !== noteId));
});

/** App-wide autosave manager: one debounce timer, draft and request queue per note. */
export const noteSaveManager = new SaveManager({
  save: updateNote,
  onSaved: (note) => appStore.set(applySavedNoteAtom, note),
  onError: (noteId, error) => {
    if (error.kind === "notFound") {
      // The note no longer exists in the backend: drop it and its unsaved draft
      // instead of retrying a save that can never succeed.
      void noteSaveManager.cancel(noteId);
      appStore.set(removeNoteLocallyAtom, noteId);
      appStore.set(pushErrorAtom, {
        ...error,
        context: "Заметка была удалена, правки не сохранены",
      });
      return;
    }
    appStore.set(pushErrorAtom, { ...error, context: "Не удалось сохранить заметку" });
  },
  onDraftChange: (noteId, draft) =>
    appStore.set(draftsWritableAtom, (drafts) =>
      draft === null
        ? Object.fromEntries(Object.entries(drafts).filter(([id]) => id !== noteId))
        : { ...drafts, [noteId]: draft },
    ),
  onStatusChange: (noteId, status) =>
    appStore.set(saveStatusesAtom, (statuses) =>
      status === "idle"
        ? Object.fromEntries(Object.entries(statuses).filter(([id]) => id !== noteId))
        : { ...statuses, [noteId]: status },
    ),
});

/** Loads notes once; repeated calls while loading or after success are ignored. */
export const loadNotesAtom = atom(null, async (get, set) => {
  const status = get(notesStatusAtom);
  if (status === "loading" || status === "ready") {
    return;
  }
  set(notesStatusAtom, "loading");
  try {
    const notes = await getNotes();
    // Merge instead of replacing: notes may have been created (e.g. from the menu) while loading.
    set(notesAtom, (current) => mergeNotes(current, notes));
    set(notesStatusAtom, "ready");
  } catch (error) {
    set(notesStatusAtom, "error");
    set(pushErrorAtom, { ...toAppError(error), context: "Не удалось загрузить заметки" });
  }
});

/**
 * Adds a freshly created note (from the UI button or the native menu) and selects it.
 * The edits of the previously selected note are flushed first; they stay bound to its id.
 */
export const addCreatedNoteAtom = atom(null, (get, set, note: Note) => {
  const previousId = get(selectedNoteIdAtom);
  if (previousId !== null && previousId !== note.id) {
    void noteSaveManager.flush(previousId);
  }
  set(notesAtom, (notes) => mergeNotes(notes, [note]));
  set(selectedNoteIdAtom, note.id);
});

export const createNoteAtom = atom(null, async (_get, set) => {
  try {
    const note = await createNote();
    set(addCreatedNoteAtom, note);
  } catch (error) {
    set(pushErrorAtom, { ...toAppError(error), context: "Не удалось создать заметку" });
  }
});

export const deleteNoteAtom = atom(null, async (_get, set, noteId: NoteId) => {
  // Pending edits of a deleted note must not be saved (and must not resurrect it).
  await noteSaveManager.cancel(noteId);
  try {
    await deleteNote(noteId);
  } catch (error) {
    const appError = toAppError(error);
    set(pushErrorAtom, { ...appError, context: "Не удалось удалить заметку" });
    // A note the backend no longer has is dropped locally too; other errors keep it.
    if (appError.kind !== "notFound") {
      return;
    }
  }

  set(removeNoteLocallyAtom, noteId);
});
