import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged, signInAnonymously, type User } from "firebase/auth";
import { getFirebaseAuth } from "./firebase";
import { isFirebaseConfigured } from "./config";

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  configured: boolean;
  error: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(user: User): AuthUser {
  return {
    uid: user.uid,
    email: user.email ?? "",
    displayName: user.displayName || user.email?.split("@")[0] || "tu",
  };
}

/**
 * Nessun accesso richiesto: se Firebase è configurato, l'app apre da sola una
 * sessione anonima. I dati restano legati a quella sessione tecnica.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    let cancelled = false;

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (cancelled) return;
      if (firebaseUser) {
        setUser(toAuthUser(firebaseUser));
        setError(null);
        setLoading(false);
        return;
      }
      signInAnonymously(auth).catch((caught: unknown) => {
        const code = (caught as { code?: string }).code ?? "auth/error";
        const rawMessage = caught instanceof Error ? caught.message : String(caught);
        const blocked =
          /failed to fetch|networkerror|err_blocked|err_connection|blocked/i.test(rawMessage) ||
          /failed to fetch|networkerror|err_blocked|err_connection|blocked/i.test(code);
        const message = blocked
          ? `${rawMessage}. Probabile blocco da un'estensione (ad blocker, uBlock, AdGuard) o dalla rete: disattivala per questo sito o prova in modalità incognito.`
          : rawMessage;
        console.warn("anonymous sign-in failed", caught);
        if (!cancelled) {
          setError(`${code}: ${message}`);
          setLoading(false);
        }
      });
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, configured: isFirebaseConfigured, error }),
    [user, loading, error],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
