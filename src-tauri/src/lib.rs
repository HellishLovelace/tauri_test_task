mod commands;
mod error;
mod menu;
mod model;
mod store;
mod window_close;

use std::sync::{Arc, Mutex};

use tauri::Manager;

use crate::error::AppError;
use crate::store::NotesStore;
use crate::window_close::CloseGuard;

const NOTES_FILE_NAME: &str = "notes.json";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let result = tauri::Builder::default()
        .manage(CloseGuard::default())
        .on_window_event(window_close::on_window_event)
        .on_menu_event(menu::handle_event)
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .map_err(|err| AppError::AppDataDir(err.to_string()))?;
            let store: commands::SharedStore =
                Arc::new(Mutex::new(NotesStore::new(data_dir.join(NOTES_FILE_NAME))));
            app.manage(store);
            app.set_menu(menu::build(app.handle())?)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_notes,
            commands::create_note,
            commands::update_note,
            commands::delete_note,
        ])
        .run(tauri::generate_context!());

    if let Err(err) = result {
        eprintln!("error while running tauri application: {err}");
        std::process::exit(1);
    }
}
