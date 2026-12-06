//! File-backed notes storage, independent of Tauri so it can be unit-tested.

use std::cmp::Reverse;
use std::fs::{self, File};
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};

use crate::error::AppError;
use crate::model::{Note, now_millis};

/// Notes stored as a JSON array in a single file.
///
/// The file is read lazily on first access. A missing file means an empty list;
/// a malformed file is reported as an error and is never overwritten implicitly.
/// Writes are atomic: data goes to `<file>.tmp` first and is then renamed over the target.
#[derive(Debug)]
pub struct NotesStore {
    path: PathBuf,
    notes: Option<Vec<Note>>,
}

impl NotesStore {
    pub fn new(path: impl Into<PathBuf>) -> Self {
        Self {
            path: path.into(),
            notes: None,
        }
    }

    /// All notes, most recently updated first.
    pub fn list(&mut self) -> Result<Vec<Note>, AppError> {
        let mut notes = self.loaded()?.clone();
        notes.sort_by_key(|note| Reverse(note.updated_at));
        Ok(notes)
    }

    pub fn create(&mut self) -> Result<Note, AppError> {
        let note = Note::new_empty();
        let mut next = self.loaded()?.clone();
        next.push(note.clone());
        self.commit(next)?;
        Ok(note)
    }

    pub fn update(&mut self, id: &str, title: String, body: String) -> Result<Note, AppError> {
        let mut next = self.loaded()?.clone();
        let note = next
            .iter_mut()
            .find(|note| note.id == id)
            .ok_or_else(|| AppError::NotFound { id: id.to_owned() })?;
        note.title = title;
        note.body = body;
        note.updated_at = now_millis();
        let updated = note.clone();
        self.commit(next)?;
        Ok(updated)
    }

    pub fn delete(&mut self, id: &str) -> Result<(), AppError> {
        let mut next = self.loaded()?.clone();
        let before = next.len();
        next.retain(|note| note.id != id);
        if next.len() == before {
            return Err(AppError::NotFound { id: id.to_owned() });
        }
        self.commit(next)
    }

    fn loaded(&mut self) -> Result<&mut Vec<Note>, AppError> {
        let notes = match self.notes.take() {
            Some(notes) => notes,
            None => read_notes(&self.path)?,
        };
        Ok(self.notes.insert(notes))
    }

    /// Persists `notes` and only then replaces the in-memory copy,
    /// so a failed write leaves the store unchanged.
    fn commit(&mut self, notes: Vec<Note>) -> Result<(), AppError> {
        write_notes_atomic(&self.path, &notes)?;
        self.notes = Some(notes);
        Ok(())
    }
}

fn read_notes(path: &Path) -> Result<Vec<Note>, AppError> {
    match fs::read_to_string(path) {
        Ok(content) => Ok(serde_json::from_str(&content)?),
        Err(err) if err.kind() == ErrorKind::NotFound => Ok(Vec::new()),
        Err(err) => Err(err.into()),
    }
}

fn write_notes_atomic(path: &Path, notes: &[Note]) -> Result<(), AppError> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let json = serde_json::to_vec_pretty(notes)?;

    let mut tmp_name = path.as_os_str().to_owned();
    tmp_name.push(".tmp");
    let tmp_path = PathBuf::from(tmp_name);

    let mut file = File::create(&tmp_path)?;
    file.write_all(&json)?;
    file.sync_all()?;
    drop(file);

    fs::rename(&tmp_path, path)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn store_in(dir: &tempfile::TempDir) -> NotesStore {
        NotesStore::new(dir.path().join("nested").join("notes.json"))
    }

    #[test]
    fn missing_file_is_empty_list() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let mut store = store_in(&dir);
        assert!(store.list()?.is_empty());
        assert!(!dir.path().join("nested").join("notes.json").exists());
        Ok(())
    }

    #[test]
    fn create_update_delete() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let mut store = store_in(&dir);

        let created = store.create()?;
        assert!(uuid::Uuid::parse_str(&created.id).is_ok());
        assert_eq!(created.title, "");
        assert_eq!(store.list()?, vec![created.clone()]);

        let updated = store.update(&created.id, "Title".to_owned(), "Body".to_owned())?;
        assert_eq!(updated.id, created.id);
        assert_eq!(updated.title, "Title");
        assert_eq!(updated.body, "Body");
        assert!(updated.updated_at >= created.updated_at);
        assert_eq!(store.list()?, vec![updated]);

        store.delete(&created.id)?;
        assert!(store.list()?.is_empty());
        Ok(())
    }

    #[test]
    fn list_is_sorted_by_updated_at_desc() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("notes.json");
        let note = |id: &str, updated_at| Note {
            id: id.to_owned(),
            title: String::new(),
            body: String::new(),
            updated_at,
        };
        fs::write(
            &path,
            serde_json::to_string(&[note("a", 10), note("b", 30), note("c", 20)])?,
        )?;

        let ids: Vec<String> = NotesStore::new(&path)
            .list()?
            .into_iter()
            .map(|n| n.id)
            .collect();
        assert_eq!(ids, ["b", "c", "a"]);
        Ok(())
    }

    #[test]
    fn update_missing_note_is_not_found() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let mut store = store_in(&dir);
        let result = store.update("missing", "t".to_owned(), "b".to_owned());
        assert!(matches!(result, Err(AppError::NotFound { ref id }) if id == "missing"));
        Ok(())
    }

    #[test]
    fn delete_missing_note_is_not_found() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let mut store = store_in(&dir);
        assert!(matches!(
            store.delete("missing"),
            Err(AppError::NotFound { .. })
        ));
        Ok(())
    }

    #[test]
    fn malformed_json_is_error_and_file_is_kept() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("notes.json");
        fs::write(&path, "{ not json")?;

        let mut store = NotesStore::new(&path);
        assert!(matches!(store.list(), Err(AppError::Json(_))));
        assert!(matches!(store.create(), Err(AppError::Json(_))));
        assert_eq!(fs::read_to_string(&path)?, "{ not json");
        Ok(())
    }

    #[test]
    fn data_survives_store_reload() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("notes.json");

        let mut store = NotesStore::new(&path);
        let note = store.create()?;
        let note = store.update(&note.id, "Saved".to_owned(), "Text".to_owned())?;
        drop(store);

        let mut reloaded = NotesStore::new(&path);
        assert_eq!(reloaded.list()?, vec![note]);
        assert!(!dir.path().join("notes.json.tmp").exists());
        Ok(())
    }

    #[test]
    fn serializes_in_camel_case() -> Result<(), AppError> {
        let note = Note {
            id: "id".to_owned(),
            title: "t".to_owned(),
            body: "b".to_owned(),
            updated_at: 42,
        };
        assert_eq!(
            serde_json::to_value(&note)?,
            serde_json::json!({ "id": "id", "title": "t", "body": "b", "updatedAt": 42 })
        );
        Ok(())
    }
}
