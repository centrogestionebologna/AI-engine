import type { MetricSnapshot, RankingRow, ScheduledPost } from "./types.js";

export interface ScoreWeights {
  views: number;
  engagement: number;
}

export const DEFAULT_SCORE_WEIGHTS: ScoreWeights = { views: 1, engagement: 150 };

export function engagementRate(snapshot: MetricSnapshot | null): number {
  if (!snapshot || snapshot.views <= 0) return 0;
  const interactions = snapshot.likes + snapshot.comments + snapshot.saves + snapshot.shares;
  return interactions / snapshot.views;
}

/**
 * Configurable score. Default: views first, engagement rate second.
 * A small engagement term lifts posts with fewer views but a better reaction.
 */
export function scoreSnapshot(snapshot: MetricSnapshot | null, weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS): number {
  if (!snapshot) return 0;
  return snapshot.views * weights.views + engagementRate(snapshot) * weights.engagement;
}

export function latestSnapshot(snapshots: MetricSnapshot[]): MetricSnapshot | null {
  if (snapshots.length === 0) return null;
  return snapshots.reduce((best, current) =>
    new Date(current.ts).getTime() >= new Date(best.ts).getTime() ? current : best,
  );
}

export function buildRanking(
  posts: ScheduledPost[],
  snapshotsByPost: Record<string, MetricSnapshot[]>,
  weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS,
): RankingRow[] {
  return posts
    .filter((post) => post.status === "published" || post.status === "scheduled" || post.status === "publishing")
    .map((post) => {
      const latest = latestSnapshot(snapshotsByPost[post.id] ?? []);
      return {
        variantId: post.variantId,
        index: post.variantIndex,
        postId: post.id,
        caption: post.caption,
        publishedAt: post.publishedAt,
        status: post.status,
        latest,
        score: scoreSnapshot(latest, weights),
      } satisfies RankingRow;
    })
    .sort((a, b) => b.score - a.score);
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("it-IT", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function formatPercent(value: number): string {
  return new Intl.NumberFormat("it-IT", {
    style: "percent",
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  }).format(value);
}
