import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";
import { dismissErrorAtom, errorsAtom, type ErrorToast } from "../state/errors";
import { describeErrorKind } from "./errorText";

export const TOAST_TIMEOUT_MS = 5000;

function Toast({ error }: { error: ErrorToast }) {
  const dismiss = useSetAtom(dismissErrorAtom);

  useEffect(() => {
    const timer = setTimeout(() => dismiss(error.id), TOAST_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [dismiss, error.id]);

  return (
    <div className="toast" role="alert">
      <div className="toast__content">
        <span className="toast__title">{error.context ?? describeErrorKind(error.kind)}</span>
        {error.context ? (
          <span className="toast__description">{describeErrorKind(error.kind)}</span>
        ) : null}
        <span className="toast__details" title={error.kind}>
          {error.message}
        </span>
      </div>
      <button
        type="button"
        className="toast__close"
        aria-label="Закрыть уведомление"
        onClick={() => dismiss(error.id)}
      >
        ×
      </button>
    </div>
  );
}

export function ErrorToasts() {
  const errors = useAtomValue(errorsAtom);

  return (
    <div className="toasts" aria-live="assertive">
      {errors.map((error) => (
        <Toast key={error.id} error={error} />
      ))}
    </div>
  );
}
