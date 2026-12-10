import { useSyncExternalStore } from "react";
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

/** Chiave localStorage dove la pagina Configurazione salva l'URL del backend. */
export const backendStorageKey = "ai-engine.backend.v1";

export function normalizeBackendUrl(raw: string | undefined | null): string {
  const clean = (raw ?? "").trim().replace(/\/+$/, "");
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

function readStoredBackendUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    return normalizeBackendUrl(window.localStorage.getItem(backendStorageKey));
  } catch {
    return "";
  }
}

const runtimeApiBaseUrl = normalizeBackendUrl(runtime?.apiBaseUrl);
const envApiBaseUrl = normalizeBackendUrl(env.VITE_API_BASE_URL as string | undefined);

export type ApiBaseUrlSource = "browser" | "runtime-config" | "build" | "none";

function sourceOf(stored: string): ApiBaseUrlSource {
  if (stored) return "browser";
  if (runtimeApiBaseUrl) return "runtime-config";
  if (envApiBaseUrl) return "build";
  return "none";
}

const storedOnBoot = readStoredBackendUrl();

/** URL del backend. Cambia con setApiBaseUrl e resta aggiornato per chi lo importa. */
export let apiBaseUrl = storedOnBoot || runtimeApiBaseUrl || envApiBaseUrl;

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function subscribeApiBaseUrl(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getApiBaseUrl(): string {
  return apiBaseUrl;
}

export function getApiBaseUrlSource(): ApiBaseUrlSource {
  return sourceOf(readStoredBackendUrl());
}

/**
 * Salva l'URL del backend in questo browser e aggiorna l'app senza ricaricare la pagina.
 * Con una stringa vuota torna al valore di runtime-config.json o della build.
 */
export function setApiBaseUrl(next: string): string {
  const clean = normalizeBackendUrl(next);
  if (typeof window !== "undefined") {
    try {
      if (clean) window.localStorage.setItem(backendStorageKey, clean);
      else window.localStorage.removeItem(backendStorageKey);
    } catch {
      // Storage pieno o bloccato: l'app usa comunque il valore in memoria.
    }
  }
  apiBaseUrl = clean || runtimeApiBaseUrl || envApiBaseUrl;
  emit();
  return apiBaseUrl;
}

export function clearStoredApiBaseUrl(): string {
  return setApiBaseUrl("");
}

export function useApiBaseUrl(): string {
  return useSyncExternalStore(subscribeApiBaseUrl, getApiBaseUrl, getApiBaseUrl);
}

export const appName = resolveAppName(env.VITE_APP_NAME as string | undefined);

/** Chiave localStorage dove la pagina Configurazione salva la config web Firebase. */
export const firebaseStorageKey = "ai-engine.firebase.v1";

export interface BrowserFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

function readBrowserFirebaseConfig(): Partial<BrowserFirebaseConfig> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(firebaseStorageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const pick = (key: keyof BrowserFirebaseConfig) =>
      typeof parsed[key] === "string" && (parsed[key] as string).trim()
        ? (parsed[key] as string).trim()
        : undefined;
    return { apiKey: pick("apiKey"), authDomain: pick("authDomain"), projectId: pick("projectId"), appId: pick("appId") };
  } catch {
    return {};
  }
}

const browserFirebase = readBrowserFirebaseConfig();

export const firebaseConfig = {
  apiKey: browserFirebase.apiKey || value(runtimeFirebase.apiKey, env.VITE_FIREBASE_API_KEY as string | undefined),
  authDomain: browserFirebase.authDomain || value(runtimeFirebase.authDomain, env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined),
  projectId: browserFirebase.projectId || value(runtimeFirebase.projectId, env.VITE_FIREBASE_PROJECT_ID as string | undefined),
  appId: browserFirebase.appId || value(runtimeFirebase.appId, env.VITE_FIREBASE_APP_ID as string | undefined),
  messagingSenderId: value(runtimeFirebase.messagingSenderId, env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined),
  storageBucket: value(runtimeFirebase.storageBucket, env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined),
};

/** Salva la config web Firebase in questo browser. Ricarica la pagina per applicarla. */
export function saveBrowserFirebaseConfig(next: BrowserFirebaseConfig): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    firebaseStorageKey,
    JSON.stringify({
      apiKey: next.apiKey.trim(),
      authDomain: next.authDomain.trim(),
      projectId: next.projectId.trim(),
      appId: next.appId.trim(),
    }),
  );
}

export function clearBrowserFirebaseConfig(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(firebaseStorageKey);
}

export function hasBrowserFirebaseConfig(): boolean {
  return Boolean(browserFirebase.apiKey || browserFirebase.projectId);
}

export const functionsRegion = (env.VITE_FIREBASE_REGION as string | undefined) ?? "europe-west1";
export const turnstileSiteKey = (env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? "";
export const appCheckSiteKey = (env.VITE_FIREBASE_APP_CHECK_SITE_KEY as string | undefined) ?? "";

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain && firebaseConfig.appId,
);

export const supportEmail = "[EMAIL_SUPPORTO]";

export function igProfileUrl(username: string): string {
  return `https://www.instagram.com/${username.replace(/^@/, "")}/`;
}
