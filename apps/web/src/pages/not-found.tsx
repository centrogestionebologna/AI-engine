import { Link } from "react-router-dom";
import { buttonClasses } from "../components/ui";

export function NotFoundPage() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 text-3xl font-semibold">Pagina non trovata</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Il link non esiste o è cambiato. Torna alla home o apri la dashboard.
      </p>
      <div className="mt-6 flex gap-2">
        <Link to="/" className={buttonClasses("primary", "md")}>
          Home
        </Link>
        <Link to="/app" className={buttonClasses("outline", "md")}>
          Dashboard
        </Link>
      </div>
    </div>
  );
}
