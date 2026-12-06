import { useCallback, useEffect } from "react";
import { noteSaveManager, type Note, type NoteId } from "../../state/notes";
import type { NoteDraft } from "./saveManager";

export type { NoteDraft };

/**
 * Initial editor content: an unsaved draft from the save manager wins over the
 * (possibly stale) note from the list.
 */
export function getInitialDraft(note: Note): NoteDraft {
  return noteSaveManager.getDraft(note.id) ?? { title: note.title, body: note.body };
}

/**
 * Connects a note editor to the app-wide save manager.
 * The note id is bound when an edit is scheduled; the note is flushed when the
 * editor switches to another note or unmounts.
 */
export function useNoteAutosave(noteId: NoteId): { scheduleSave: (draft: NoteDraft) => void } {
  const scheduleSave = useCallback(
    (draft: NoteDraft) => noteSaveManager.schedule(noteId, draft),
    [noteId],
  );

  useEffect(
    () => () => {
      void noteSaveManager.flush(noteId);
    },
    [noteId],
  );

  return { scheduleSave };
}
