import { useSetAtom } from "jotai";
import { useEffect } from "react";
import { NavLink, Outlet } from "react-router";
import { useFlushOnWindowClose } from "../features/autosave/useFlushOnWindowClose";
import { useBackendNoteEvents } from "../features/notes/useBackendNoteEvents";
import { useNewNoteShortcut } from "../features/notes/useNewNoteShortcut";
import { routes } from "../routes";
import { loadNotesAtom } from "../state/notes";
import { ErrorToasts } from "./ErrorToasts";
import { AppLogo, NotesIcon, SphereIcon } from "./icons";

const navItems = [
  { to: routes.notes, label: "Заметки", Icon: NotesIcon },
  { to: routes.sphere, label: "Сфера", Icon: SphereIcon },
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
      <header className="app-header">
        <div className="app-header__brand">
          <AppLogo />
          <span>Тестовое задание</span>
        </div>
        <nav className="app-nav" aria-label="Разделы">
          {navItems.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => (isActive ? "app-nav__link is-active" : "app-nav__link")}
            >
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="app-content">
        <Outlet />
      </main>
      <ErrorToasts />
    </div>
  );
}
