import { useStore } from "jotai";
import { useCallback, useEffect, useState } from "react";
import {
  draftsAtom,
  noteSaveManager,
  type Note,
  type NoteDraft,
  type NoteId,
} from "../../state/notes";

export type { NoteDraft };

/**
 * Initial editor content, read once on mount: an unsaved draft from `draftsAtom`
 * wins over the (possibly stale) note from the list. The editor does not
 * subscribe to drafts afterwards, so typing never re-renders it from the atom.
 */
export function useInitialDraft(note: Note): NoteDraft {
  const store = useStore();
  const [initialDraft] = useState(
    () => store.get(draftsAtom)[note.id] ?? { title: note.title, body: note.body },
  );
  return initialDraft;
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
