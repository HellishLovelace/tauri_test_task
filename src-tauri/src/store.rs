//! File-backed notes storage, independent of Tauri so it can be unit-tested.

use std::cmp::Reverse;
use std::fs::{self, File};
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::error::AppError;
use crate::model::{Note, now_millis};

/// Current on-disk format: `{ "version": 1, "notes": [...] }`.
pub const FILE_FORMAT_VERSION: u64 = 1;

#[derive(Serialize)]
struct NotesFileRef<'a> {
    version: u64,
    notes: &'a [Note],
}

/// Accepted on-disk formats: the versioned object and the legacy bare array.
#[derive(Deserialize)]
#[serde(untagged)]
enum StoredNotes {
    Versioned { version: u64, notes: Vec<Note> },
    Legacy(Vec<Note>),
}

/// Notes stored in a single JSON file.
///
/// The file is read lazily on first access. A missing file means an empty list.
/// A file that cannot be parsed is moved aside to `notes.corrupt-<millis>.json`
/// and the store starts empty; the backup path is available via [`take_recovery`].
/// A file from a newer format version is an error and is left untouched.
/// Writes are atomic: data goes to `<file>.tmp` first and is then renamed over the target.
///
/// [`take_recovery`]: NotesStore::take_recovery
#[derive(Debug)]
pub struct NotesStore {
    path: PathBuf,
    notes: Option<Vec<Note>>,
    recovered_backup: Option<PathBuf>,
}

impl NotesStore {
    pub fn new(path: impl Into<PathBuf>) -> Self {
        Self {
            path: path.into(),
            notes: None,
            recovered_backup: None,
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

    /// Returns (once) the backup path if a corrupt file was moved aside while loading.
    pub fn take_recovery(&mut self) -> Option<PathBuf> {
        self.recovered_backup.take()
    }

    fn loaded(&mut self) -> Result<&mut Vec<Note>, AppError> {
        let notes = match self.notes.take() {
            Some(notes) => notes,
            None => self.read_or_recover()?,
        };
        Ok(self.notes.insert(notes))
    }

    fn read_or_recover(&mut self) -> Result<Vec<Note>, AppError> {
        let content = match fs::read_to_string(&self.path) {
            Ok(content) => content,
            Err(err) if err.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
            Err(err) => return Err(err.into()),
        };
        match serde_json::from_str::<StoredNotes>(&content) {
            Ok(StoredNotes::Legacy(notes)) => Ok(notes),
            Ok(StoredNotes::Versioned { version, notes }) if version <= FILE_FORMAT_VERSION => {
                Ok(notes)
            }
            Ok(StoredNotes::Versioned { version, .. }) => {
                Err(AppError::UnsupportedVersion { version })
            }
            Err(_) => {
                let backup = backup_path(&self.path, now_millis());
                fs::rename(&self.path, &backup)?;
                self.recovered_backup = Some(backup);
                Ok(Vec::new())
            }
        }
    }

    /// Persists `notes` and only then replaces the in-memory copy,
    /// so a failed write leaves the store unchanged.
    fn commit(&mut self, notes: Vec<Note>) -> Result<(), AppError> {
        write_notes_atomic(&self.path, &notes)?;
        self.notes = Some(notes);
        Ok(())
    }
}

/// `<dir>/notes.corrupt-<millis>.json` next to the original file.
fn backup_path(path: &Path, millis: u64) -> PathBuf {
    let stem = path
        .file_stem()
        .map(|stem| stem.to_string_lossy().into_owned())
        .unwrap_or_else(|| "notes".to_owned());
    path.with_file_name(format!("{stem}.corrupt-{millis}.json"))
}

fn write_notes_atomic(path: &Path, notes: &[Note]) -> Result<(), AppError> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let json = serde_json::to_vec_pretty(&NotesFileRef {
        version: FILE_FORMAT_VERSION,
        notes,
    })?;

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

    fn note(id: &str, updated_at: u64) -> Note {
        Note {
            id: id.to_owned(),
            title: String::new(),
            body: String::new(),
            updated_at,
        }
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
    fn writes_versioned_format() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("notes.json");
        let mut store = NotesStore::new(&path);
        let created = store.create()?;

        let saved: serde_json::Value = serde_json::from_str(&fs::read_to_string(&path)?)?;
        assert_eq!(saved["version"], FILE_FORMAT_VERSION);
        assert_eq!(saved["notes"][0]["id"], created.id.as_str());
        Ok(())
    }

    #[test]
    fn reads_legacy_bare_array() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("notes.json");
        fs::write(&path, serde_json::to_string(&[note("old", 1)])?)?;

        let mut store = NotesStore::new(&path);
        assert_eq!(store.list()?, vec![note("old", 1)]);
        assert!(store.take_recovery().is_none());
        // The next write upgrades the file to the versioned format.
        store.create()?;
        let saved: serde_json::Value = serde_json::from_str(&fs::read_to_string(&path)?)?;
        assert_eq!(saved["version"], FILE_FORMAT_VERSION);
        Ok(())
    }

    #[test]
    fn newer_format_version_is_error_and_file_is_kept() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("notes.json");
        let content = r#"{ "version": 99, "notes": [] }"#;
        fs::write(&path, content)?;

        let mut store = NotesStore::new(&path);
        assert!(matches!(
            store.list(),
            Err(AppError::UnsupportedVersion { version: 99 })
        ));
        assert!(matches!(
            store.create(),
            Err(AppError::UnsupportedVersion { .. })
        ));
        assert_eq!(fs::read_to_string(&path)?, content);
        Ok(())
    }

    #[test]
    fn corrupt_file_is_moved_aside_and_store_starts_empty() -> Result<(), AppError> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("notes.json");
        fs::write(&path, "{ not json")?;

        let mut store = NotesStore::new(&path);
        assert!(store.list()?.is_empty());

        let backup = store
            .take_recovery()
            .ok_or_else(|| AppError::Task("expected a recovery backup".to_owned()))?;
        assert_eq!(fs::read_to_string(&backup)?, "{ not json");
        let name = backup.file_name().map(|n| n.to_string_lossy().into_owned());
        assert!(name.is_some_and(|n| n.starts_with("notes.corrupt-") && n.ends_with(".json")));
        assert!(!path.exists());
        assert!(store.take_recovery().is_none(), "reported only once");

        // The store keeps working and writes a fresh file.
        let created = store.create()?;
        assert_eq!(NotesStore::new(&path).list()?, vec![created]);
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
