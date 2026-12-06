import { NavLink, Outlet } from "react-router";
import { routes } from "../routes";

const navItems = [
  { to: routes.notes, label: "Заметки" },
  { to: routes.sphere, label: "Сфера" },
] as const;

export function AppLayout() {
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
    </div>
  );
}
