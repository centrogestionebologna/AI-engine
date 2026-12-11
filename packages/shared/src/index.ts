export * from "./config.js";
export * from "./types.js";
export * from "./variants.js";
export * from "./scheduling.js";
export * from "./scoring.js";
export * from "./validation.js";
export const SOURCE_KIND_LABELS: Record<string, string> = {
  video: "Video",
  image: "Immagine",
  text: "Testo",
  link: "Link",
};

export function sourceKindLabel(kind: string | undefined | null): string {
  return SOURCE_KIND_LABELS[kind ?? "video"] ?? "Fonte";
}

export * from "./captions.js";
export * from "./engine.js";
export * from "./freebuff.js";
