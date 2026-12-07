import { useSetAtom } from "jotai";
import { useEffect } from "react";
import { NavLink, Outlet } from "react-router";
import { useFlushOnWindowClose } from "../features/autosave/useFlushOnWindowClose";
import { useBackendNoteEvents } from "../features/notes/useBackendNoteEvents";
import { useNewNoteShortcut } from "../features/notes/useNewNoteShortcut";
import { routes } from "../routes";
import { loadNotesAtom } from "../state/notes";
import { ErrorToasts } from "./ErrorToasts";

const navItems = [
  { to: routes.notes, label: "Заметки" },
  { to: routes.sphere, label: "Сфера" },
] as const;

export function AppLayout() {
  const loadNotes = useSetAtom(loadNotesAtom);
  useFlushOnWindowClose();
  useBackendNoteEvents();
  useNewNoteShortcut();

  // Notes are loaded once per app session, independent of the current page.
  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  return (
    <div className="app">
      <nav className="app-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => (isActive ? "app-nav__link is-active" : "app-nav__link")}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <main className="app-content">
        <Outlet />
      </main>
      <ErrorToasts />
    </div>
  );
}
