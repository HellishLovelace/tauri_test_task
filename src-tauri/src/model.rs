use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// A single note. Serialized in camelCase for the frontend:
/// `{ id, title, body, updatedAt }`, where `updatedAt` is Unix time in milliseconds.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    pub id: String,
    pub title: String,
    pub body: String,
    pub updated_at: u64,
}

impl Note {
    /// Creates an empty note with a fresh UUID v4 and the current timestamp.
    pub fn new_empty() -> Self {
        Self {
            id: Uuid::new_v4().to_string(),
            title: String::new(),
            body: String::new(),
            updated_at: now_millis(),
        }
    }
}

/// Current Unix time in milliseconds. Falls back to 0 if the clock is before the epoch.
pub fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0)
}
