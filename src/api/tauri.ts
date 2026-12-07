/**
 * The only module that talks to the Tauri backend (commands and window events).
 * Every command result is validated at runtime and every failure is normalized to `AppError`.
 */
import { invoke, type InvokeArgs } from "@tauri-apps/api/core";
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
