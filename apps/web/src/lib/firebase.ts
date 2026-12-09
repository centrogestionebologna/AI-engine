import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, connectAuthEmulator, type Auth } from "firebase/auth";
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
  if (!isFirebaseConfigured) throw new Error("Firebase non è configurato. Imposta le variabili VITE_FIREBASE_* del progetto.");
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
  if (!authInstance) authInstance = getAuth(ensureApp());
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
