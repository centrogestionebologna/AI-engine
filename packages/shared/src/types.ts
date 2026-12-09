import { z } from "zod";
import { LIMITS } from "./config.js";

export const LevelSchema = z.enum(["light", "medium", "strong"]);
export type Level = z.infer<typeof LevelSchema>;

export const BatchStatusSchema = z.enum([
  "uploading",
  "queued",
  "generating",
  "ready",
  "scheduled",
  "publishing",
  "done",
  "failed",
]);
export type BatchStatus = z.infer<typeof BatchStatusSchema>;

export const VariantStatusSchema = z.enum(["pending", "rendering", "ready", "failed"]);
export type VariantStatus = z.infer<typeof VariantStatusSchema>;

export const PostStatusSchema = z.enum([
  "scheduled",
  "publishing",
  "published",
  "failed",
  "cancelled",
]);
export type PostStatus = z.infer<typeof PostStatusSchema>;

export const SubscriptionStatusSchema = z.enum([
  "none",
  "trialing",
  "active",
  "past_due",
  "canceled",
  "incomplete",
]);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatusSchema>;

export const ColorParamsSchema = z.object({
  brightness: z.number().min(-1).max(1),
  contrast: z.number().min(-1).max(1),
  saturation: z.number().min(-1).max(1),
  temperature: z.number().min(-1).max(1),
});

export const EncodingParamsSchema = z.object({
  crf: z.number().int().min(16).max(28),
  preset: z.enum(["veryfast", "fast", "medium", "slow"]),
  profile: z.enum(["high", "main"]),
  faststart: z.boolean(),
});

export const VariantParamsSchema = z.object({
  seed: z.string().min(1),
  zoom: z.number().min(1).max(1.25),
  rotationDeg: z.number().min(-2).max(2),
  speed: z.number().min(0.9).max(1.1),
  trimStartSeconds: z.number().min(0).max(3),
  color: ColorParamsSchema,
  encoding: EncodingParamsSchema,
  overlayText: z.string().max(60).optional(),
});
export type VariantParams = z.infer<typeof VariantParamsSchema>;

export const VariantSchema = z.object({
  id: z.string(),
  batchId: z.string(),
  ownerUid: z.string(),
  index: z.number().int().min(0),
  params: VariantParamsSchema,
  r2Key: z.string().nullable(),
  thumbKey: z.string().nullable(),
  status: VariantStatusSchema,
  caption: z.string().max(LIMITS.captionMaxChars),
  selected: z.boolean(),
  durationSeconds: z.number().nullable(),
  sizeBytes: z.number().nullable(),
  error: z.string().nullable(),
  createdAt: z.string(),
});
export type Variant = z.infer<typeof VariantSchema>;

export const SourceVideoSchema = z.object({
  r2Key: z.string(),
  fileName: z.string(),
  duration: z.number(),
  width: z.number(),
  height: z.number(),
  size: z.number(),
  mime: z.string(),
});
export type SourceVideo = z.infer<typeof SourceVideoSchema>;

export const BatchSchema = z.object({
  id: z.string(),
  ownerUid: z.string(),
  title: z.string(),
  status: BatchStatusSchema,
  level: LevelSchema,
  variantCount: z.number().int().min(1).max(LIMITS.maxVariantsPerBatch),
  sourceVideo: SourceVideoSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  error: z.string().nullable(),
  confirmedAt: z.string().nullable().optional(),
});
export type Batch = z.infer<typeof BatchSchema>;

export const ScheduledPostSchema = z.object({
  id: z.string(),
  ownerUid: z.string(),
  batchId: z.string(),
  variantId: z.string(),
  variantIndex: z.number().int(),
  caption: z.string().max(LIMITS.captionMaxChars),
  scheduledAt: z.string(),
  status: PostStatusSchema,
  igCreationId: z.string().nullable(),
  igMediaId: z.string().nullable(),
  attempts: z.number().int().min(0),
  lastError: z.string().nullable(),
  confirmedAt: z.string().nullable(),
  publishedAt: z.string().nullable(),
  /** Demo engine only: accelerated due time. */
  demoPublishAt: z.string().optional(),
});
export type ScheduledPost = z.infer<typeof ScheduledPostSchema>;

export const MetricSnapshotSchema = z.object({
  ts: z.string(),
  checkpointHours: z.number(),
  views: z.number().min(0),
  reach: z.number().min(0),
  likes: z.number().min(0),
  comments: z.number().min(0),
  saves: z.number().min(0),
  shares: z.number().min(0),
  fetchedAt: z.string(),
});
export type MetricSnapshot = z.infer<typeof MetricSnapshotSchema>;

export const UsageSchema = z.object({
  periodStart: z.string(),
  variantsGenerated: z.number().int().min(0),
  variantsLimit: z.number().int().min(1),
});

export const SubscriptionSchema = z.object({
  status: SubscriptionStatusSchema,
  plan: z.enum(["creator", "pro", "studio", "none"]),
  currentPeriodEnd: z.string().nullable(),
});

export const UserProfileSchema = z.object({
  uid: z.string(),
  email: z.string().email(),
  displayName: z.string(),
  createdAt: z.string(),
  stripeCustomerId: z.string().nullable(),
  subscription: SubscriptionSchema,
  usage: UsageSchema,
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const IgAccountViewSchema = z.object({
  igUserId: z.string(),
  username: z.string(),
  avatarUrl: z.string().nullable(),
  expiresAt: z.string(),
  scopes: z.array(z.string()),
  connectedAt: z.string(),
  status: z.enum(["connected", "expired", "revoked"]),
});
export type IgAccountView = z.infer<typeof IgAccountViewSchema>;

export const AuditLogSchema = z.object({
  id: z.string(),
  ownerUid: z.string(),
  action: z.enum([
    "schedule_confirmed",
    "batch_created",
    "generation_started",
    "instagram_connected",
    "instagram_disconnected",
    "account_deleted",
    "subscription_changed",
  ]),
  createdAt: z.string(),
  detail: z.string().max(500),
});
export type AuditLog = z.infer<typeof AuditLogSchema>;

export interface RankingRow {
  variantId: string;
  index: number;
  postId: string;
  caption: string;
  publishedAt: string | null;
  status: PostStatus;
  latest: MetricSnapshot | null;
  score: number;
}

export function hasActiveSubscription(profile: Pick<UserProfile, "subscription"> | null | undefined): boolean {
  if (!profile) return false;
  const status = profile.subscription.status;
  return status === "active" || status === "trialing";
}
