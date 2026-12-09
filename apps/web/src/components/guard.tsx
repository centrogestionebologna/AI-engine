import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { hasActiveSubscription } from "@app/shared";
import { useAuth } from "../lib/auth";
import { useProfile } from "../lib/queries";
import { Card, Skeleton, buttonClasses } from "./ui";
import { Loader2 } from "lucide-react";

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

export function RequirePlan({ children }: { children: ReactNode }) {
  const { data: profile, isLoading } = useProfile();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!profile || !hasActiveSubscription(profile)) {
    return (
      <Card className="mx-auto max-w-xl p-6 text-center">
        <h1 className="text-lg font-semibold">Serve un abbonamento attivo</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          La registrazione non dà accesso a generazione o pubblicazione. Attiva un piano per caricare un video e creare
          le varianti.
        </p>
        <Link to="/prezzi?gate=1" className={buttonClasses("primary", "md", "mt-5")}>
          Vedi i piani
        </Link>
      </Card>
    );
  }

  return <>{children}</>;
}
