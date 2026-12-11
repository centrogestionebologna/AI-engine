/**
 * Campi che la pagina Configurazione mostra come form.
 * Ogni chiave è nella lista bianca del backend (functions/src/setup.ts).
 */
export type AutoFill = "app-url" | "ig-redirect" | "random-secret";

export interface SetupField {
  key: string;
  label: string;
  hint: string;
  secret?: boolean;
  placeholder?: string;
  link?: { label: string; href: string };
  autoFill?: AutoFill;
  /** Non serve per partire: il backend ha un default. */
  optional?: boolean;
}

export interface SetupSection {
  id: string;
  title: string;
  description: string;
  fields: SetupField[];
  testProviders?: string[];
  note?: string;
}

export const setupSections: SetupSection[] = [
  {
    id: "ai",
    title: "Chiavi AI",
    description:
      "Incolla le chiavi qui. Il backend le usa subito: brief, didascalie e hashtag non hanno più bisogno del pannello Render.",
    testProviders: ["chatgpt", "claude", "gemini", "mistral", "groq", "grok", "openrouter", "nvidia"],
    fields: [
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        hint: "Platform → API keys → Create new secret key. Inizia con sk-.",
        secret: true,
        placeholder: "sk-…",
        link: { label: "OpenAI API keys", href: "https://platform.openai.com/api-keys" },
      },
      {
        key: "OPENAI_MODEL",
        label: "Modello OpenAI",
        hint: "Facoltativo. Se lo lasci vuoto il backend usa gpt-4o-mini.",
        placeholder: "gpt-4o-mini",
        optional: true,
      },
      {
        key: "ANTHROPIC_API_KEY",
        label: "Anthropic API key",
        hint: "Console → API keys → Create key. Inizia con sk-ant-.",
        secret: true,
        placeholder: "sk-ant-…",
        link: { label: "Anthropic Console", href: "https://console.anthropic.com/settings/keys" },
      },
      {
        key: "ANTHROPIC_MODEL",
        label: "Modello Anthropic",
        hint: "Facoltativo. Default: claude-sonnet-4-5.",
        placeholder: "claude-sonnet-4-5",
        optional: true,
      },
      {
        key: "GEMINI_API_KEY",
        label: "Google Gemini API key",
        hint: "Google AI Studio → Get API key. Basta una chiave per progetto.",
        secret: true,
        placeholder: "AIza…",
        link: { label: "Google AI Studio", href: "https://aistudio.google.com/app/apikey" },
      },
      {
        key: "GEMINI_MODEL",
        label: "Modello Gemini",
        hint: "Facoltativo. Default: gemini-3.5-flash-lite.",
        placeholder: "gemini-3.5-flash-lite",
        optional: true,
      },
      {
        key: "MISTRAL_API_KEY",
        label: "Mistral API key",
        hint: "Console → API keys → Create new key. Piano gratuito senza carta.",
        secret: true,
        placeholder: "chiave Mistral",
        link: { label: "Mistral Console", href: "https://console.mistral.ai/api-keys" },
      },
      {
        key: "MISTRAL_MODEL",
        label: "Modello Mistral",
        hint: "Facoltativo. Default: mistral-small-latest.",
        placeholder: "mistral-small-latest",
        optional: true,
      },
      {
        key: "GROQ_API_KEY",
        label: "Groq API key",
        hint: "Groq Console → API Keys → Create API Key. Inizia con gsk_.",
        secret: true,
        placeholder: "gsk_…",
        link: { label: "Groq Console", href: "https://console.groq.com/keys" },
      },
      {
        key: "GROQ_MODEL",
        label: "Modello Groq",
        hint: "Facoltativo. Default: openai/gpt-oss-20b.",
        placeholder: "openai/gpt-oss-20b",
        optional: true,
      },
      {
        key: "XAI_API_KEY",
        label: "Grok (xAI) API key",
        hint: "console.x.ai → API Keys. Non è Groq: sono due servizi diversi. L'API xAI è a pagamento dopo eventuali crediti iniziali.",
        secret: true,
        placeholder: "xai-…",
        link: { label: "xAI Console", href: "https://console.x.ai/team/default/api-keys" },
      },
      {
        key: "XAI_MODEL",
        label: "Modello Grok (xAI)",
        hint: "Facoltativo. Default: grok-4.3.",
        placeholder: "grok-4.3",
        optional: true,
      },
      {
        key: "OPENROUTER_API_KEY",
        label: "OpenRouter API key",
        hint: "OpenRouter → Keys → Create key. Inizia con sk-or-v1-.",
        secret: true,
        placeholder: "sk-or-v1-…",
        link: { label: "OpenRouter Keys", href: "https://openrouter.ai/keys" },
      },
      {
        key: "OPENROUTER_MODEL",
        label: "Modello OpenRouter",
        hint: "Facoltativo. Default: meta-llama/llama-3.3-70b-instruct:free. Scegli un modello :free per non pagare.",
        placeholder: "meta-llama/llama-3.3-70b-instruct:free",
        optional: true,
      },
      {
        key: "NVIDIA_API_KEY",
        label: "NVIDIA NIM API key",
        hint: "build.nvidia.com → Settings → API Keys. Inizia con nvapi-.",
        secret: true,
        placeholder: "nvapi-…",
        link: { label: "NVIDIA API Catalog", href: "https://build.nvidia.com/settings/api-keys" },
      },
      {
        key: "NVIDIA_MODEL",
        label: "Modello NVIDIA NIM",
        hint: "Facoltativo. Default: meta/llama-3.3-70b-instruct.",
        placeholder: "meta/llama-3.3-70b-instruct",
        optional: true,
      },
    ],
    note: "Una chiave basta per partire. Con più provider il carico si divide: i compiti brevi vanno prima a Groq, Grok, Mistral, OpenRouter e NVIDIA; Gemini resta per ultimo perché a volte è sovraccarico. Se un provider è pieno (429/503), il motore riprova una volta dopo qualche secondo e poi passa al successivo. Google AI Studio, OpenRouter, NVIDIA NIM, Groq e Mistral hanno un piano gratuito senza carta. Grok (xAI) ha chiave propria ed è a pagamento dopo eventuali crediti iniziali: non confonderlo con Groq.",
  },
  {
    id: "instagram",
    title: "Instagram",
    description:
      "Servono l'app Meta e il suo indirizzo di ritorno. Il campo del redirect si compila da solo con l'URL del backend.",
    fields: [
      {
        key: "IG_APP_ID",
        label: "Instagram App ID",
        hint: "Meta for Developers → la tua app → Impostazioni di base → ID app.",
        placeholder: "1234567890",
        link: { label: "Meta for Developers", href: "https://developers.facebook.com/apps" },
      },
      {
        key: "IG_APP_SECRET",
        label: "Instagram App Secret",
        hint: "Stessa pagina, campo Chiave segreta. Non condividerla.",
        secret: true,
        placeholder: "••••••••",
      },
      {
        key: "IG_REDIRECT_URI",
        label: "Redirect URI",
        hint: "Deve essere identico a quello scritto nell'app Meta. Premi Compila campi automatici.",
        autoFill: "ig-redirect",
        placeholder: "https://tuo-servizio.onrender.com/instagram/callback",
      },
      {
        key: "IG_TOKEN_ENC_KEY",
        label: "Chiave di cifratura dei token",
        hint: "Stringa casuale per cifrare il token Instagram sul server. Generala con Compila campi automatici.",
        secret: true,
        autoFill: "random-secret",
        placeholder: "64 caratteri esadecimali",
      },
    ],
  },
  {
    id: "storage",
    title: "Supabase Storage",
    description:
      "Video e varianti stanno in un bucket privato. Prendi i valori da Supabase → Storage → S3 access keys.",
    fields: [
      {
        key: "STORAGE_ENDPOINT",
        label: "Endpoint S3",
        hint: "Supabase → Project Settings → Storage → S3 endpoint, di solito https://<progetto>.supabase.co/storage/v1/s3.",
        placeholder: "https://abcdefgh.supabase.co/storage/v1/s3",
        link: { label: "Supabase Dashboard", href: "https://supabase.com/dashboard" },
      },
      {
        key: "STORAGE_BUCKET",
        label: "Bucket",
        hint: "Nome del bucket privato. Default consigliato: media.",
        placeholder: "media",
      },
      {
        key: "STORAGE_REGION",
        label: "Regione",
        hint: "Regione del progetto Supabase, per esempio eu-central-1. Se è vuota vale eu-central-1.",
        placeholder: "eu-central-1",
        optional: true,
      },
      {
        key: "STORAGE_ACCESS_KEY_ID",
        label: "Access key ID",
        hint: "Supabase → Storage → S3 access keys → Create key.",
        secret: true,
        placeholder: "access key id",
      },
      {
        key: "STORAGE_SECRET_ACCESS_KEY",
        label: "Secret access key",
        hint: "Compare una sola volta: incollala qui e conservala.",
        secret: true,
        placeholder: "secret access key",
      },
    ],
  },
  {
    id: "engine",
    title: "Motore e tick",
    description:
      "L'URL pubblico della webapp, il segreto del cron e la tua email da amministratore. I primi due si compilano da soli.",
    fields: [
      {
        key: "APP_URL",
        label: "URL pubblico della webapp",
        hint: "Lo stesso dominio che apri nel browser. Serve al login Instagram e alle notifiche.",
        autoFill: "app-url",
        placeholder: "https://tuo-dominio.workers.dev",
      },
      {
        key: "TICK_SECRET",
        label: "Segreto del tick",
        hint: "Password per il cron che chiama /internal/tick. Generala qui e copiala in cron-job.org.",
        secret: true,
        autoFill: "random-secret",
        placeholder: "64 caratteri esadecimali",
      },
      {
        key: "BOOTSTRAP_ADMIN_EMAIL",
        label: "Email del primo admin",
        hint: "L'account con questa email può attivare il ruolo admin dal pulsante in fondo.",
        placeholder: "nome@dominio.it",
      },
    ],
  },
  {
    id: "notify",
    title: "Notifiche e automazioni",
    description:
      "Webhook facoltativi: quando il workflow parte o finisce, i nodi collegati mandano un messaggio.",
    fields: [
      {
        key: "SLACK_WEBHOOK_URL",
        label: "Slack webhook",
        hint: "Slack → Apps → Incoming Webhooks → Add New Webhook.",
        secret: true,
        placeholder: "https://hooks.slack.com/services/…",
        link: { label: "Slack API", href: "https://api.slack.com/apps" },
      },
      {
        key: "DISCORD_WEBHOOK_URL",
        label: "Discord webhook",
        hint: "Discord → Server Settings → Integrations → Webhooks.",
        secret: true,
        placeholder: "https://discord.com/api/webhooks/…",
      },
      {
        key: "TELEGRAM_BOT_TOKEN",
        label: "Telegram bot token",
        hint: "Apri @BotFather, crea un bot e copia il token.",
        secret: true,
        placeholder: "123456:ABC…",
        link: { label: "BotFather", href: "https://t.me/BotFather" },
      },
      {
        key: "TELEGRAM_CHAT_ID",
        label: "Telegram chat ID",
        hint: "La chat che riceve i messaggi. Scrivile una volta, poi usa getUpdates per leggere l'ID.",
        placeholder: "123456789",
      },
      {
        key: "MAKE_WEBHOOK_URL",
        label: "Make webhook",
        hint: "Make → scenario → Webhooks → Custom webhook.",
        secret: true,
        placeholder: "https://hook.eu1.make.com/…",
      },
      {
        key: "N8N_WEBHOOK_URL",
        label: "n8n webhook",
        hint: "n8n → Workflow → nodo Webhook → Production URL.",
        secret: true,
        placeholder: "https://n8n.tuodominio.it/webhook/…",
      },
      {
        key: "ZAPIER_WEBHOOK_URL",
        label: "Zapier webhook",
        hint: "Zapier → Webhooks by Zapier → Catch Hook.",
        secret: true,
        placeholder: "https://hooks.zapier.com/hooks/catch/…",
      },
    ],
  },
];

export function autoValue(kind: AutoFill, backendUrl: string): string {
  if (kind === "app-url") return backendUrl;
  if (kind === "ig-redirect") return `${backendUrl}/instagram/callback`;
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const setupKeysBySection: Record<string, string[]> = Object.fromEntries(
  setupSections.map((section) => [section.id, section.fields.map((field) => field.key)]),
);
