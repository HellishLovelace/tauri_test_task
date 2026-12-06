import { atom } from "jotai";
import type { AppError } from "../api/tauri";

export interface ErrorToast extends AppError {
  id: number;
}

let nextErrorId = 1;

/** Queue of errors shown as toasts, oldest first. */
export const errorsAtom = atom<ErrorToast[]>([]);

export const pushErrorAtom = atom(null, (_get, set, error: AppError) => {
  const toast: ErrorToast = { id: nextErrorId++, kind: error.kind, message: error.message };
  set(errorsAtom, (errors) => [...errors, toast]);
});

export const dismissErrorAtom = atom(null, (_get, set, id: number) => {
  set(errorsAtom, (errors) => errors.filter((error) => error.id !== id));
});
