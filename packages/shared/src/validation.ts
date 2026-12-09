import { z } from "zod";
import { ALLOWED_VIDEO_EXT, ALLOWED_VIDEO_MIME, LIMITS } from "./config.js";
import { LevelSchema } from "./types.js";

export const emailSchema = z
  .string()
  .trim()
  .min(3, "Inserisci la tua email.")
  .email("Questa non sembra un'email valida.");

export const passwordSchema = z
  .string()
  .min(8, "La password deve avere almeno 8 caratteri.")
  .max(200, "La password è troppo lunga.")
  .regex(/[a-zA-Z]/, "La password deve contenere almeno una lettera.")
  .regex(/[0-9]/, "La password deve contenere almeno un numero.");

export const signUpSchema = z
  .object({
    displayName: z.string().trim().min(2, "Inserisci il tuo nome.").max(60, "Nome troppo lungo."),
    email: emailSchema,
    password: passwordSchema,
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: "Devi accettare termini e privacy policy." }),
    }),
  });

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Inserisci la password."),
});

export const batchInputSchema = z.object({
  title: z.string().trim().min(2, "Dai un nome al lotto.").max(LIMITS.titleMaxChars),
  level: LevelSchema,
  variantCount: z
    .number()
    .int()
    .min(3, "Scegli almeno 3 varianti.")
    .max(LIMITS.maxVariantsPerBatch, `Massimo ${LIMITS.maxVariantsPerBatch} varianti per lotto.`),
  sourceVideo: z.object({
    fileName: z.string().min(1),
    duration: z
      .number()
      .min(LIMITS.minDurationSeconds, `Il video deve durare almeno ${LIMITS.minDurationSeconds} secondi.`)
      .max(LIMITS.maxDurationSeconds, `Il video deve durare al massimo ${LIMITS.maxDurationSeconds} secondi.`),
    width: z.number().int().min(240),
    height: z.number().int().min(240),
    size: z
      .number()
      .int()
      .max(LIMITS.maxVideoBytes, `Il file supera i ${Math.round(LIMITS.maxVideoBytes / (1024 * 1024))} MB.`)
      .min(LIMITS.minVideoBytes, "Il file è troppo piccolo."),
    mime: z.enum(ALLOWED_VIDEO_MIME),
    r2Key: z.string().min(1),
  }),
});

export const captionSchema = z
  .string()
  .trim()
  .min(1, "La didascalia non può essere vuota.")
  .max(LIMITS.captionMaxChars, `La didascalia supera ${LIMITS.captionMaxChars} caratteri.`);

export const confirmScheduleSchema = z
  .object({
    batchId: z.string().min(1),
    posts: z
      .array(
        z.object({
          variantId: z.string().min(1),
          caption: captionSchema,
          scheduledAt: z.string().datetime({ offset: true }),
        }),
      )
      .min(1, "Seleziona almeno una variante.")
      .max(LIMITS.maxVariantsPerBatch),
    igAccountConfirmed: z.literal(true, {
      errorMap: () => ({ message: "Collega l'account Instagram prima di confermare." }),
    }),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    for (const post of value.posts) {
      if (seen.has(post.variantId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Una variante compare due volte.",
          path: ["posts"],
        });
        break;
      }
      seen.add(post.variantId);
    }
  });

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type BatchInput = z.infer<typeof batchInputSchema>;
export type ConfirmScheduleInput = z.infer<typeof confirmScheduleSchema>;

export interface VideoFileLike {
  name: string;
  size: number;
  type: string;
}

/** Cheap checks before upload. The server repeats them and inspects magic bytes. */
export function validateVideoFile(file: VideoFileLike): string[] {
  const errors: string[] = [];
  const lower = file.name.toLowerCase();
  const extOk = ALLOWED_VIDEO_EXT.some((ext) => lower.endsWith(ext));
  const mimeOk = (ALLOWED_VIDEO_MIME as readonly string[]).includes(file.type);

  if (!extOk || !mimeOk) errors.push("Formato non supportato: carica un file MP4 o MOV.");
  if (file.size > LIMITS.maxVideoBytes) {
    errors.push(`Il file supera i ${Math.round(LIMITS.maxVideoBytes / (1024 * 1024))} MB.`);
  }
  if (file.size < LIMITS.minVideoBytes) errors.push("Il file sembra vuoto o danneggiato.");
  return errors;
}

export function validateVideoMeta(meta: { duration: number; width: number; height: number }): string[] {
  const errors: string[] = [];
  if (!Number.isFinite(meta.duration) || meta.duration <= 0) {
    errors.push("Non riesco a leggere la durata del video.");
  } else if (meta.duration > LIMITS.maxDurationSeconds + 0.5) {
    errors.push(`Il video dura ${meta.duration.toFixed(1)} s: il massimo è ${LIMITS.maxDurationSeconds} s.`);
  } else if (meta.duration < LIMITS.minDurationSeconds) {
    errors.push(`Il video è più corto di ${LIMITS.minDurationSeconds} secondi.`);
  }
  if (meta.width < 240 || meta.height < 240) errors.push("La risoluzione è troppo bassa.");
  if (meta.height >= meta.width) {
    // vertical or square: fine
  }
  return errors;
}

export function magicBytesAreVideo(head: Uint8Array): boolean {
  if (head.length < 12) return false;
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...Array.from(head.slice(start, end)));
  return ascii(4, 8) === "ftyp" || ascii(0, 3) === "MOT";
}
