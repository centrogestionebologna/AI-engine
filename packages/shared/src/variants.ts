import type { Level, VariantParams } from "./types.js";

export interface LevelSpec {
  label: string;
  description: string;
  zoom: [number, number];
  color: [number, number];
  speed: [number, number];
  trim: [number, number];
  rotationDeg: number;
  overlay: boolean;
}

export const TRANSFORMATION_LEVELS: Record<Level, LevelSpec> = {
  light: {
    label: "Leggero",
    description: "Differenze minime: cambia poco, utile per testare il gancio con piccoli aggiustamenti.",
    zoom: [0.01, 0.02],
    color: [0.02, 0.03],
    speed: [1.0, 1.02],
    trim: [0, 0],
    rotationDeg: 0,
    overlay: false,
  },
  medium: {
    label: "Medio",
    description: "Differenze visibili ma discrete: inquadratura, colore e ritmo cambiano in modo percepibile.",
    zoom: [0.02, 0.05],
    color: [0.05, 0.08],
    speed: [0.97, 1.04],
    trim: [0, 0.5],
    rotationDeg: 0.6,
    overlay: false,
  },
  strong: {
    label: "Forte",
    description: "Differenze evidenti: pensato per confrontare ganci e formati diversi sullo stesso girato.",
    zoom: [0.05, 0.1],
    color: [0.1, 0.15],
    speed: [0.95, 1.06],
    trim: [0, 1.5],
    rotationDeg: 1.5,
    overlay: true,
  },
};

/** Deterministic 32-bit hash (FNV-1a). Same seed + level + index = same params, on any runtime. */
export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Small deterministic PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function pick(range: [number, number], rnd: () => number): number {
  return range[0] + rnd() * (range[1] - range[0]);
}

function signed(amount: number, rnd: () => number): number {
  return round((rnd() * 2 - 1) * amount, 4);
}

const OVERLAY_TEXT = [
  "Prova questo",
  "Nuovo inizio",
  "Guarda fino in fondo",
  "3 errori da evitare",
  "Il dettaglio che conta",
  "Nessuno te lo dice",
  "Versione B",
  "Prima di iniziare",
  "Lo faccio così",
  "Salvalo per dopo",
];

/**
 * Build the render parameters of a variant. They are stored with the variant and
 * fully reproduce the output, so a render can be repeated byte-for-byte (same
 * FFmpeg build) or audited later.
 */
export function generateVariantParams(seed: string, level: Level, index: number): VariantParams {
  const spec = TRANSFORMATION_LEVELS[level];
  const rnd = mulberry32(hashSeed(`${seed}|${level}|${index}`));

  // Each variant gets its own slice of the range so that indices spread out,
  // even when the random generator produces similar values.
  const spread = (range: [number, number], bias: number): number => {
    const base = pick(range, rnd);
    const blend = 0.7 * base + 0.3 * (range[0] + (bias / 9) * (range[1] - range[0]));
    return round(blend, 4);
  };

  const zoom = round(1 + spread(spec.zoom, index % 10), 4);
  const colorAmount = pick(spec.color, rnd);
  const speed = round(spread(spec.speed, (index * 3) % 10), 4);
  const trimStartSeconds = round(pick(spec.trim, rnd), 2);
  const rotationDeg = round(signed(spec.rotationDeg, rnd) * 0.6 + (spec.rotationDeg !== 0 ? 0.2 : 0), 2);

  return {
    seed: `${seed}|${level}|${index}`,
    zoom,
    rotationDeg,
    speed,
    trimStartSeconds,
    color: {
      brightness: signed(colorAmount, rnd),
      contrast: signed(colorAmount, rnd),
      saturation: signed(colorAmount, rnd),
      temperature: signed(colorAmount * 0.8, rnd),
    },
    encoding: {
      crf: 20 + Math.floor(rnd() * 4),
      preset: rnd() > 0.5 ? "medium" : "slow",
      profile: "high",
      faststart: true,
    },
    overlayText: spec.overlay ? OVERLAY_TEXT[hashSeed(`${seed}-${index}`) % OVERLAY_TEXT.length] : undefined,
  };
}

export function describeParams(params: VariantParams): string[] {
  const pct = (value: number) => `${value > 0 ? "+" : ""}${Math.round(value * 100)}%`;
  const zoomPct = Math.round((params.zoom - 1) * 1000) / 10;
  const lines = [
    `Zoom ${zoomPct > 0 ? "+" : ""}${zoomPct}%`,
    `Luminosità ${pct(params.color.brightness)}`,
    `Contrasto ${pct(params.color.contrast)}`,
    `Saturazione ${pct(params.color.saturation)}`,
    `Temperatura ${pct(params.color.temperature)}`,
    `Velocità ${params.speed.toFixed(3)}×`,
  ];
  if (params.trimStartSeconds > 0) lines.push(`Taglio iniziale ${params.trimStartSeconds.toFixed(2)} s`);
  if (params.rotationDeg !== 0) lines.push(`Rotazione ${params.rotationDeg.toFixed(2)}°`);
  if (params.overlayText) lines.push(`Testo in sovrimpressione: "${params.overlayText}"`);
  return lines;
}

export function variantFileName(batchId: string, index: number): string {
  const short = batchId.slice(0, 8);
  return `reel-prova-${short}-v${String(index + 1).padStart(2, "0")}.mp4`;
}
