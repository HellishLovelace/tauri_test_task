use serde::ser::SerializeStruct;
use serde::{Serialize, Serializer};

/// Application error returned from Tauri commands.
///
/// Serialized for the frontend as `{ kind: string, message: string }`.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),

    #[error("invalid notes data: {0}")]
    Json(#[from] serde_json::Error),

    #[error("note not found: {id}")]
    NotFound { id: String },

    #[error("failed to resolve app data directory: {0}")]
    AppDataDir(String),

    #[error("notes store is unavailable: a previous operation panicked while holding the lock")]
    LockPoisoned,

    #[error("notes file has unsupported format version {version}")]
    UnsupportedVersion { version: u64 },

    #[error("background task failed: {0}")]
    Task(String),
}

impl AppError {
    /// Stable machine-readable error kind for the frontend.
    pub fn kind(&self) -> &'static str {
        match self {
            Self::Io(_) => "io",
            Self::Json(_) => "json",
            Self::NotFound { .. } => "notFound",
            Self::AppDataDir(_) => "appDataDir",
            Self::LockPoisoned => "lockPoisoned",
            Self::UnsupportedVersion { .. } => "unsupportedVersion",
            Self::Task(_) => "task",
        }
    }
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut state = serializer.serialize_struct("AppError", 2)?;
        state.serialize_field("kind", self.kind())?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}

#[cfg(test)]
mod tests {
    use super::AppError;

    #[test]
    fn serializes_as_kind_and_message() -> Result<(), serde_json::Error> {
        let err = AppError::NotFound {
            id: "abc".to_owned(),
        };
        let json = serde_json::to_value(&err)?;
        assert_eq!(
            json,
            serde_json::json!({ "kind": "notFound", "message": "note not found: abc" })
        );
        Ok(())
    }
}
