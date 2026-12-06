import { atom } from "jotai";
import {
  createNote,
  deleteNote,
  getNotes,
  toAppError,
  updateNote,
  type Note,
  type NoteId,
  type UpdateNoteParams,
} from "../api/tauri";
import { pushErrorAtom } from "./errors";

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

/** Loads notes once; repeated calls while loading or after success are ignored. */
export const loadNotesAtom = atom(null, async (get, set) => {
  const status = get(notesStatusAtom);
  if (status === "loading" || status === "ready") {
    return;
  }
  set(notesStatusAtom, "loading");
  try {
    const notes = await getNotes();
    set(notesAtom, notes);
    set(notesStatusAtom, "ready");
  } catch (error) {
    set(notesStatusAtom, "error");
    set(pushErrorAtom, toAppError(error));
  }
});

export const createNoteAtom = atom(null, async (_get, set) => {
  try {
    const note = await createNote();
    set(notesAtom, (notes) => [note, ...notes]);
    set(selectedNoteIdAtom, note.id);
  } catch (error) {
    set(pushErrorAtom, toAppError(error));
  }
});

export const deleteNoteAtom = atom(null, async (get, set, noteId: NoteId) => {
  try {
    await deleteNote(noteId);
  } catch (error) {
    const appError = toAppError(error);
    set(pushErrorAtom, appError);
    // A note the backend no longer has is dropped locally too; other errors keep it.
    if (appError.kind !== "notFound") {
      return;
    }
  }

  if (get(selectedNoteIdAtom) === noteId) {
    const ordered = get(sortedNotesAtom);
    const index = ordered.findIndex((note) => note.id === noteId);
    const neighbor = ordered[index + 1] ?? ordered[index - 1] ?? null;
    set(selectedNoteIdAtom, neighbor?.id ?? null);
  }
  set(notesAtom, (notes) => notes.filter((note) => note.id !== noteId));
});

/** Persists a note and merges the saved version into `notesAtom`. */
export const saveNoteAtom = atom(null, async (_get, set, params: UpdateNoteParams) => {
  try {
    const saved = await updateNote(params);
    set(notesAtom, (notes) =>
      notes.map((note) =>
        note.id === saved.id && saved.updatedAt >= note.updatedAt ? saved : note,
      ),
    );
  } catch (error) {
    set(pushErrorAtom, toAppError(error));
  }
});
