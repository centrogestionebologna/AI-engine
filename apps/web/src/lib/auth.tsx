import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { getFirebaseAuth } from "./firebase";
import { isFirebaseConfigured } from "./config";

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  isGoogle: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  configured: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const googleProvider = new GoogleAuthProvider();

function toAuthUser(user: User): AuthUser {
  const isGoogle = user.providerData.some((provider) => provider.providerId === "google.com");
  return {
    uid: user.uid,
    email: user.email ?? "",
    displayName: user.displayName || user.email?.split("@")[0] || "tu",
    isGoogle,
  };
}

/**
 * Accesso opzionale con Google. Senza accesso l'app apre da sola una sessione
 * anonima, così il motore funziona anche senza login. Accedendo con Google lo
 * stesso account è disponibile su telefono e computer in tempo reale.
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
      // Nessuna sessione: prova l'accesso anonimo per non bloccare l'uso.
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

  const signInWithGoogle = async () => {
    if (!isFirebaseConfigured) {
      throw new Error("Firebase non è configurato.");
    }
    setError(null);
    try {
      const auth = getFirebaseAuth();
      await signInWithPopup(auth, googleProvider);
    } catch (caught) {
      const code = (caught as { code?: string }).code ?? "auth/error";
      const rawMessage = caught instanceof Error ? caught.message : String(caught);
      const blocked =
        /failed to fetch|networkerror|err_blocked|err_connection|blocked/i.test(rawMessage) ||
        /failed to fetch|networkerror|err_blocked|err_connection|blocked/i.test(code);
      const message = blocked
        ? `${rawMessage}. Probabile blocco da un'estensione (ad blocker, uBlock, AdGuard) o dalla rete: disattivala per questo sito o prova in modalità incognito.`
        : rawMessage;
      setError(`${code}: ${message}`);
      throw caught;
    }
  };

  const signOut = async () => {
    if (!isFirebaseConfigured) return;
    setError(null);
    try {
      const auth = getFirebaseAuth();
      await firebaseSignOut(auth);
      // onAuthStateChanged riapre poi una sessione anonima.
    } catch (caught) {
      const rawMessage = caught instanceof Error ? caught.message : String(caught);
      setError(rawMessage);
      throw caught;
    }
  };

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, configured: isFirebaseConfigured, error, signInWithGoogle, signOut }),
    [user, loading, error],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}