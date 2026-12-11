import { onCall, HttpsError } from "firebase-functions/v2/https";
import { REGION, env } from "./lib/env.js";
import { requireUid } from "./lib/admin.js";
import { testAiProvider } from "./ai.js";
import { testBuffer } from "./buffer.js";

interface ProviderSpec {
  id: string;
  label: string;
  keys: string[];
  adapter: boolean;
  note: string;
}

/**
 * What the backend can really do today. `adapter` means the code has a test and
 * can call the provider once the keys exist. Native services are already used by
 * the batch pipeline.
 */
const PROVIDERS: ProviderSpec[] = [
  { id: "chatgpt", label: "OpenAI", keys: ["OPENAI_API_KEY"], adapter: true, note: "Genera brief e didascalie; il test fa una generazione minima." },
  { id: "claude", label: "Anthropic", keys: ["ANTHROPIC_API_KEY"], adapter: true, note: "Genera didascalie; il test fa una generazione minima." },
  { id: "gemini", label: "Google Gemini", keys: ["GEMINI_API_KEY"], adapter: true, note: "Genera hashtag; il test fa una generazione minima." },
  { id: "mistral", label: "Mistral", keys: ["MISTRAL_API_KEY"], adapter: true, note: "Modello europeo; il test fa una generazione minima." },
  { id: "groq", label: "Groq", keys: ["GROQ_API_KEY"], adapter: true, note: "Inferenza molto rapida; il test fa una generazione minima." },
  { id: "grok", label: "Grok (xAI)", keys: ["XAI_API_KEY"], adapter: true, note: "Modelli Grok via API xAI; il test fa una generazione minima. La chiave xAI è a pagamento dopo i crediti iniziali: non confondere Grok con Groq." },
  { id: "openrouter", label: "OpenRouter", keys: ["OPENROUTER_API_KEY"], adapter: true, note: "Molti modelli gratuiti con una sola chiave; il test fa una generazione minima." },
  { id: "nvidia", label: "NVIDIA NIM", keys: ["NVIDIA_API_KEY"], adapter: true, note: "Modelli open-weight; il test fa una generazione minima." },
  { id: "elevenlabs", label: "ElevenLabs", keys: ["ELEVENLABS_API_KEY"], adapter: false, note: "Serve un adattatore per la sintesi vocale." },
  { id: "heygen", label: "HeyGen", keys: ["HEYGEN_API_KEY"], adapter: false, note: "Serve un adattatore per i video avatar." },
  { id: "runway", label: "Runway", keys: ["RUNWAY_API_SECRET"], adapter: false, note: "Serve un adattatore per la generazione video." },
  { id: "assemblyai", label: "AssemblyAI", keys: ["ASSEMBLYAI_API_KEY"], adapter: false, note: "Serve un adattatore per la trascrizione." },
  { id: "storage", label: "Supabase Storage", keys: ["STORAGE_ENDPOINT", "STORAGE_BUCKET", "STORAGE_ACCESS_KEY_ID", "STORAGE_SECRET_ACCESS_KEY"], adapter: true, note: "Bucket S3 privato per video e varianti." },
  { id: "instagram", label: "Instagram", keys: ["IG_APP_ID", "IG_APP_SECRET", "IG_REDIRECT_URI", "IG_TOKEN_ENC_KEY"], adapter: true, note: "Login, pubblicazione e insights." },
  { id: "firebase", label: "Firebase", keys: ["FIREBASE_SERVICE_ACCOUNT_JSON"], adapter: true, note: "Auth e Firestore lato server." },
  { id: "cron", label: "Cron tick", keys: ["TICK_SECRET"], adapter: true, note: "Chiamata periodica a /internal/tick." },
  { id: "google-sheets", label: "Google Sheets", keys: ["GOOGLE_SERVICE_ACCOUNT_JSON"], adapter: false, note: "Serve un adattatore per l'API Sheets." },
  { id: "notion", label: "Notion", keys: ["NOTION_TOKEN"], adapter: false, note: "Serve un adattatore per l'API Notion." },
  { id: "airtable", label: "Airtable", keys: ["AIRTABLE_TOKEN"], adapter: false, note: "Serve un adattatore per l'API Airtable." },
  { id: "slack", label: "Slack", keys: ["SLACK_WEBHOOK_URL"], adapter: true, note: "Webhook in ingresso per avvisi e approvazioni." },
  { id: "discord", label: "Discord", keys: ["DISCORD_WEBHOOK_URL"], adapter: true, note: "Webhook del canale per avvisi." },
  { id: "telegram", label: "Telegram", keys: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"], adapter: true, note: "Bot API sendMessage." },
  { id: "make", label: "Make", keys: ["MAKE_WEBHOOK_URL"], adapter: true, note: "POST JSON al webhook dello scenario." },
  { id: "n8n", label: "n8n", keys: ["N8N_WEBHOOK_URL"], adapter: true, note: "POST JSON al webhook n8n." },
  { id: "zapier", label: "Zapier", keys: ["ZAPIER_WEBHOOK_URL"], adapter: true, note: "POST JSON al Catch Hook." },
  { id: "buffer", label: "Buffer", keys: ["BUFFER_ACCESS_TOKEN"], adapter: true, note: "Programma i post con la Publish API; il test legge account e canali." },
  { id: "stripe", label: "Stripe", keys: ["STRIPE_SECRET_KEY"], adapter: false, note: "Serve un adattatore per Checkout." },
  { id: "brevo", label: "Brevo", keys: ["BREVO_API_KEY"], adapter: false, note: "Serve un adattatore per le email." },
];

function buildStatus() {
  return {
    backend: true,
    checkedAt: new Date().toISOString(),
    providers: Object.fromEntries(
      PROVIDERS.map((provider) => {
        const missing = provider.keys.filter((key) => !env(key));
        return [
          provider.id,
          {
            label: provider.label,
            configured: missing.length === 0,
            missing,
            adapter: provider.adapter,
            note: provider.note,
          },
        ];
      }),
    ),
  };
}

function missingKey(provider: ProviderSpec): string {
  return provider.keys.find((key) => !env(key)) ?? provider.keys[0] ?? "API_KEY";
}

export const integrationStatus = onCall({ region: REGION, timeoutSeconds: 30 }, async (request) => {
  requireUid(request);
  return buildStatus();
});

export const testIntegration = onCall({ region: REGION, timeoutSeconds: 60 }, async (request) => {
  requireUid(request);
  const id = String((request.data as { provider?: string } | undefined)?.provider ?? "");
  const spec = PROVIDERS.find((provider) => provider.id === id);
  if (!spec) throw new HttpsError("invalid-argument", `Provider sconosciuto: "${id}".`);
  if (!spec.adapter) {
    return {
      ok: false,
      code: "adapter_missing",
      message: `Nessun adattatore per ${spec.label}. ${spec.note} Variabili attese: ${spec.keys.join(", ")}.`,
    };
  }

  if (["chatgpt", "claude", "gemini", "mistral", "groq", "grok", "openrouter", "nvidia"].includes(id)) {
    return testAiProvider(id as Parameters<typeof testAiProvider>[0]);
  }

  if (["slack", "discord", "telegram", "make", "n8n", "zapier"].includes(id)) {
    return sendNotification(id, "AI-engine: test di collegamento riuscito.");
  }

  if (id === "buffer") {
    return testBuffer();
  }

  return {
    ok: false,
    code: "test_not_implemented",
    message: `Il test per ${spec.label} non è ancora implementato. Variabile attesa: ${missingKey(spec)}.`,
  };
});

export const notifyIntegration = onCall({ region: REGION, timeoutSeconds: 30 }, async (request) => {
  requireUid(request);
  const id = String((request.data as { provider?: string } | undefined)?.provider ?? "");
  const message = String((request.data as { message?: string } | undefined)?.message ?? "Workflow AI-engine completato.");
  return sendNotification(id, message.slice(0, 1_500));
});

async function sendNotification(id: string, message: string) {
  if (id === "slack") {
    const url = env("SLACK_WEBHOOK_URL");
    if (!url) return { ok: false, code: "missing_key", message: "Manca SLACK_WEBHOOK_URL su Render." };
    return requestJson(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: message }) });
  }
  if (id === "discord") {
    const url = env("DISCORD_WEBHOOK_URL");
    if (!url) return { ok: false, code: "missing_key", message: "Manca DISCORD_WEBHOOK_URL su Render." };
    return requestJson(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: message }) });
  }
  if (id === "telegram") {
    const token = env("TELEGRAM_BOT_TOKEN");
    const chatId = env("TELEGRAM_CHAT_ID");
    if (!token) return { ok: false, code: "missing_key", message: "Manca TELEGRAM_BOT_TOKEN su Render." };
    if (!chatId) return { ok: false, code: "missing_key", message: "Manca TELEGRAM_CHAT_ID su Render." };
    return requestJson(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: message }),
    });
  }
  if (["make", "n8n", "zapier"].includes(id)) {
    const key = id === "make" ? "MAKE_WEBHOOK_URL" : id === "n8n" ? "N8N_WEBHOOK_URL" : "ZAPIER_WEBHOOK_URL";
    const url = env(key);
    if (!url) return { ok: false, code: "missing_key", message: `Manca ${key} su Render.` };
    return requestJson(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source: "ai-engine", message, at: new Date().toISOString() }),
    });
  }
  return { ok: false, code: "adapter_missing", message: `Nessun adattatore di notifica per "${id}".` };
}

async function requestJson(
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
): Promise<{ ok: boolean; code: string; message: string; status?: number }> {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
    const body = await response.text();
    let detail = body;
    try {
      const parsed = JSON.parse(body) as { error?: { message?: string; type?: string } };
      detail = parsed.error?.message ?? body;
    } catch {
      // Keep the raw body.
    }
    return {
      ok: response.ok,
      code: `http_${response.status}`,
      status: response.status,
      message: response.ok
        ? "Il provider ha risposto correttamente."
        : `${response.status} ${response.statusText}: ${detail.slice(0, 600)}`,
    };
  } catch (error) {
    const caught = error as { name?: string; message?: string; cause?: { code?: string; message?: string } };
    const cause = caught.cause?.code ?? caught.cause?.message;
    return {
      ok: false,
      code: caught.name === "TimeoutError" ? "timeout" : "network_error",
      message: `${caught.name ?? "Error"}: ${caught.message ?? "errore di rete"}${cause ? ` (${cause})` : ""}`,
    };
  }
}
