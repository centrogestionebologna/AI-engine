import { LogIn } from "lucide-react";
import { useAuth } from "../lib/auth";
import { isFirebaseConfigured } from "../lib/config";
import { buttonClasses } from "./ui";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading, configured, error, signInWithGoogle } = useAuth();

  if (!configured && !isFirebaseConfigured) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg text-sm text-muted">
        Caricamento…
      </div>
    );
  }

  if (!user || !user.isGoogle) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg px-4">
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-6 text-center shadow-soft">
          <h1 className="text-xl font-semibold">Accedi per continuare</h1>
          <p className="text-sm text-muted">
            L'accesso con Google è obbligatorio: gli stessi dati su telefono e computer, in tempo reale.
          </p>
          {error ? <p className="text-xs text-danger">{error}</p> : null}
          <button
            type="button"
            className={buttonClasses("accent", "md", "w-full")}
            onClick={() => void signInWithGoogle()}
          >
            <LogIn className="h-4 w-4" /> Accedi con Google
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}