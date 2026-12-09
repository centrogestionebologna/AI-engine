/**
 * Product name and brand strings are placeholders on purpose.
 * Change them here (or set VITE_APP_NAME) — nothing else hardcodes the name.
 */
export const APP_NAME_PLACEHOLDER = "[NOME_APP]";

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
  /** 200 MB */
  maxVideoBytes: 200 * 1024 * 1024,
  minVideoBytes: 1024,
  maxDurationSeconds: 90,
  minDurationSeconds: 3,
  maxVariantsPerBatch: 10,
  /** Monthly quota default for the entry plan. */
  defaultMonthlyVariants: 150,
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

/** Compressed timing used by the local demo engine only. Never used in production. */
export const DEMO = {
  variantRenderStepMs: 900,
  publishStepMs: 12_000,
  metricStepMs: 9_000,
} as const;

export const METRIC_CHECKPOINTS_HOURS = [1, 6, 24, 72] as const;

export type PlanId = "creator" | "pro" | "studio";

export interface Plan {
  id: PlanId;
  name: string;
  priceEur: number;
  variantsLimit: number;
  blurb: string;
  features: string[];
  highlight?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: "creator",
    name: "Creator",
    priceEur: 19,
    variantsLimit: 150,
    blurb: "Per chi pubblica qualche volta a settimana.",
    features: [
      "150 varianti al mese",
      "Fino a 10 varianti per lotto",
      "Reel di prova con slot automatici",
      "Classifica per performance",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    priceEur: 39,
    variantsLimit: 450,
    blurb: "Per chi testa ogni settimana, con più lotti in parallelo.",
    features: [
      "450 varianti al mese",
      "Fino a 10 varianti per lotto",
      "Metriche a 1 h, 6 h, 24 h e 72 h",
      "Download di tutte le varianti",
      "Supporto via email entro 1 giorno lavorativo",
    ],
    highlight: true,
  },
  {
    id: "studio",
    name: "Studio",
    priceEur: 79,
    variantsLimit: 1200,
    blurb: "Per team e agenzie che gestiscono più account.",
    features: [
      "1.200 varianti al mese",
      "Fino a 10 varianti per lotto",
      "Esportazione dati e report del lotto",
      "Supporto prioritario via email",
    ],
  },
];

export function planById(id: string): Plan | undefined {
  return PLANS.find((plan) => plan.id === id);
}

export const PRODUCT_RULES = [
  "Si caricano solo file propri: nessun download da altre piattaforme, nessun incolla-link.",
  "Nessuna pubblicazione senza una conferma esplicita dell'utente.",
  "Un Reel di prova non diventa mai automaticamente un Reel per i follower.",
  "Le varianti si possono scaricare in qualsiasi momento.",
  "Nessuna garanzia di copertura o di accettazione da parte di Instagram.",
  "Nessun piano gratuito e nessuna prova gratuita: serve un abbonamento attivo.",
] as const;
