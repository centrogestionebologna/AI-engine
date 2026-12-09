import { defineSecret } from "firebase-functions/params";

export const REGION = "europe-west1";

/** Secrets live in Google Secret Manager. Never in the repo, never in logs. */
export const STORAGE_ACCESS_KEY_ID = defineSecret("STORAGE_ACCESS_KEY_ID");
export const STORAGE_SECRET_ACCESS_KEY = defineSecret("STORAGE_SECRET_ACCESS_KEY");
export const IG_APP_SECRET = defineSecret("IG_APP_SECRET");
export const IG_TOKEN_ENC_KEY = defineSecret("IG_TOKEN_ENC_KEY");
export const TASKS_SECRET = defineSecret("TASKS_SHARED_SECRET");

export const SECRETS_ALL = [
  STORAGE_ACCESS_KEY_ID,
  STORAGE_SECRET_ACCESS_KEY,
  IG_APP_SECRET,
  IG_TOKEN_ENC_KEY,
  TASKS_SECRET,
];

export function env(name: string, fallback = ""): string {
  const value = process.env[name];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : fallback;
}

export function requiredEnv(name: string): string {
  const value = env(name);
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export function appUrl(): string {
  return env("APP_URL", "http://localhost:5173").replace(/\/$/, "");
}

