import { resolveAppName } from "@app/shared";

const env = import.meta.env;

export const appName = resolveAppName(env.VITE_APP_NAME as string | undefined);

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
};

export const functionsRegion = (env.VITE_FIREBASE_REGION as string | undefined) ?? "europe-west1";
export const apiBaseUrl = ((env.VITE_API_BASE_URL as string | undefined) ?? "").replace(/\/$/, "");
export const turnstileSiteKey = (env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? "";
export const appCheckSiteKey = (env.VITE_FIREBASE_APP_CHECK_SITE_KEY as string | undefined) ?? "";

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain && firebaseConfig.appId,
);

export const supportEmail = "[EMAIL_SUPPORTO]";

export function igProfileUrl(username: string): string {
  return `https://www.instagram.com/${username.replace(/^@/, "")}/`;
}
