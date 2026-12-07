import { useAtomValue, useSetAtom } from "jotai";
import { NotesIcon, PlusIcon } from "../../components/icons";
import { createNoteAtom, notesAtom, notesStatusAtom, selectedNoteAtom } from "../../state/notes";
import { NoteEditor } from "./NoteEditor";
import { NotesList } from "./NotesList";
import "./notes.css";

export function NotesPage() {
  const status = useAtomValue(notesStatusAtom);
  const selectedNote = useAtomValue(selectedNoteAtom);
  const notesCount = useAtomValue(notesAtom).length;
  const createNote = useSetAtom(createNoteAtom);

  return (
    <div className="notes-page">
      <aside className="notes-page__sidebar">
        <div className="notes-page__toolbar">
          <h1 className="notes-page__heading">
            Заметки
            {status === "ready" ? <span className="notes-page__count">{notesCount}</span> : null}
          </h1>
          <button
            type="button"
            className="button button--primary"
            disabled={status !== "ready"}
            title="Новая заметка (Ctrl+N)"
            onClick={() => void createNote()}
          >
            <PlusIcon />
            Новая заметка
          </button>
        </div>
        <NotesList />
      </aside>
      <section className="notes-page__editor">
        {selectedNote ? (
          <NoteEditor key={selectedNote.id} note={selectedNote} />
        ) : status === "ready" ? (
          <div className="notes-page__empty">
            <span className="notes-page__empty-icon">
              <NotesIcon />
            </span>
            <span>{notesCount > 0 ? "Выберите заметку" : "Создайте первую заметку"}</span>
            <span className="hint">
              <kbd>Ctrl</kbd>+<kbd>N</kbd> — новая заметка
            </span>
          </div>
        ) : (
          <div className="notes-page__empty" />
        )}
      </section>
    </div>
  );
}
