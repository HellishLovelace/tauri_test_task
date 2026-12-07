/**
 * The only module that talks to the Tauri backend (commands, backend events, window events).
 * Every command result is validated at runtime and every failure is normalized to `AppError`.
 */
import { invoke, type InvokeArgs } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";

export type NoteId = string;

export interface Note {
  id: NoteId;
  title: string;
  body: string;
  /** Unix time in milliseconds. */
  updatedAt: number;
}

/** Error shape produced by the Rust `AppError` serializer. */
export interface AppError {
  kind: string;
  message: string;
}

export interface UpdateNoteParams {
  noteId: NoteId;
  title: string;
  body: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isAppError(value: unknown): value is AppError {
  return isRecord(value) && typeof value.kind === "string" && typeof value.message === "string";
}

export function isNote(value: unknown): value is Note {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.body === "string" &&
    typeof value.updatedAt === "number"
  );
}

function isNoteList(value: unknown): value is Note[] {
  return Array.isArray(value) && value.every(isNote);
}

/** Converts anything thrown by `invoke` (or by this module) into an `AppError`. */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) {
    return { kind: error.kind, message: error.message };
  }
  if (error instanceof Error) {
    return { kind: "unknown", message: error.message };
  }
  if (typeof error === "string") {
    return { kind: "unknown", message: error };
  }
  return { kind: "unknown", message: "Неизвестная ошибка" };
}

async function call<T>(
  command: string,
  guard: (value: unknown) => value is T,
  args?: InvokeArgs,
): Promise<T> {
  let result: unknown;
  try {
    result = await invoke<unknown>(command, args);
  } catch (error) {
    throw toAppError(error);
  }
  if (!guard(result)) {
    const error: AppError = {
      kind: "invalidResponse",
      message: `Unexpected response from "${command}"`,
    };
    throw error;
  }
  return result;
}

function isNull(value: unknown): value is null {
  return value === null;
}

export function getNotes(): Promise<Note[]> {
  return call("get_notes", isNoteList);
}

export function createNote(): Promise<Note> {
  return call("create_note", isNote);
}

export function updateNote({ noteId, title, body }: UpdateNoteParams): Promise<Note> {
  return call("update_note", isNote, { noteId, title, body });
}

export function deleteNote(noteId: NoteId): Promise<void> {
  return call("delete_note", isNull, { noteId }).then(() => undefined);
}

/**
 * Intercepts closing of the current window (close button, Alt+F4): runs `beforeClose`
 * once, then destroys the window. Repeated close requests while closing are ignored.
 * Resolves to a function that removes the interception.
 */
export async function interceptWindowClose(beforeClose: () => Promise<void>): Promise<() => void> {
  const appWindow = getCurrentWindow();
  let closing = false;
  return appWindow.onCloseRequested(async (event) => {
    event.preventDefault();
    if (closing) {
      return;
    }
    closing = true;
    try {
      await beforeClose();
    } finally {
      await appWindow.destroy();
    }
  });
}

/** Backend event names; must match `src-tauri/src/menu.rs`. */
const NOTE_CREATED_EVENT = "notes://created";
const APP_ERROR_EVENT = "app://error";
const APP_WARNING_EVENT = "app://warning";

/** Recoverable problem reported by the backend, e.g. a corrupt notes file moved aside. */
export interface AppWarning {
  kind: string;
  message: string;
  path: string;
}

function isAppWarning(value: unknown): value is AppWarning {
  return (
    isRecord(value) &&
    typeof value.kind === "string" &&
    typeof value.message === "string" &&
    typeof value.path === "string"
  );
}

/** Subscribes to notes created outside of the UI (native menu). Resolves to an unsubscribe function. */
export function onNoteCreated(handler: (note: Note) => void): Promise<() => void> {
  return listen<unknown>(NOTE_CREATED_EVENT, (event) => {
    if (isNote(event.payload)) {
      handler(event.payload);
    }
  });
}

/** Subscribes to errors reported by the backend outside of command results. */
export function onAppError(handler: (error: AppError) => void): Promise<() => void> {
  return listen<unknown>(APP_ERROR_EVENT, (event) => {
    handler(toAppError(event.payload));
  });
}

/** Subscribes to backend warnings (`app://warning`). */
export function onAppWarning(handler: (warning: AppWarning) => void): Promise<() => void> {
  return listen<unknown>(APP_WARNING_EVENT, (event) => {
    if (isAppWarning(event.payload)) {
      handler(event.payload);
    }
  });
}
