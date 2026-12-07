import { useState, type ChangeEvent } from "react";
import type { Note } from "../../state/notes";
import { getInitialDraft, useNoteAutosave } from "../autosave/useNoteAutosave";
import { SaveStatusIndicator } from "./SaveStatusIndicator";

interface NoteEditorProps {
  note: Note;
}

/**
 * Editor with a local draft. Mount it with `key={note.id}`: the draft is initialized
 * once per note (from an unsaved draft if there is one) and save responses never touch it,
 * so typing during a save does not lose input or move the caret.
 */
export function NoteEditor({ note }: NoteEditorProps) {
  const [initialDraft] = useState(() => getInitialDraft(note));
  const [title, setTitle] = useState(initialDraft.title);
  const [body, setBody] = useState(initialDraft.body);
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
      <div className="note-editor__status">
        <SaveStatusIndicator noteId={note.id} />
      </div>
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
