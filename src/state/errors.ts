import { atom } from "jotai";
import type { AppError } from "../api/tauri";

export interface ErrorToast extends AppError {
  id: number;
  /** What the user was doing, e.g. "Не удалось удалить заметку". */
  context?: string;
}

export interface ErrorReport extends AppError {
  context?: string;
}

let nextErrorId = 1;

/** Queue of errors shown as toasts, oldest first. */
export const errorsAtom = atom<ErrorToast[]>([]);

export const pushErrorAtom = atom(null, (_get, set, report: ErrorReport) => {
  const toast: ErrorToast = {
    id: nextErrorId++,
    kind: report.kind,
    message: report.message,
    context: report.context,
  };
  set(errorsAtom, (errors) => [...errors, toast]);
});

export const dismissErrorAtom = atom(null, (_get, set, id: number) => {
  set(errorsAtom, (errors) => errors.filter((error) => error.id !== id));
});
