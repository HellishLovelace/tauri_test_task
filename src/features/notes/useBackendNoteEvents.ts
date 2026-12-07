import { useSetAtom } from "jotai";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { onAppError, onAppWarning, onNoteCreated, toAppError } from "../../api/tauri";
import { routes } from "../../routes";
import { pushErrorAtom } from "../../state/errors";
import { addCreatedNoteAtom } from "../../state/notes";

/**
 * Reacts to backend events: a note created from the native menu is added to the
 * list, selected and shown (switching to the notes page if needed, because the
 * user explicitly asked for a new note to edit); backend errors become toasts.
 */
export function useBackendNoteEvents(): void {
  const addCreatedNote = useSetAtom(addCreatedNoteAtom);
  const pushError = useSetAtom(pushErrorAtom);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Read from the event handler without re-subscribing on every navigation.
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    let disposed = false;
    const unsubscribers: (() => void)[] = [];

    const keep = (subscription: Promise<() => void>) => {
      subscription
        .then((unsubscribe) => {
          // With StrictMode the effect is cleaned up before a subscription resolves.
          if (disposed) {
            unsubscribe();
          } else {
            unsubscribers.push(unsubscribe);
          }
        })
        .catch((error: unknown) => pushError(toAppError(error)));
    };

    keep(
      onNoteCreated((note) => {
        addCreatedNote(note);
        if (pathnameRef.current !== routes.notes) {
          void navigate(routes.notes);
        }
      }),
    );
    keep(onAppError(pushError));
    keep(
      onAppWarning((warning) =>
        pushError({
          level: "warning",
          kind: warning.kind,
          message: warning.message,
          context: "Файл заметок был повреждён",
          description: `Он сохранён как ${warning.path}, список начат заново.`,
        }),
      ),
    );

    return () => {
      disposed = true;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [addCreatedNote, pushError, navigate]);
}
