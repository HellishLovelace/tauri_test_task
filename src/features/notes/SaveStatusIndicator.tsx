import { useAtomValue } from "jotai";
import { noteSaveManager, selectedNoteSaveStatusAtom, type NoteId } from "../../state/notes";

const LABELS = {
  idle: "",
  pending: "Сохранение…",
  saving: "Сохранение…",
  saved: "Сохранено",
  error: "Не сохранено",
} as const;

/** Save state of the selected note, mirrored from the save manager into Jotai. */
export function SaveStatusIndicator({ noteId }: { noteId: NoteId }) {
  const status = useAtomValue(selectedNoteSaveStatusAtom);
  if (status === "idle") {
    return null;
  }

  return (
    <span className={`save-status save-status--${status}`} role="status" aria-live="polite">
      {LABELS[status]}
      {status === "error" ? (
        <button
          type="button"
          className="save-status__retry"
          onClick={() => void noteSaveManager.flush(noteId)}
        >
          Повторить
        </button>
      ) : null}
    </span>
  );
}
