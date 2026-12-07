//! Native application menu, built in Rust.
//!
//! "Файл → Новая заметка" creates a note through the same code path as the
//! `create_note` command and notifies the frontend with `notes://created`;
//! failures are reported with `app://error`. "Выход" closes windows through the
//! regular close path, so the frontend flushes pending saves first.

use std::sync::Mutex;

use tauri::menu::{Menu, MenuBuilder, MenuEvent, MenuItemBuilder, SubmenuBuilder};
use tauri::{AppHandle, Emitter, Manager, Runtime};

use crate::commands::create_note_in;
use crate::error::AppError;
use crate::store::NotesStore;

pub const NEW_NOTE_ID: &str = "new_note";
pub const QUIT_ID: &str = "quit";

/// Emitted with the created `Note` after "Новая заметка" is chosen in the menu.
pub const NOTE_CREATED_EVENT: &str = "notes://created";
/// Emitted with an `AppError` for failures that are not a command result.
pub const APP_ERROR_EVENT: &str = "app://error";

pub fn build<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let new_note = MenuItemBuilder::with_id(NEW_NOTE_ID, "&Новая заметка")
        .accelerator("CmdOrCtrl+N")
        .build(app)?;
    let quit = MenuItemBuilder::with_id(QUIT_ID, "&Выход").build(app)?;

    let file = SubmenuBuilder::new(app, "&Файл")
        .item(&new_note)
        .separator()
        .item(&quit)
        .build()?;
    let edit = SubmenuBuilder::new(app, "&Правка")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;

    MenuBuilder::new(app).items(&[&file, &edit]).build()
}

pub fn handle_event<R: Runtime>(app: &AppHandle<R>, event: MenuEvent) {
    match event.id().as_ref() {
        NEW_NOTE_ID => create_note_from_menu(app),
        QUIT_ID => close_all_windows(app),
        _ => {}
    }
}

fn create_note_from_menu<R: Runtime>(app: &AppHandle<R>) {
    let result = match app.try_state::<Mutex<NotesStore>>() {
        Some(state) => create_note_in(&state),
        None => Err(AppError::AppDataDir(
            "notes store is not initialized".to_owned(),
        )),
    };
    let emitted = match result {
        Ok(note) => app.emit(NOTE_CREATED_EVENT, &note),
        Err(err) => app.emit(APP_ERROR_EVENT, &err),
    };
    if let Err(err) = emitted {
        eprintln!("failed to notify the frontend about a menu action: {err}");
    }
}

/// Requests closing every window instead of exiting the process directly, so the
/// frontend close handler can flush unsaved edits before the window is destroyed.
fn close_all_windows<R: Runtime>(app: &AppHandle<R>) {
    for window in app.webview_windows().values() {
        if let Err(err) = window.close() {
            eprintln!("failed to close window {}: {err}", window.label());
        }
    }
}
