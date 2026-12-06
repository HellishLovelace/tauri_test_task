import { atom } from "jotai";

export type NoteId = string;

/** Currently selected note; `null` when nothing is selected. */
export const selectedNoteIdAtom = atom<NoteId | null>(null);
