import { onCall, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { LIMITS } from "@app/shared";
import { REGION, env } from "./lib/env.js";
import { enforceRateLimit, requireUid } from "./lib/admin.js";

const AI_PROVIDERS = ["chatgpt", "claude", "gemini", "mistral", "groq", "grok", "openrouter", "nvidia"] as const;
type AiProvider = (typeof AI_PROVIDERS)[number];

const LABELS: Record<AiProvider, string> = {
  chatgpt: "OpenAI (ChatGPT)",
  claude: "Anthropic (Claude)",
  gemini: "Google Gemini",
  mistral: "Mistral",
  groq: "Groq",
  grok: "Grok (xAI)",
  openrouter: "OpenRouter",
  nvidia: "NVIDIA NIM",
};

const KEYS: Record<AiProvider, string> = {
  chatgpt: "OPENAI_API_KEY",
  claude: "ANTHROPIC_API_KEY",
  gemini: "GEMINI_API_KEY",
  mistral: "MISTRAL_API_KEY",
  groq: "GROQ_API_KEY",
  grok: "XAI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  nvidia: "NVIDIA_API_KEY",
};

/** Providers with an OpenAI-compatible chat completions endpoint. */
const OPENAI_COMPATIBLE: Record<
  Exclude<AiProvider, "chatgpt" | "claude" | "gemini">,
  { url: string; modelKey: string; defaultModel: string; extraHeaders?: Record<string, string> }
> = {
  mistral: {
    url: "https://api.mistral.ai/v1/chat/completions",
    modelKey: "MISTRAL_MODEL",
    defaultModel: "mistral-small-latest",
  },
  groq: {
    url: "https://api.groq.com/openai/v1/chat/completions",
    modelKey: "GROQ_MODEL",
    defaultModel: "openai/gpt-oss-20b",
  },
  grok: {
    url: "https://api.x.ai/v1/chat/completions",
    modelKey: "XAI_MODEL",
    defaultModel: "grok-4.3",
  },
  openrouter: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    modelKey: "OPENROUTER_MODEL",
    defaultModel: "meta-llama/llama-3.3-70b-instruct:free",
    extraHeaders: { "HTTP-Referer": "https://ai-engine.centrogestionebologna.workers.dev", "X-Title": "AI-engine" },
  },
  nvidia: {
    url: "https://integrate.api.nvidia.com/v1/chat/completions",
    modelKey: "NVIDIA_MODEL",
    defaultModel: "meta/llama-3.3-70b-instruct",
  },
};

const LEVEL_LABELS: Record<string, string> = {
  light: "leggero",
  medium: "medio",
  strong: "forte",
};

const aiDraftInput = z.object({
  title: z.string().trim().min(2).max(LIMITS.titleMaxChars),
  level: z.enum(["light", "medium", "strong"]),
  variantCount: z.number().int().min(3).max(LIMITS.maxVariantsPerBatch),
  providers: z.array(z.enum(AI_PROVIDERS)).min(1).max(AI_PROVIDERS.length),
  sourceKind: z.enum(["video", "image", "text", "link"]).optional(),
  sourceText: z.string().trim().max(8_000).optional(),
  sourceUrl: z.string().trim().max(2_000).optional(),
});

class AiError extends Error {
  code: string;
  status?: number;
  cause?: { code?: string; message?: string };

  constructor(code: string, message: string, status?: number, cause?: { code?: string; message?: string }) {
    super(message);
    this.name = "AiError";
    this.code = code;
    this.status = status;
    this.cause = cause;
  }
}

/** Real check used by the Verify button: one small text generation per provider. */
export async function testAiProvider(provider: AiProvider) {
  try {
    const text = await callProvider(provider, "Rispondi con una sola parola: OK.");
    return {
      ok: true,
      code: "ok",
      message: `${LABELS[provider]}: risposta ricevuta (${text.trim().slice(0, 80)}).`,
    };
  } catch (error) {
    const caught = error as AiError;
    return {
      ok: false,
      code: caught.code ?? "ai_error",
      status: caught.status,
      message: caught.message,
    };
  }
}

/** Runs one prompt with the first configured provider. Used by the Freebuff tasks. */
export const FREE_FIRST_ORDER: AiProvider[] = [
  "groq",
  "grok",
  "mistral",
  "openrouter",
  "nvidia",
  "chatgpt",
  "claude",
  "gemini",
];

export async function generateWithAnyProvider(
  prompt: string,
  preferred: AiProvider[] = FREE_FIRST_ORDER,
): Promise<{ text: string; provider: AiProvider }> {
  const available = AI_PROVIDERS.filter((provider) => Boolean(env(KEYS[provider])));
  if (available.length === 0) {
    throw new AiError(
      "missing_key",
      `Nessuna chiave AI configurata. Apri Configurazione → Chiavi AI. Mancano: ${AI_PROVIDERS.map((provider) => KEYS[provider]).join(", ")}.`,
    );
  }
  const errors: string[] = [];
  const used = new Set<AiProvider>();
  const result = await firstSuccess(prefer(available, preferred), () => prompt, errors, used);
  if (!result) throw new AiError("all_failed", errors.join(" | "));
  return result;
}

/**
 * Real AI step for the Execute button.
 *
 * The active nodes are used in this order: ChatGPT writes the brief, Claude writes
 * the captions, Gemini writes the hashtags. The other free providers (Mistral,
 * Groq, OpenRouter, NVIDIA NIM) act as fallbacks. If a provider fails, the next
 * active provider takes that role. The result goes into the batch and the
 * generated captions become the captions of the rendered variants.
 */
export const aiDraft = onCall({ region: REGION, timeoutSeconds: 180 }, async (request) => {
  const uid = requireUid(request);
  await enforceRateLimit(uid, "aiDraft", 20, 3600);
  return draftWithAi(aiDraftInput.parse(request.data));
});

export async function draftWithAi(input: z.infer<typeof aiDraftInput>) {
  const requested = Array.from(new Set(input.providers));
  const available = requested.filter((provider) => Boolean(env(KEYS[provider])));
  if (available.length === 0) {
    const missing = requested.map((provider) => KEYS[provider]).join(", ");
    throw new HttpsError(
      "failed-precondition",
      `Nessuna chiave AI configurata. Mancano: ${missing}. Aggiungile su Render e riprova.`,
    );
  }

  const errors: string[] = [];
  const used = new Set<AiProvider>();
  const material = [
    input.sourceText?.trim() ? `Materiale fornito dall'utente:\n${input.sourceText.trim().slice(0, 6_000)}` : "",
    input.sourceUrl?.trim() ? `Link fornito dall'utente: ${input.sourceUrl.trim()}` : "",
    input.sourceKind && input.sourceKind !== "video" ? `Tipo di fonte: ${input.sourceKind}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const base = [
    `Sei un editor di contenuti Instagram e lavori in italiano.`,
    `Titolo del lotto: "${input.title}".`,
    `Livello di variazione: ${LEVEL_LABELS[input.level] ?? input.level}.`,
    `Numero di varianti: ${input.variantCount}.`,
    material,
  ]
    .filter(Boolean)
    .join(" ");

  const brief = await firstSuccess(
    prefer(available, ["groq", "grok", "mistral", "openrouter", "nvidia", "chatgpt", "claude", "gemini"]),
    () => `${base} Scrivi un brief operativo di massimo due frasi. Spiega il taglio creativo e il pubblico. Rispondi solo con il testo, senza titoli.`,
    errors,
    used,
  );
  const captions = await firstSuccess(
    prefer(available, ["claude", "chatgpt", "groq", "grok", "mistral", "openrouter", "nvidia", "gemini"]),
    () =>
      `${base} Scrivi ${input.variantCount} didascalie Instagram distinte, ognuna di massimo 180 caratteri. Metti una riga con soli tre trattini (---) tra una didascalia e l'altra. Non numerarle e non aggiungere altro testo.`,
    errors,
    used,
  );
  const hashtags = await firstSuccess(
    prefer(available, ["groq", "grok", "mistral", "openrouter", "nvidia", "gemini", "chatgpt", "claude"]),
    () => `${base} Scrivi 10 hashtag pertinenti in italiano, separati da uno spazio. Rispondi solo con gli hashtag.`,
    errors,
    used,
  );

  if (!captions) {
    throw new HttpsError(
      "failed-precondition",
      `Nessun provider AI ha generato le didascalie. ${Array.from(new Set(errors)).join(" | ")}`,
    );
  }

  const cleanBrief = (brief?.text ?? "").trim().slice(0, 3_000);
  const tags = (hashtags?.text ?? "")
    .split(/\s+/)
    .map((tag) => tag.trim())
    .filter((tag) => tag.startsWith("#"))
    .slice(0, 12)
    .join(" ");
  const baseCaptions = splitCaptions(captions?.text ?? "", input.variantCount, input.title);
  const finalCaptions = baseCaptions.map((caption) => {
    if (!tags) return caption;
    const combined = `${caption}\n\n${tags}`;
    return combined.length <= LIMITS.captionMaxChars ? combined : caption;
  });

  return {
    brief: cleanBrief,
    captions: finalCaptions,
    hashtags: tags,
    providers: Array.from(used),
    warnings: Array.from(new Set(errors)),
  };
}

function prefer(providers: AiProvider[], order: AiProvider[]): AiProvider[] {
  return [...providers].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

async function firstSuccess(
  providers: AiProvider[],
  prompt: () => string,
  errors: string[],
  used: Set<AiProvider>,
): Promise<{ text: string; provider: AiProvider } | null> {
  for (const provider of providers) {
    let lastError: (AiError & { cause?: { code?: string; message?: string } }) | null = null;
    // One retry after a short pause when the provider is overloaded (429/503).
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const text = await callProvider(provider, prompt());
        if (!text.trim()) {
          lastError = new AiError("empty_response", "ha restituito una risposta vuota.");
          break;
        }
        used.add(provider);
        return { text, provider };
      } catch (error) {
        lastError = error as AiError & { cause?: { code?: string; message?: string } };
        const retryable = lastError.status === 429 || lastError.status === 503;
        if (retryable && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 4_000));
          continue;
        }
        break;
      }
    }
    if (lastError) {
      const cause = lastError.cause?.code ?? lastError.cause?.message;
      errors.push(
        `${LABELS[provider]} [${lastError.code ?? "ai_error"}]: ${lastError.message}${cause ? ` (${cause})` : ""}`,
      );
    }
  }
  return null;
}

async function callProvider(provider: AiProvider, prompt: string): Promise<string> {
  const key = env(KEYS[provider]);
  if (!key) throw new AiError("missing_key", `Manca ${KEYS[provider]} su Render.`);

  if (provider === "chatgpt") {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: env("OPENAI_MODEL", "gpt-4o-mini"),
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
        max_tokens: 1_200,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const body = await response.text();
    const data = readJson<{
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    }>(body);
    if (!response.ok) {
      throw new AiError(
        `http_${response.status}`,
        `${response.status} ${response.statusText}: ${data?.error?.message ?? body.slice(0, 600)}`,
        response.status,
      );
    }
    if (!data) throw new AiError("invalid_response", `OpenAI non ha restituito JSON: ${body.slice(0, 300)}`, response.status);
    return data.choices?.[0]?.message?.content ?? "";
  }

  if (provider === "claude") {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: env("ANTHROPIC_MODEL", "claude-sonnet-4-5"),
        max_tokens: 1_200,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const body = await response.text();
    const data = readJson<{
      content?: Array<{ type?: string; text?: string }>;
      error?: { message?: string };
    }>(body);
    if (!response.ok) {
      throw new AiError(
        `http_${response.status}`,
        `${response.status} ${response.statusText}: ${data?.error?.message ?? body.slice(0, 600)}`,
        response.status,
      );
    }
    if (!data) throw new AiError("invalid_response", `Anthropic non ha restituito JSON: ${body.slice(0, 300)}`, response.status);
    return data.content?.find((block) => block.type === "text")?.text ?? "";
  }

  if (provider === "gemini") {
    const model = env("GEMINI_MODEL", "gemini-3.5-flash-lite");
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1_200 },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );
    const body = await response.text();
    const data = readJson<{
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    }>(body);
    if (!response.ok) {
      throw new AiError(
        `http_${response.status}`,
        `${response.status} ${response.statusText}: ${data?.error?.message ?? body.slice(0, 600)}`,
        response.status,
      );
    }
    if (!data) throw new AiError("invalid_response", `Gemini non ha restituito JSON: ${body.slice(0, 300)}`, response.status);
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  }

  // Mistral, Groq, OpenRouter and NVIDIA NIM speak the OpenAI chat format.
  const spec = OPENAI_COMPATIBLE[provider];
  const model = env(spec.modelKey, spec.defaultModel);
  const response = await fetch(spec.url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      ...spec.extraHeaders,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 1_200,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await response.text();
  const data = readJson<{
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  }>(body);
  if (!response.ok) {
    throw new AiError(
      `http_${response.status}`,
      `${response.status} ${response.statusText}: ${data?.error?.message ?? body.slice(0, 600)}`,
      response.status,
    );
  }
  if (!data) {
    throw new AiError("invalid_response", `${LABELS[provider]} non ha restituito JSON: ${body.slice(0, 300)}`, response.status);
  }
  return data.choices?.[0]?.message?.content ?? "";
}

function readJson<T>(body: string): T | null {
  try {
    return JSON.parse(body) as T;
  } catch {
    return null;
  }
}

function splitCaptions(text: string, count: number, title: string): string[] {
  let parts = text
    .split(/\n\s*-{3,}\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length <= 1) {
    const numbered = text
      .split(/\n(?=\d+[.)]\s)/)
      .map((part) => part.replace(/^\d+[.)]\s*/, "").trim())
      .filter(Boolean);
    if (numbered.length > 1) parts = numbered;
  }

  if (parts.length === 0) {
    parts = Array.from({ length: count }, (_, index) => `${title} · variante ${index + 1}`);
  }

  const unique = Array.from(new Set(parts));
  return Array.from({ length: count }, (_, index) => unique[index % unique.length].slice(0, LIMITS.captionMaxChars));
}
