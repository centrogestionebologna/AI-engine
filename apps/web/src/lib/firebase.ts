import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  setPersistence,
  type Auth,
} from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, type Firestore } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator, type Functions } from "firebase/functions";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { appCheckSiteKey, isFirebaseConfigured, firebaseConfig, functionsRegion } from "./config";

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let fnInstance: Functions | null = null;
let emulatorsBound = false;
let appCheckReady = false;

function ensureApp(): FirebaseApp {
  if (!isFirebaseConfigured) {
    const missing = [
      ["apiKey (VITE_FIREBASE_API_KEY)", firebaseConfig.apiKey],
      ["authDomain (VITE_FIREBASE_AUTH_DOMAIN)", firebaseConfig.authDomain],
      ["projectId (VITE_FIREBASE_PROJECT_ID)", firebaseConfig.projectId],
      ["appId (VITE_FIREBASE_APP_ID)", firebaseConfig.appId],
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);
    throw new Error(
      `Firebase non è configurato. Mancano: ${missing.join(", ")}. Aggiungili in apps/web/public/runtime-config.json o nelle variabili VITE_* di build.`,
    );
  }
  if (!app) {
    app = initializeApp({
      apiKey: firebaseConfig.apiKey,
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      appId: firebaseConfig.appId,
      messagingSenderId: firebaseConfig.messagingSenderId,
      storageBucket: firebaseConfig.storageBucket,
    });
  }

  if (appCheckSiteKey && !appCheckReady) {
    appCheckReady = true;
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }

  return app;
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    authInstance = getAuth(ensureApp());
    // Sessione salvata nel browser: alla riapertura l'account è già attivo.
    void setPersistence(authInstance, browserLocalPersistence).catch(() => {
      // Se il browser blocca lo storage, Firebase usa la sua persistenza di default.
    });
  }
  return authInstance;
}

export function getDb(): Firestore {
  if (!dbInstance) dbInstance = getFirestore(ensureApp());
  return dbInstance;
}

export function getFns(): Functions {
  if (!fnInstance) fnInstance = getFunctions(ensureApp(), functionsRegion);
  const useEmulators = import.meta.env.VITE_USE_EMULATORS === "1";
  if (useEmulators && !emulatorsBound) {
    emulatorsBound = true;
    connectAuthEmulator(getFirebaseAuth(), "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(getDb(), "127.0.0.1", 8080);
    connectFunctionsEmulator(fnInstance, "127.0.0.1", 5001);
  }
  return fnInstance;
}
