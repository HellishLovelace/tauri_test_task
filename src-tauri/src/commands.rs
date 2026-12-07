//! Tauri commands exposed to the frontend.
//!
//! Commands are registered in `lib.rs` via `tauri::generate_handler!`.

use std::sync::Mutex;
use std::time::Duration;

use tauri::State;

use crate::error::AppError;
use crate::model::Note;
use crate::store::NotesStore;

pub type NotesState<'a> = State<'a, Mutex<NotesStore>>;

/// Artificial delay for `get_notes`, required by the task to exercise loading states.
const GET_NOTES_DELAY: Duration = Duration::from_secs(2);

fn with_store<T>(
    state: &Mutex<NotesStore>,
    f: impl FnOnce(&mut NotesStore) -> Result<T, AppError>,
) -> Result<T, AppError> {
    let mut store = state.lock().map_err(|_| AppError::LockPoisoned)?;
    f(&mut store)
}

#[tauri::command]
pub async fn get_notes(state: NotesState<'_>) -> Result<Vec<Note>, AppError> {
    tokio::time::sleep(GET_NOTES_DELAY).await;
    with_store(&state, NotesStore::list)
}

/// Creates an empty note. Shared by the `create_note` command and the native menu.
pub fn create_note_in(state: &Mutex<NotesStore>) -> Result<Note, AppError> {
    with_store(state, NotesStore::create)
}

#[tauri::command]
pub async fn create_note(state: NotesState<'_>) -> Result<Note, AppError> {
    create_note_in(&state)
}

#[tauri::command]
pub async fn update_note(
    state: NotesState<'_>,
    note_id: String,
    title: String,
    body: String,
) -> Result<Note, AppError> {
    with_store(&state, |store| store.update(&note_id, title, body))
}

#[tauri::command]
pub async fn delete_note(state: NotesState<'_>, note_id: String) -> Result<(), AppError> {
    with_store(&state, |store| store.delete(&note_id))
}
