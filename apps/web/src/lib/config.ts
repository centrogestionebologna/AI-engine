import { resolveAppName } from "@app/shared";

export interface RuntimeConfig {
  firebase?: Partial<
    Record<"apiKey" | "authDomain" | "projectId" | "appId" | "messagingSenderId" | "storageBucket", string>
  >;
  apiBaseUrl?: string;
}

declare global {
  interface Window {
    __AI_ENGINE_RUNTIME__?: RuntimeConfig;
  }
}

const runtime = typeof window !== "undefined" ? window.__AI_ENGINE_RUNTIME__ : undefined;
const runtimeFirebase = runtime?.firebase ?? {};
const env = import.meta.env;

function value(runtimeValue: string | undefined, envValue: string | undefined): string | undefined {
  const clean = runtimeValue?.trim();
  if (clean) return clean;
  const fallback = envValue?.trim();
  return fallback || undefined;
}

export const appName = resolveAppName(env.VITE_APP_NAME as string | undefined);

export const firebaseConfig = {
  apiKey: value(runtimeFirebase.apiKey, env.VITE_FIREBASE_API_KEY as string | undefined),
  authDomain: value(runtimeFirebase.authDomain, env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined),
  projectId: value(runtimeFirebase.projectId, env.VITE_FIREBASE_PROJECT_ID as string | undefined),
  appId: value(runtimeFirebase.appId, env.VITE_FIREBASE_APP_ID as string | undefined),
  messagingSenderId: value(runtimeFirebase.messagingSenderId, env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined),
  storageBucket: value(runtimeFirebase.storageBucket, env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined),
};

export const functionsRegion = (env.VITE_FIREBASE_REGION as string | undefined) ?? "europe-west1";
export const apiBaseUrl = (((runtime?.apiBaseUrl as string | undefined) ?? env.VITE_API_BASE_URL ?? "") as string).replace(
  /\/$/,
  "",
);
export const turnstileSiteKey = (env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? "";
export const appCheckSiteKey = (env.VITE_FIREBASE_APP_CHECK_SITE_KEY as string | undefined) ?? "";

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain && firebaseConfig.appId,
);

export const supportEmail = "[EMAIL_SUPPORTO]";

export function igProfileUrl(username: string): string {
  return `https://www.instagram.com/${username.replace(/^@/, "")}/`;
}
