import { useStore } from "jotai";
import { useCallback, useEffect, useRef } from "react";
import { notesAtom, saveNoteAtom, type NoteId } from "../../state/notes";

export const AUTOSAVE_DELAY_MS = 500;

export interface NoteDraft {
  title: string;
  body: string;
}

/**
 * Debounced autosave for a single note.
 *
 * `scheduleSave` restarts the debounce timer; a pending draft is flushed immediately
 * when the note changes or the editor unmounts, unless the note no longer exists.
 * This is the single integration point for a future save manager.
 */
export function useNoteAutosave(noteId: NoteId): { scheduleSave: (draft: NoteDraft) => void } {
  const store = useStore();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<NoteDraft | null>(null);

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const draft = pendingRef.current;
    pendingRef.current = null;
    if (draft === null) {
      return;
    }
    const exists = store.get(notesAtom).some((note) => note.id === noteId);
    if (exists) {
      void store.set(saveNoteAtom, { noteId, ...draft });
    }
  }, [store, noteId]);

  const scheduleSave = useCallback(
    (draft: NoteDraft) => {
      pendingRef.current = draft;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(flush, AUTOSAVE_DELAY_MS);
    },
    [flush],
  );

  useEffect(() => flush, [flush]);

  return { scheduleSave };
}
