import { z } from "zod";

/** The variant engine version written on every new batch. Old batches keep version 1. */
export const ENGINE_VERSION = 2;
export const ADMIN_CLAIM = "admin";

export const FactorIdSchema = z.enum([
  "opening",
  "hookText",
  "pacing",
  "framing",
  "subtitles",
  "color",
  "audio",
  "cover",
  "caption",
  "hashtags",
  "duration",
]);
export type FactorId = z.infer<typeof FactorIdSchema>;

export interface FactorDefinition {
  id: FactorId;
  label: string;
  description: string;
  levels: Array<{ id: string; label: string }>;
  /** Factors 1-5 and 11 shape the edit itself: they count for the minimum distance. */
  editorial: boolean;
  /** v1 levels are still valid and can be reused by the planner. */
  requiresTranscription?: boolean;
  requiresKeyMoments?: boolean;
}

export const FACTORS: Record<FactorId, FactorDefinition> = {
  opening: {
    id: "opening",
    label: "Apertura",
    description: "Come entra il video nei primi secondi.",
    editorial: true,
    requiresKeyMoments: true,
    levels: [
      { id: "original", label: "Originale" },
      { id: "cold_open", label: "Cold open del momento chiave" },
      { id: "punch_in", label: "Punch-in nel primo secondo" },
      { id: "trim_first_pause", label: "Taglio della prima pausa" },
    ],
  },
  hookText: {
    id: "hookText",
    label: "Testo gancio",
    description: "Testo a schermo nei primi secondi, dentro le safe zone.",
    editorial: true,
    levels: [
      { id: "none", label: "Nessuno" },
      { id: "question", label: "Domanda" },
      { id: "statement", label: "Affermazione" },
      { id: "number_list", label: "Numero o lista" },
    ],
  },
  pacing: {
    id: "pacing",
    label: "Ritmo",
    description: "Pause e velocità, senza mai tagliare a metà parola.",
    editorial: true,
    requiresTranscription: true,
    levels: [
      { id: "original", label: "Originale" },
      { id: "cut_pauses", label: "Rimozione pause oltre 0,4 s" },
      { id: "micro_speed", label: "Micro-accelerazione 1.04–1.08" },
    ],
  },
  framing: {
    id: "framing",
    label: "Inquadratura",
    description: "Crop e movimenti, senza tagliare i volti.",
    editorial: true,
    levels: [
      { id: "original", label: "Originale" },
      { id: "crop_subject", label: "Crop 9:16 sul soggetto" },
      { id: "slow_push_in", label: "Push-in lento 1.00→1.06" },
      { id: "punch_moments", label: "Punch-in sui momenti chiave" },
    ],
  },
  subtitles: {
    id: "subtitles",
    label: "Sottotitoli",
    description: "Testo parlato a schermo, solo con trascrizione affidabile.",
    editorial: true,
    requiresTranscription: true,
    levels: [
      { id: "none", label: "Nessuno" },
      { id: "minimal", label: "Minimali" },
      { id: "word_by_word", label: "Parola per parola evidenziata" },
    ],
  },
  color: {
    id: "color",
    label: "Colore",
    description: "Curve parametriche con intensità limitata.",
    editorial: false,
    levels: [
      { id: "natural", label: "Naturale" },
      { id: "warm", label: "Caldo" },
      { id: "high_contrast", label: "Contrasto marcato" },
      { id: "cool_clean", label: "Freddo e pulito" },
    ],
  },
  audio: {
    id: "audio",
    label: "Audio",
    description: "Loudness, denoise leggero e musica con licenza.",
    editorial: false,
    levels: [
      { id: "original", label: "Originale" },
      { id: "loudness_clean", label: "−14 LUFS con denoise" },
      { id: "music_bed", label: "Musica di sottofondo −22 dB" },
    ],
  },
  cover: {
    id: "cover",
    label: "Copertina",
    description: "Frame di copertina del Reel.",
    editorial: false,
    levels: [
      { id: "best_frame", label: "Miglior frame automatico" },
      { id: "text_frame", label: "Frame con testo" },
      { id: "face_frame", label: "Frame con volto" },
    ],
  },
  caption: {
    id: "caption",
    label: "Didascalia",
    description: "Testo del post, nello stile della persona.",
    editorial: false,
    levels: [
      { id: "short", label: "Breve" },
      { id: "medium_cta", label: "Media con invito" },
      { id: "storytelling", label: "Storytelling" },
    ],
  },
  hashtags: {
    id: "hashtags",
    label: "Hashtag e parole chiave",
    description: "Set minimo, di nicchia o di tendenza.",
    editorial: false,
    levels: [
      { id: "minimal", label: "Minimo" },
      { id: "niche", label: "Di nicchia" },
      { id: "trend", label: "Di tendenza" },
    ],
  },
  duration: {
    id: "duration",
    label: "Durata",
    description: "Taglio della coda debole, solo se esiste.",
    editorial: true,
    levels: [
      { id: "full", label: "Piena" },
      { id: "trim_weak_tail", label: "Coda debole rimossa (−10–20%)" },
    ],
  },
};

export const FACTOR_IDS = Object.keys(FACTORS) as FactorId[];

export const PlanGenomeSchema = z.object({
  index: z.number().int().min(0),
  kind: z.enum(["control", "exploit", "explore", "trend", "wildcard"]),
  factors: z.record(FactorIdSchema, z.string()),
  rationale: z.string().min(1),
});
export type PlanGenome = z.infer<typeof PlanGenomeSchema>;

export const ExperimentPlanSchema = z.object({
  engineVersion: z.number().int(),
  seed: z.string().min(1),
  controlId: z.string().min(1),
  allocation: z.record(z.enum(["control", "exploit", "explore", "trend", "wildcard"]), z.number().int()),
  genomes: z.array(PlanGenomeSchema),
  inspirations: z.array(z.string()).default([]),
  generatedAt: z.string(),
});
export type ExperimentPlan = z.infer<typeof ExperimentPlanSchema>;

/* ------------------------------------------------------------------ */
/* Engine settings (document engineSettings/main, writes: admin only)  */
/* ------------------------------------------------------------------ */

export const EngineSettingsSchema = z.object({
  rewardWeights: z.object({
    views: z.number().min(0).max(10),
    engagement: z.number().min(0).max(10),
    retention: z.number().min(0).max(10),
  }),
  halflifeDays: z.object({
    own: z.number().int().min(7).max(365),
    competitors: z.number().int().min(1).max(180),
  }),
  explorationShare: z.number().min(0.2).max(1),
  minObservations: z.number().int().min(2).max(100),
  credibleInterval: z.number().min(0.5).max(0.99),
  maxHashtags: z.number().int().min(1).max(30),
  maxLockedFactors: z.number().int().min(0).max(FACTOR_IDS.length),
  competitorPrioritiesHours: z.object({
    high: z.number().int().min(1).max(168),
    normal: z.number().int().min(1).max(720),
    low: z.number().int().min(1).max(2160),
  }),
  qualityGate: z.object({
    minSharpness: z.number().min(0).max(500),
    maxDarkFrameRatio: z.number().min(0).max(1),
    loudnessRange: z.object({ min: z.number().min(-40).max(0), max: z.number().min(-40).max(0) }),
  }),
  featureFlags: z.object({
    competitorSync: z.boolean(),
    hashtagScan: z.boolean(),
    llm: z.boolean(),
    multimodalAnalysis: z.boolean(),
  }),
  budgets: z.object({
    llmMonthlyUserUsd: z.number().min(0).max(1000),
    llmMonthlyGlobalUsd: z.number().min(0).max(100000),
  }),
  retentionDays: z.object({
    competitorPosts: z.number().int().min(1).max(365),
    trendNotes: z.number().int().min(1).max(365),
  }),
  updatedAt: z.string().optional(),
  updatedBy: z.string().optional(),
});
export type EngineSettings = z.infer<typeof EngineSettingsSchema>;

export const DEFAULT_ENGINE_SETTINGS: EngineSettings = {
  rewardWeights: { views: 0.7, engagement: 0.3, retention: 0.2 },
  halflifeDays: { own: 45, competitors: 14 },
  explorationShare: 0.3,
  minObservations: 6,
  credibleInterval: 0.8,
  maxHashtags: 5,
  maxLockedFactors: 11,
  competitorPrioritiesHours: { high: 6, normal: 24, low: 168 },
  qualityGate: {
    minSharpness: 40,
    maxDarkFrameRatio: 0.2,
    loudnessRange: { min: -17, max: -11 },
  },
  featureFlags: {
    competitorSync: false,
    hashtagScan: false,
    llm: false,
    multimodalAnalysis: false,
  },
  budgets: { llmMonthlyUserUsd: 2, llmMonthlyGlobalUsd: 300 },
  retentionDays: { competitorPosts: 90, trendNotes: 42 },
};

/* ------------------------------------------------------------------ */
/* Playbook: rules with sources, evidence level, review date           */
/* ------------------------------------------------------------------ */

export const PlaybookEvidenceSchema = z.enum(["A", "B", "C"]);
export const PlaybookScopeSchema = z.enum([
  "reels",
  "carousel",
  "profilo",
  "ricerca",
  "tempi",
  "collab",
  "AI",
  "idee",
  "tutti",
]);
export const PlaybookStatusSchema = z.enum(["attiva", "in_revisione", "obsoleta"]);
export type PlaybookStatus = z.infer<typeof PlaybookStatusSchema>;

export const PlaybookSourceSchema = z.object({
  title: z.string().min(2).max(160),
  url: z.string().url(),
  date: z.string().max(20).optional(),
});

export const PlaybookRuleSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2).max(140),
  statement: z.string().min(10).max(700),
  scope: PlaybookScopeSchema,
  evidence: PlaybookEvidenceSchema,
  sources: z.array(PlaybookSourceSchema).min(1).max(4),
  lastReviewed: z.string(),
  reviewDue: z.string(),
  status: PlaybookStatusSchema.default("attiva"),
  weight: z.number().min(0).max(1).default(0.5),
});
export type PlaybookRule = z.infer<typeof PlaybookRuleSchema>;

/* ------------------------------------------------------------------ */
/* Page profile and voice profile (M3-A)                               */
/* ------------------------------------------------------------------ */

export const GoalSchema = z.enum(["reach", "followers", "leads"]);
export const PresenceSchema = z.enum(["on_camera", "voice_only", "no_voice"]);

export const PageProfileInputSchema = z.object({
  primaryGoal: GoalSchema,
  secondaryGoal: GoalSchema.nullable().optional(),
  niche: z.string().trim().min(2, "Indica la nicchia.").max(80),
  audience: z.string().trim().min(10, "Descrivi il pubblico in una frase.").max(500),
  pillars: z
    .array(z.string().trim().min(2).max(80))
    .min(1, "Serve almeno un pilastro di contenuto.")
    .max(5, "Massimo 5 pilastri."),
  language: z.enum(["it", "en"]),
  presence: PresenceSchema,
  capacity: z.object({
    hoursPerWeek: z.number().min(1).max(40),
    videosPerWeek: z.number().int().min(0).max(21),
    shootDays: z.array(z.string().max(20)).max(7),
  }),
  constraints: z.object({
    bannedTopics: z.array(z.string().trim().max(80)).max(20),
    bannedClaims: z.array(z.string().trim().max(80)).max(20),
    bannedWords: z.array(z.string().trim().max(40)).max(30),
  }),
  voiceSamples: z.array(z.string().max(2000)).max(10),
  brandKit: z.object({
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colore non valido."),
    secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colore non valido."),
    textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colore non valido."),
    fontFamily: z.string().max(80),
    logoUrl: z.string().url().nullable().optional(),
  }),
});
export type PageProfileInput = z.infer<typeof PageProfileInputSchema>;

export const VoiceProfileSchema = z.object({
  wordsCount: z.number().int().min(0),
  avgSentenceLength: z.number().min(0),
  emojiRate: z.number().min(0),
  questionRate: z.number().min(0),
  topWords: z.array(z.object({ word: z.string(), count: z.number().int() })).max(12),
  summary: z.string().max(500),
});
export type VoiceProfile = z.infer<typeof VoiceProfileSchema>;

const STOP_WORDS = new Set(
  "il lo la i gli le un uno una di a da in con su per tra fra e è che non mi ti si ci ne del della dei delle al alla alle ai come più molto anche ma se quando cosa sono essere ho hai ha abbiamo avete hanno questo questa quello quella io tu lui lei noi voi loro perché così già ancora dopo prima senza fare fatto mio mia tuo tua suo sua".split(
    " ",
  ),
);

/** Deterministic style card from the samples. No external model, no data sent out. */
export function computeVoiceProfile(samples: string[]): VoiceProfile {
  const text = samples.map((sample) => sample.trim()).filter(Boolean).join("\n");
  const words = text.split(/\s+/).filter(Boolean);
  const sentences = text.split(/[.!?…]+/).map((part) => part.trim()).filter(Boolean);
  const emojis = text.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) ?? [];
  const questions = text.match(/\?/g) ?? [];
  const counts = new Map<string, number>();

  for (const raw of words) {
    const word = raw.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    if (word.length < 4 || STOP_WORDS.has(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  const topWords = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  const avgSentenceLength = sentences.length ? Math.round((words.length / sentences.length) * 10) / 10 : 0;
  const emojiRate = words.length ? Math.round((emojis.length / words.length) * 1000) / 10 : 0;
  const questionRate = sentences.length ? Math.round((questions.length / sentences.length) * 100) : 0;

  const summary = words.length
    ? `Frasi da circa ${avgSentenceLength} parole, ${questionRate}% di domande, ${emojiRate}% di emoji. Parole ricorrenti: ${
        topWords.slice(0, 4).map((item) => item.word).join(", ") || "poche"
      }.`
    : "Campione troppo corto: aggiungi 5–10 post per una scheda di stile utile.";

  return { wordsCount: words.length, avgSentenceLength, emojiRate, questionRate, topWords, summary };
}
