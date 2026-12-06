import { useAtomValue, useSetAtom } from "jotai";
import { createNoteAtom, notesStatusAtom, selectedNoteAtom } from "../../state/notes";
import { NoteEditor } from "./NoteEditor";
import { NotesList } from "./NotesList";
import "./notes.css";

export function NotesPage() {
  const status = useAtomValue(notesStatusAtom);
  const selectedNote = useAtomValue(selectedNoteAtom);
  const createNote = useSetAtom(createNoteAtom);

  return (
    <div className="notes-page">
      <aside className="notes-page__sidebar">
        <div className="notes-page__toolbar">
          <h1 className="notes-page__heading">Заметки</h1>
          <button
            type="button"
            className="button button--primary"
            disabled={status !== "ready"}
            onClick={() => void createNote()}
          >
            Новая заметка
          </button>
        </div>
        <NotesList />
      </aside>
      <section className="notes-page__editor">
        {selectedNote ? (
          <NoteEditor key={selectedNote.id} note={selectedNote} />
        ) : (
          <div className="notes-page__empty">{status === "ready" ? "Выберите заметку" : null}</div>
        )}
      </section>
    </div>
  );
}
