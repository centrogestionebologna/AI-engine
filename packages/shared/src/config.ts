/**
 * Product name and brand strings are placeholders on purpose.
 * Change them here (or set VITE_APP_NAME) — nothing else hardcodes the name.
 */
export const APP_NAME_PLACEHOLDER = "AI-engine";

export function resolveAppName(value?: string | null): string {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : APP_NAME_PLACEHOLDER;
}

export const APP_TAGLINE = "Un video girato. 10 Reel da testare.";
export const APP_SUBLINE =
  "Carica un video già girato. Genera fino a 10 varianti. Pubblicale su Instagram come Reel di prova, uno all'ora, dopo una sola conferma.";

export const SUPPORT_EMAIL = "[EMAIL_SUPPORTO]";
export const LEGAL_ENTITY = "[RAGIONE_SOCIALE]";
export const LEGAL_ADDRESS = "[INDIRIZZO]";
export const VAT_NUMBER = "[P.IVA]";
export const PRIVACY_CONTACT = "[EMAIL_PRIVACY]";
export const LEGAL_VERSION = "2026-12-09";

export const LIMITS = {
  /** 50 MB: the free Supabase Storage plan rejects larger files. */
  maxVideoBytes: 50 * 1024 * 1024,
  minVideoBytes: 1024,
  maxDurationSeconds: 90,
  minDurationSeconds: 3,
  maxVariantsPerBatch: 10,
  captionMaxChars: 2200,
  titleMaxChars: 80,
  /** Days before unselected variants and originals are deleted. */
  retentionDays: 14,
  uploadUrlTtlSeconds: 900,
  signedPreviewTtlSeconds: 60 * 60,
  /** Short lifetime for the URL handed to Meta at publish time. */
  publishUrlTtlSeconds: 60 * 30,
} as const;

export const ALLOWED_VIDEO_MIME = ["video/mp4", "video/quicktime"] as const;
export const ALLOWED_VIDEO_EXT = [".mp4", ".mov"] as const;

export const ALLOWED_IMAGE_EXT = [".jpg", ".jpeg", ".png", ".webp"] as const;
export const ALLOWED_IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_SOURCE_URL_CHARS = 2_000;
export const MAX_SOURCE_TEXT_CHARS = 8_000;

export const SCHEDULING = {
  /** At most one publish per hour, per account. */
  minGapMinutes: 60,
  /** At most ten publishes in any rolling 24 h window. */
  maxPer24h: 10,
  totalViolationWindowHours: 24,
  /** First slot must be at least this far in the future. */
  minLeadMinutes: 10,
  /** UI rounds proposed slots to this step (minutes). */
  slotStepMinutes: 5,
} as const;

export const METRIC_CHECKPOINTS_HOURS = [1, 6, 24, 72] as const;

export const PRODUCT_RULES = [
  "Si caricano solo file propri: nessun download automatico di contenuti da altre piattaforme. Un link incollato entra solo come materiale testuale per l'AI, senza scaricare i media.",
  "Nessuna pubblicazione senza una conferma esplicita dell'utente.",
  "Un Reel di prova non diventa mai automaticamente un Reel per i follower.",
  "Le varianti si possono scaricare in qualsiasi momento.",
  "Nessuna garanzia di copertura o di accettazione da parte di Instagram.",
  "L'uso è gratuito: nessun pagamento e nessuna carta richiesti.",
] as const;
