import { describe, expect, it } from "vitest";
import { buildSlots, validateSlots } from "./scheduling.js";
import { generateVariantParams, hashSeed } from "./variants.js";
import { scoreSnapshot, buildRanking } from "./scoring.js";
import { validateVideoMeta, validateVideoFile, magicBytesAreVideo } from "./validation.js";
import type { MetricSnapshot, ScheduledPost } from "./types.js";

const NOW = new Date("2026-12-09T10:00:00.000Z");

describe("buildSlots", () => {
  it("proposes one slot per hour and respects the lead time", () => {
    const slots = buildSlots({ start: new Date("2026-12-09T10:02:00.000Z"), count: 5, now: NOW });
    expect(slots).toHaveLength(5);
    expect(slots[0].getTime()).toBeGreaterThanOrEqual(NOW.getTime() + 10 * 60_000);
    for (let i = 1; i < slots.length; i += 1) {
      expect(slots[i].getTime() - slots[i - 1].getTime()).toBe(60 * 60_000);
    }
  });

  it("never returns more than ten slots", () => {
    expect(buildSlots({ start: NOW, count: 25, now: NOW })).toHaveLength(10);
  });
});

describe("validateSlots", () => {
  const at = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000 + 15 * 60_000).toISOString();

  it("accepts hourly slots inside the daily cap", () => {
    const slots = Array.from({ length: 10 }, (_, i) => at(i));
    expect(validateSlots(slots, NOW)).toEqual({ ok: true, errors: [] });
  });

  it("rejects two slots in the same hour", () => {
    const result = validateSlots([at(1), at(1.4)], NOW);
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toContain("60 minuti");
  });

  it("rejects a slot in the past", () => {
    const result = validateSlots([new Date(NOW.getTime() - 3_600_000).toISOString()], NOW);
    expect(result.ok).toBe(false);
  });

  it("rejects more than ten slots", () => {
    const slots = Array.from({ length: 11 }, (_, i) => at(i));
    expect(validateSlots(slots, NOW).ok).toBe(false);
  });
});

describe("variant params", () => {
  it("is deterministic for the same seed", () => {
    const a = generateVariantParams("batch-1", "medium", 3);
    const b = generateVariantParams("batch-1", "medium", 3);
    expect(a).toEqual(b);
  });

  it("differs between variants and levels", () => {
    const a = generateVariantParams("batch-1", "medium", 0);
    const b = generateVariantParams("batch-1", "medium", 1);
    const c = generateVariantParams("batch-1", "strong", 0);
    expect(a).not.toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("stays inside the level ranges", () => {
    const light = generateVariantParams("seed", "light", 4);
    expect(light.zoom).toBeLessThanOrEqual(1.03);
    expect(Math.abs(light.color.contrast)).toBeLessThanOrEqual(0.03);
    expect(light.speed).toBeGreaterThanOrEqual(0.999);
    expect(light.speed).toBeLessThanOrEqual(1.021);

    const strong = generateVariantParams("seed", "strong", 4);
    expect(strong.zoom).toBeGreaterThanOrEqual(1.0);
    expect(strong.zoom).toBeLessThanOrEqual(1.11);
    expect(Math.abs(strong.color.saturation)).toBeLessThanOrEqual(0.16);
  });

  it("hashes stably", () => {
    expect(hashSeed("abc")).toBe(hashSeed("abc"));
    expect(hashSeed("abc")).not.toBe(hashSeed("abd"));
  });
});

describe("scoring", () => {
  const snap = (views: number, likes: number): MetricSnapshot => ({
    ts: new Date(NOW.getTime() + views).toISOString(),
    checkpointHours: 1,
    views,
    reach: views + 100,
    likes,
    comments: 0,
    saves: 0,
    shares: 0,
    fetchedAt: NOW.toISOString(),
  });

  it("orders by views, then engagement", () => {
    const high = snap(9000, 100);
    const low = snap(4000, 1000);
    expect(scoreSnapshot(high)).toBeGreaterThan(scoreSnapshot(low));
  });

  it("builds a ranking from published posts", () => {
    const post = (id: string, _views: number): ScheduledPost => ({
      id,
      ownerUid: "u1",
      batchId: "b1",
      variantId: `v-${id}`,
      variantIndex: Number(id),
      caption: "ciao",
      scheduledAt: NOW.toISOString(),
      status: "published",
      igCreationId: null,
      igMediaId: null,
      attempts: 1,
      lastError: null,
      confirmedAt: NOW.toISOString(),
      publishedAt: NOW.toISOString(),
    });
    const rows = buildRanking([post("1", 100), post("2", 800)], {
      "1": [snap(100, 1)],
      "2": [snap(800, 5)],
    });
    expect(rows[0].postId).toBe("2");
  });
});

describe("video validation", () => {
  it("accepts an mp4", () => {
    expect(validateVideoFile({ name: "clip.mp4", size: 5_000_000, type: "video/mp4" })).toEqual([]);
  });

  it("rejects a wrong type and an oversized file", () => {
    expect(validateVideoFile({ name: "a.avi", size: 10, type: "video/x-msvideo" }).length).toBe(2);
  });

  it("rejects a clip longer than 90 s", () => {
    const errors = validateVideoMeta({ duration: 120, width: 1080, height: 1920 });
    expect(errors.join(" ")).toContain("90");
  });

  it("reads the mp4 magic bytes", () => {
    const head = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    expect(magicBytesAreVideo(head)).toBe(true);
    expect(magicBytesAreVideo(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
  });
});
