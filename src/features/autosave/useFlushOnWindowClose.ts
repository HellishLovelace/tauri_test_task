import { useSetAtom } from "jotai";
import { useEffect } from "react";
import { interceptWindowClose, toAppError } from "../../api/tauri";
import { pushErrorAtom } from "../../state/errors";
import { noteSaveManager } from "../../state/notes";

/** Upper bound for flushing pending saves when the window is being closed. */
export const CLOSE_FLUSH_TIMEOUT_MS = 3000;

function withTimeout(promise: Promise<void>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    void promise.finally(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/** Saves all pending edits before the window closes (close button, Alt+F4). */
export function useFlushOnWindowClose(): void {
  const pushError = useSetAtom(pushErrorAtom);

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | null = null;

    interceptWindowClose(() => withTimeout(noteSaveManager.flushAll(), CLOSE_FLUSH_TIMEOUT_MS))
      .then((stop) => {
        if (disposed) {
          stop();
        } else {
          unlisten = stop;
        }
      })
      .catch((error: unknown) =>
        pushError({ ...toAppError(error), context: "Не удалось подготовить закрытие окна" }),
      );

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [pushError]);
}
