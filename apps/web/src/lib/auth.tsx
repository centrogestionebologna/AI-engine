import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { getFirebaseAuth, getFns } from "./firebase";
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
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(user: User): AuthUser {
  return {
    uid: user.uid,
    email: user.email ?? "",
    displayName: user.displayName || user.email?.split("@")[0] || "Creator",
  };
}

function assertConfigured(): void {
  if (!isFirebaseConfigured) {
    throw new Error(
      "Firebase non è configurato. Imposta le variabili VITE_FIREBASE_* prima di accedere. Vedi la pagina /setup.",
    );
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }
    return onAuthStateChanged(getFirebaseAuth(), (firebaseUser) => {
      setUser(firebaseUser ? toAuthUser(firebaseUser) : null);
      setLoading(false);
    });
  }, []);

  const ensureProfile = useCallback(async () => {
    try {
      await httpsCallable(getFns(), "ensureProfile")({});
    } catch (error) {
      console.warn("ensureProfile failed", error);
    }
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      assertConfigured();
      await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
      await ensureProfile();
    },
    [ensureProfile],
  );

  const signUp = useCallback(
    async (email: string, password: string, displayName: string) => {
      assertConfigured();
      const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
      await updateProfile(credential.user, { displayName });
      await ensureProfile();
      setUser(toAuthUser(credential.user));
    },
    [ensureProfile],
  );

  const signInWithGoogle = useCallback(async () => {
    assertConfigured();
    await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
    await ensureProfile();
  }, [ensureProfile]);

  const signOutUser = useCallback(async () => {
    assertConfigured();
    await signOut(getFirebaseAuth());
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      configured: isFirebaseConfigured,
      signIn,
      signUp,
      signInWithGoogle,
      signOutUser,
    }),
    [user, loading, signIn, signUp, signInWithGoogle, signOutUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
