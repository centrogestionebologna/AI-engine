import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { REGION } from "./lib/env.js";
import { db, enforceRateLimit, requireUid } from "./lib/admin.js";

/**
 * Values the page Configurazione can save from the browser.
 * The document engineSecrets/config is read by the Admin SDK only: Firestore
 * rules deny every client read and write on purpose.
 */
export const CONFIG_KEYS = [
  "OPENAI_API_KEY",
  "OPENAI_MODEL",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_MODEL",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "MISTRAL_API_KEY",
  "MISTRAL_MODEL",
  "GROQ_API_KEY",
  "GROQ_MODEL",
  "OPENROUTER_API_KEY",
  "OPENROUTER_MODEL",
  "NVIDIA_API_KEY",
  "NVIDIA_MODEL",
  "IG_APP_ID",
  "IG_APP_SECRET",
  "IG_REDIRECT_URI",
  "IG_TOKEN_ENC_KEY",
  "STORAGE_ENDPOINT",
  "STORAGE_BUCKET",
  "STORAGE_REGION",
  "STORAGE_ACCESS_KEY_ID",
  "STORAGE_SECRET_ACCESS_KEY",
  "APP_URL",
  "TICK_SECRET",
  "BOOTSTRAP_ADMIN_EMAIL",
  "SLACK_WEBHOOK_URL",
  "DISCORD_WEBHOOK_URL",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_CHAT_ID",
  "MAKE_WEBHOOK_URL",
  "N8N_WEBHOOK_URL",
  "ZAPIER_WEBHOOK_URL",
] as const;

const ALLOWED = new Set<string>(CONFIG_KEYS);
const configRef = db.doc("engineSecrets/config");

/** Keys that really come from the host environment at boot. */
const bootEnv = new Set(
  Object.keys(process.env).filter((key) => Boolean(process.env[key]?.trim())),
);

const storedKeys = new Set<string>();
let hydrated = false;

/**
 * Copies the saved values into process.env for this process.
 * Everything else in the backend already reads process.env, so the forms work
 * without a new deploy and without the Render dashboard.
 */
export async function hydrateSecrets(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    const snap = await configRef.get();
    if (!snap.exists) return;
    const data = snap.data() as Record<string, unknown>;
    for (const [key, value] of Object.entries(data)) {
      if (!ALLOWED.has(key) || typeof value !== "string" || !value.trim()) continue;
      storedKeys.add(key);
      if (!process.env[key]?.trim()) process.env[key] = value.trim();
    }
  } catch (error) {
    console.error("secrets_hydrate_failed", { message: (error as Error).message });
  }
}

function statusFor(key: string) {
  const configured = Boolean(process.env[key]?.trim());
  const source = !configured ? "none" : storedKeys.has(key) ? "app" : "environment";
  return { key, configured, source } as const;
}

export const setupStatus = onCall({ region: REGION, timeoutSeconds: 30 }, async (request) => {
  requireUid(request);
  await hydrateSecrets();
  return {
    keys: CONFIG_KEYS.map((key) => statusFor(key)),
    checkedAt: new Date().toISOString(),
  };
});

const saveInput = z.object({
  values: z.record(z.string()).refine((values) => Object.keys(values).length <= 40, {
    message: "Troppi valori in una sola richiesta.",
  }),
});

export const saveSetupSecrets = onCall({ region: REGION, timeoutSeconds: 30 }, async (request) => {
  const uid = requireUid(request);
  await enforceRateLimit(uid, "saveSetupSecrets", 60, 3600);
  await hydrateSecrets();

  const parsed = saveInput.parse(request.data);
  const entries = Object.entries(parsed.values)
    .map(([key, value]) => [key, value.trim()] as const)
    .filter(([key, value]) => ALLOWED.has(key) && value.length <= 20_000);
  if (entries.length === 0) {
    throw new HttpsError("invalid-argument", "Nessun campo valido da salvare.");
  }

  const patch: Record<string, string | FieldValue> = {};
  const saved: string[] = [];
  const removed: string[] = [];

  for (const [key, value] of entries) {
    if (value === "") {
      patch[key] = FieldValue.delete();
      storedKeys.delete(key);
      if (!bootEnv.has(key)) delete process.env[key];
      removed.push(key);
      continue;
    }
    patch[key] = value;
    storedKeys.add(key);
    process.env[key] = value;
    saved.push(key);
  }

  await configRef.set(patch, { merge: true });
  return { saved, removed, checkedAt: new Date().toISOString() };
});

