import type { Note } from "../api/tauri";

/**
 * Merges notes by id. For notes present in both lists the one with the newer
 * `updatedAt` wins (ties keep `current`), so a slow `get_notes` response cannot
 * drop or duplicate notes created meanwhile, nor roll back newer local data.
 * Order of the result: `current` first, then notes that are only in `incoming`.
 */
export function mergeNotes(current: readonly Note[], incoming: readonly Note[]): Note[] {
  const incomingById = new Map(incoming.map((note) => [note.id, note]));
  const merged = current.map((note) => {
    const other = incomingById.get(note.id);
    incomingById.delete(note.id);
    return other && other.updatedAt > note.updatedAt ? other : note;
  });
  return [...merged, ...incomingById.values()];
}
