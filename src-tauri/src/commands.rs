//! Tauri commands exposed to the frontend.
//!
//! Commands are registered in `lib.rs` via `tauri::generate_handler!`.
//! Store operations do blocking file I/O, so they run on the blocking thread pool
//! (`spawn_blocking`) instead of occupying async runtime workers.

use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, Runtime};

use crate::error::AppError;
use crate::model::Note;
use crate::store::NotesStore;

/// The notes store shared between commands and the native menu.
pub type SharedStore = Arc<Mutex<NotesStore>>;

/// Emitted with an `AppError` for failures that are not a command result.
pub const APP_ERROR_EVENT: &str = "app://error";
/// Emitted with an `AppWarning` for recoverable problems the user should know about.
pub const APP_WARNING_EVENT: &str = "app://warning";

/// Artificial delay for `get_notes`, required by the task to exercise loading states.
const GET_NOTES_DELAY: Duration = Duration::from_secs(2);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppWarning {
    pub kind: &'static str,
    pub message: String,
    pub path: String,
}

/// Runs a store operation on the blocking thread pool and reports a corrupt-file
/// recovery (if the operation triggered one) with an `app://warning` event.
pub async fn run_store<R, T, F>(app: &AppHandle<R>, operation: F) -> Result<T, AppError>
where
    R: Runtime,
    T: Send + 'static,
    F: FnOnce(&mut NotesStore) -> Result<T, AppError> + Send + 'static,
{
    let store = app
        .try_state::<SharedStore>()
        .ok_or_else(|| AppError::AppDataDir("notes store is not initialized".to_owned()))?
        .inner()
        .clone();

    let (result, recovered) = tauri::async_runtime::spawn_blocking(move || {
        let mut store = store.lock().map_err(|_| AppError::LockPoisoned)?;
        let result = operation(&mut store);
        Ok::<_, AppError>((result, store.take_recovery()))
    })
    .await
    .map_err(|err| AppError::Task(err.to_string()))??;

    if let Some(backup) = recovered {
        let warning = AppWarning {
            kind: "notesRecovered",
            message: "notes file was corrupt; it was moved aside and a new one was started"
                .to_owned(),
            path: backup.display().to_string(),
        };
        if let Err(err) = app.emit(APP_WARNING_EVENT, &warning) {
            eprintln!("failed to report notes file recovery: {err}");
        }
    }
    result
}

#[tauri::command]
pub async fn get_notes<R: Runtime>(app: AppHandle<R>) -> Result<Vec<Note>, AppError> {
    // The store is not locked while waiting.
    tokio::time::sleep(GET_NOTES_DELAY).await;
    run_store(&app, NotesStore::list).await
}

#[tauri::command]
pub async fn create_note<R: Runtime>(app: AppHandle<R>) -> Result<Note, AppError> {
    run_store(&app, NotesStore::create).await
}

#[tauri::command]
pub async fn update_note<R: Runtime>(
    app: AppHandle<R>,
    note_id: String,
    title: String,
    body: String,
) -> Result<Note, AppError> {
    run_store(&app, move |store| store.update(&note_id, title, body)).await
}

#[tauri::command]
pub async fn delete_note<R: Runtime>(app: AppHandle<R>, note_id: String) -> Result<(), AppError> {
    run_store(&app, move |store| store.delete(&note_id)).await
}
