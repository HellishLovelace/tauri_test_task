import { useSetAtom } from "jotai";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { routes } from "../../routes";
import { createNoteAtom } from "../../state/notes";

/**
 * Ctrl+N (Cmd+N on macOS) while the webview has keyboard focus.
 *
 * On Windows, keystrokes inside WebView2 never reach the native menu accelerator
 * table, so the menu's CmdOrCtrl+N only fires when focus is outside the webview.
 * This handler covers the focused-webview case; the two paths never fire for the
 * same keystroke.
 */
export function useNewNoteShortcut(): void {
  const createNote = useSetAtom(createNoteAtom);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isShortcut =
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.code === "KeyN";
      if (!isShortcut || event.repeat) {
        return;
      }
      event.preventDefault();
      void createNote();
      if (pathnameRef.current !== routes.notes) {
        void navigate(routes.notes);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [createNote, navigate]);
}
