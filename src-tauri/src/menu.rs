//! Native application menu, built in Rust.
//!
//! "Файл → Новая заметка" creates a note through the same code path as the
//! `create_note` command and notifies the frontend with `notes://created`;
//! failures are reported with `app://error`. "Выход" closes windows through the
//! regular close path, so the frontend flushes pending saves first.

use tauri::menu::{Menu, MenuBuilder, MenuEvent, MenuItemBuilder, SubmenuBuilder};
use tauri::{AppHandle, Emitter, Manager, Runtime};

use crate::commands::{APP_ERROR_EVENT, run_store};
use crate::store::NotesStore;

pub const NEW_NOTE_ID: &str = "new_note";
pub const QUIT_ID: &str = "quit";

/// Emitted with the created `Note` after "Новая заметка" is chosen in the menu.
pub const NOTE_CREATED_EVENT: &str = "notes://created";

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
        .undo_with_text("Отменить")
        .redo_with_text("Повторить")
        .separator()
        .cut_with_text("Вырезать")
        .copy_with_text("Копировать")
        .paste_with_text("Вставить")
        .select_all_with_text("Выделить всё")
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
    let app = app.clone();
    // The store does blocking file I/O; keep the menu (main) thread free.
    tauri::async_runtime::spawn(async move {
        let emitted = match run_store(&app, NotesStore::create).await {
            Ok(note) => app.emit(NOTE_CREATED_EVENT, &note),
            Err(err) => app.emit(APP_ERROR_EVENT, &err),
        };
        if let Err(err) = emitted {
            eprintln!("failed to notify the frontend about a menu action: {err}");
        }
    });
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
