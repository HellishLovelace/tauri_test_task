import { Navigate, Route, Routes } from "react-router";
import { AppLayout } from "./components/AppLayout";
import { NotesPage } from "./features/notes/NotesPage";
import { SpherePage } from "./features/sphere/SpherePage";
import { routes } from "./routes";

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to={routes.notes} replace />} />
        <Route path={routes.notes} element={<NotesPage />} />
        <Route path={routes.sphere} element={<SpherePage />} />
        <Route path="*" element={<Navigate to={routes.notes} replace />} />
      </Route>
    </Routes>
  );
}
