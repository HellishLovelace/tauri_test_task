import { useAtomValue, useSetAtom } from "jotai";
import {
  deleteNoteAtom,
  loadNotesAtom,
  notesStatusAtom,
  selectNoteAtom,
  selectedNoteIdAtom,
  sortedNotesAtom,
} from "../../state/notes";
import { TrashIcon } from "../../components/icons";
import { formatUpdatedAt, notePreview } from "./formatDate";

export function NotesList() {
  const status = useAtomValue(notesStatusAtom);
  const notes = useAtomValue(sortedNotesAtom);
  const selectedId = useAtomValue(selectedNoteIdAtom);
  const selectNote = useSetAtom(selectNoteAtom);
  const deleteNote = useSetAtom(deleteNoteAtom);
  const loadNotes = useSetAtom(loadNotesAtom);

  if (status === "idle" || status === "loading") {
    return (
      <div className="notes-list__loading" role="status" aria-label="Загрузка заметок">
        <div className="notes-list__loading-label">
          <span className="spinner" aria-hidden="true" />
          <span>Загрузка…</span>
        </div>
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="skeleton-item" aria-hidden="true">
            <span className="skeleton skeleton--title" />
            <span className="skeleton skeleton--text" />
          </div>
        ))}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="notes-list__placeholder">
        <span>Не удалось загрузить заметки</span>
        <button type="button" className="button" onClick={() => void loadNotes()}>
          Повторить
        </button>
      </div>
    );
  }

  if (notes.length === 0) {
    return (
      <div className="notes-list__placeholder">
        <span>Нет заметок</span>
        <span className="hint">
          Нажмите «Новая заметка» или <kbd>Ctrl</kbd>+<kbd>N</kbd>
        </span>
      </div>
    );
  }

  return (
    <ul className="notes-list">
      {notes.map((note) => {
        const isSelected = note.id === selectedId;
        return (
          <li
            key={note.id}
            className={isSelected ? "notes-list__item is-selected" : "notes-list__item"}
          >
            <button
              type="button"
              className="notes-list__select"
              aria-current={isSelected ? "true" : undefined}
              onClick={() => selectNote(note.id)}
            >
              <span className={note.title ? "notes-list__title" : "notes-list__title is-untitled"}>
                {note.title || "Без названия"}
              </span>
              <span className="notes-list__preview">{notePreview(note.body) || "Нет текста"}</span>
              <span className="notes-list__date">{formatUpdatedAt(note.updatedAt)}</span>
            </button>
            <button
              type="button"
              className="notes-list__delete"
              aria-label={`Удалить заметку «${note.title || "Без названия"}»`}
              title="Удалить"
              onClick={() => void deleteNote(note.id)}
            >
              <TrashIcon />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
