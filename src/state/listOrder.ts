import type { Note, NoteId } from "../api/tauri";

/** Most recently updated first. */
export function sortByUpdatedAt(notes: readonly Note[]): Note[] {
  return [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Order of the notes list. With a frozen order (captured when a note is opened)
 * notes keep their positions while being edited, even though saving bumps
 * `updatedAt`; notes missing from the frozen order go on top, newest first.
 * Without a frozen order the list is sorted by `updatedAt`.
 */
export function orderNotes(notes: readonly Note[], frozenOrder: readonly NoteId[] | null): Note[] {
  if (frozenOrder === null) {
    return sortByUpdatedAt(notes);
  }
  const position = new Map(frozenOrder.map((id, index) => [id, index]));
  const known = notes.filter((note) => position.has(note.id));
  const unknown = notes.filter((note) => !position.has(note.id));
  known.sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
  return [...sortByUpdatedAt(unknown), ...known];
}
