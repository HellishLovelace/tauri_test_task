import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { AppLayout } from "./components/AppLayout";
import { Spinner } from "./components/Spinner";
import { NotesPage } from "./features/notes/NotesPage";
import { routes } from "./routes";

// Babylon.js is loaded only when the sphere page is opened.
const SpherePage = lazy(() => import("./features/sphere/SpherePage"));

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to={routes.notes} replace />} />
        <Route path={routes.notes} element={<NotesPage />} />
        <Route
          path={routes.sphere}
          element={
            <Suspense fallback={<Spinner />}>
              <SpherePage />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to={routes.notes} replace />} />
      </Route>
    </Routes>
  );
}
