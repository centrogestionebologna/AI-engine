import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type Auth,
  type User,
} from "firebase/auth";
import { getFirebaseAuth } from "./firebase";
import { isFirebaseConfigured } from "./config";
import { api } from "./api";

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

/** Ultimo account già salvato in appUsers, per non ripetere la chiamata. */
let recordedUid: string | null = null;

/** Salva l'utente nella raccolta dedicata appUsers a ogni nuovo accesso. */
function recordAccount(authUser: AuthUser): void {
  if (recordedUid === authUser.uid) return;
  recordedUid = authUser.uid;
  void api.recordSignIn().catch(() => {
    recordedUid = null;
  });
}

const googleProvider = new GoogleAuthProvider();

/** Google senza interfaccia: se la sessione Google esiste, l'accesso è immediato. */
const silentProvider = new GoogleAuthProvider();
silentProvider.setCustomParameters({ prompt: "none" });

const AUTO_LOGIN_KEY = "ai-engine.autoLogin.v1";
const AUTO_ATTEMPT_KEY = "ai-engine.autoLoginAttempt.v1";

/** Ricorda che questo browser ha già fatto l'accesso con Google. */
function setAutoLogin(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(AUTO_LOGIN_KEY, "1");
    else window.localStorage.removeItem(AUTO_LOGIN_KEY);
  } catch {
    // Storage bloccato: l'utente fa l'accesso a mano.
  }
}

function hasAutoLogin(): boolean {
  try {
    return window.localStorage.getItem(AUTO_LOGIN_KEY) === "1";
  } catch {
    return false;
  }
}

/** Evita un ciclo di redirect quando Google non risponde in modo silenzioso. */
function silentAttemptAllowed(): boolean {
  try {
    const last = Number(window.localStorage.getItem(AUTO_ATTEMPT_KEY) ?? 0);
    window.localStorage.setItem(AUTO_ATTEMPT_KEY, String(Date.now()));
    return Date.now() - last > 60_000;
  } catch {
    return false;
  }
}

/** Errori normali di un tentativo silenzioso: Google non ha una sessione attiva. */
const SILENT_FAILURES = new Set([
  "auth/redirect-cancelled-by-user",
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
  "auth/user-cancelled",
  "auth/operation-not-allowed",
]);

function toAuthUser(user: User): AuthUser {
  const hasGoogleProvider = user.providerData.some((provider) => provider.providerId === "google.com");
  // Solo Google è ammesso: un utente non anonimo con email è un utente Google,
  // anche quando il profilo cache non elenca ancora i provider.
  const isGoogle = hasGoogleProvider || (!user.isAnonymous && Boolean(user.email));
  return {
    uid: user.uid,
    email: user.email ?? "",
    displayName: user.displayName || user.email?.split("@")[0] || "tu",
    isGoogle,
  };
}

function errorText(caught: unknown): { code: string; message: string } {
  const code = (caught as { code?: string }).code ?? "auth/error";
  const rawMessage = caught instanceof Error ? caught.message : String(caught);
  const blocked =
    /failed to fetch|networkerror|err_blocked|err_connection|blocked/i.test(rawMessage) ||
    /failed to fetch|networkerror|err_blocked|err_connection|blocked/i.test(code);
  const message = blocked
    ? `${rawMessage}. Probabile blocco da un'estensione (ad blocker, uBlock, AdGuard) o dalla rete: disattivala per questo sito o prova in modalità incognito.`
    : rawMessage;
  return { code, message };
}

/** Errori del popup che devono passare al redirect. */
const REDIRECT_FALLBACK_CODES = new Set([
  "auth/popup-blocked",
  "auth/operation-not-supported-in-this-environment",
  "auth/web-storage-unsupported",
  "auth/cancelled-popup-request",
  "auth/argument-error",
]);

/**
 * Accesso obbligatorio con Google: senza login l'app mostra solo la pagina di
 * accesso. Con Google lo stesso account è disponibile su telefono e computer.
 * Le vecchie sessioni anonime vengono chiuse.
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

    const applyUser = (firebaseUser: User | null) => {
      if (cancelled) return;
      if (!firebaseUser) {
        setUser(null);
        return;
      }
      // Una vecchia sessione anonima non vale più: solo Google è ammesso.
      if (firebaseUser.isAnonymous) {
        setUser(null);
        void firebaseSignOut(auth);
        return;
      }
      const authUser = toAuthUser(firebaseUser);
      setUser(authUser);
      setError(null);
      recordAccount(authUser);
    };

    // La pagina di accesso appare solo dopo che stato di autenticazione e
    // ritorno dal redirect sono stati letti.
    let authSettled = false;
    let redirectSettled = false;
    let currentUser: User | null = null;

    const applyState = (firebaseUser: User | null) => {
      currentUser = firebaseUser && !firebaseUser.isAnonymous ? firebaseUser : null;
      applyUser(firebaseUser);
    };

    /**
     * Senza sessione salvata prova l'accesso Google silenzioso: se il browser ha
     * già un account Google attivo, l'utente non inserisce le credenziali.
     */
    const trySilentLogin = (): boolean => {
      if (cancelled || currentUser || !hasAutoLogin()) return false;
      if (!silentAttemptAllowed()) {
        // Un tentativo recente non è riuscito: niente ciclo, si accede a mano.
        setAutoLogin(false);
        return false;
      }
      void signInWithRedirect(auth, silentProvider).catch(() => {
        setAutoLogin(false);
      });
      return true;
    };

    const finishLoading = () => {
      if (cancelled || !authSettled || !redirectSettled) return;
      if (currentUser) {
        setLoading(false);
        return;
      }
      // La pagina resta in caricamento mentre Google risponde.
      if (trySilentLogin()) return;
      setLoading(false);
    };

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      applyState(firebaseUser);
      if (firebaseUser && !firebaseUser.isAnonymous) setAutoLogin(true);
      authSettled = true;
      finishLoading();
    });

    // Completa un accesso con redirect (telefono e computer).
    getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          applyState(result.user);
          setAutoLogin(true);
        }
      })
      .catch((caught: unknown) => {
        const { code, message } = errorText(caught);
        console.warn("redirect sign-in failed", caught);
        if (SILENT_FAILURES.has(code)) {
          // Tentativo silenzioso senza esito: si torna alla pagina di accesso.
          setAutoLogin(false);
          return;
        }
        if (!cancelled) setError(`${code}: ${message}`);
      })
      .finally(() => {
        redirectSettled = true;
        finishLoading();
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
    const auth: Auth = getFirebaseAuth();
    try {
      // Il popup evita i blocchi dei cookie di terze parti che riportano alla
      // pagina di accesso dopo il redirect.
      await signInWithPopup(auth, googleProvider);
    } catch (caught) {
      const { code, message } = errorText(caught);
      if (code === "auth/popup-closed-by-user") {
        setError("Accesso annullato.");
        return;
      }
      if (!REDIRECT_FALLBACK_CODES.has(code)) {
        setError(`${code}: ${message}`);
        throw caught;
      }
      try {
        await signInWithRedirect(auth, googleProvider);
      } catch (redirectError) {
        const redirect = errorText(redirectError);
        setError(`${redirect.code}: ${redirect.message}`);
        throw redirectError;
      }
    }
  };

  const signOut = async () => {
    if (!isFirebaseConfigured) return;
    setError(null);
    try {
      const auth = getFirebaseAuth();
      setAutoLogin(false);
      recordedUid = null;
      await firebaseSignOut(auth);
    } catch (caught) {
      const message = errorText(caught).message;
      setError(message);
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
