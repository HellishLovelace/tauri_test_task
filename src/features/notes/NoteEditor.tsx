import { useState, type ChangeEvent } from "react";
import type { Note } from "../../state/notes";
import { useNoteAutosave } from "./useNoteAutosave";

interface NoteEditorProps {
  note: Note;
}

/**
 * Editor with a local draft. Mount it with `key={note.id}` so the draft is
 * initialized once per note and is not overwritten by save responses.
 */
export function NoteEditor({ note }: NoteEditorProps) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const { scheduleSave } = useNoteAutosave(note.id);

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setTitle(event.target.value);
    scheduleSave({ title: event.target.value, body });
  };

  const handleBodyChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setBody(event.target.value);
    scheduleSave({ title, body: event.target.value });
  };

  return (
    <div className="note-editor">
      <input
        className="note-editor__title"
        aria-label="Заголовок заметки"
        placeholder="Без названия"
        value={title}
        onChange={handleTitleChange}
      />
      <textarea
        className="note-editor__body"
        aria-label="Текст заметки"
        placeholder="Текст заметки"
        value={body}
        onChange={handleBodyChange}
      />
    </div>
  );
}
