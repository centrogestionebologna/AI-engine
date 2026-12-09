import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useIsAdmin } from "../lib/queries";
import { Card, buttonClasses } from "./ui";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
        <Loader2 className="h-6 w-6 animate-spin text-muted" />
        <span className="sr-only">Caricamento della sessione</span>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { data: isAdmin, isLoading } = useIsAdmin();

  if (loading || isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
        <Loader2 className="h-6 w-6 animate-spin text-muted" />
        <span className="sr-only">Verifica del ruolo</span>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) {
    return (
      <Card className="mx-auto mt-10 max-w-lg p-6 text-center">
        <h1 className="text-lg font-semibold">Accesso riservato agli amministratori</h1>
        <p className="mt-2 text-sm text-muted">
          Il tuo account non ha il ruolo admin. Chiedi a un amministratore di attivarlo, poi esci e rientra per
          aggiornare il token.
        </p>
        <Link to="/app" className={buttonClasses("outline", "md", "mt-5")}>
          Torna alla dashboard
        </Link>
      </Card>
    );
  }
  return <>{children}</>;
}
