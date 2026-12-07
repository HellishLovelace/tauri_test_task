//! Safety net for closing the main window.
//!
//! The frontend intercepts close requests (close button, Alt+F4), flushes pending
//! saves and then destroys the window itself; Tauri keeps the window open while a JS
//! `close-requested` listener exists. If the frontend never finishes (hung webview,
//! failed load), this module force-destroys the window after a timeout.

use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use tauri::{Manager, Runtime, Window, WindowEvent};

/// Must be longer than the frontend flush timeout (3 s).
const FORCE_CLOSE_AFTER: Duration = Duration::from_secs(6);

/// Ensures the fallback timer is started only once, even if the user clicks
/// the close button repeatedly while saves are being flushed.
#[derive(Default)]
pub struct CloseGuard {
    closing: AtomicBool,
}

pub fn on_window_event<R: Runtime>(window: &Window<R>, event: &WindowEvent) {
    if !matches!(event, WindowEvent::CloseRequested { .. }) {
        return;
    }
    let Some(guard) = window.try_state::<CloseGuard>() else {
        return;
    };
    if guard.closing.swap(true, Ordering::SeqCst) {
        return;
    }

    let window = window.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(FORCE_CLOSE_AFTER).await;
        // Normally the window is already destroyed by the frontend and this is an error we ignore.
        if window.destroy().is_ok() {
            eprintln!("window was force-closed: frontend did not finish closing in time");
        }
    });
}
