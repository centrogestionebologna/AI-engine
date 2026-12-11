import { spawn } from "node:child_process";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { VariantParams } from "@app/shared";

declare const require: (id: string) => unknown;

export interface VideoProbe {
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  videoCodec: string | null;
  audioCodec: string | null;
}

function ffmpegBinary(): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    const resolved = require("ffmpeg-static") as string | null;
    if (resolved) return resolved;
  } catch {
    // Falls back to a system binary (Cloud Run image, local dev).
  }
  return "ffmpeg";
}

export function runFfmpeg(args: string[], timeoutMs = 8 * 60_000): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegBinary(), args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("FFmpeg timeout"));
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-20_000);
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`FFmpeg exited with ${code}: ${stderr.slice(-1200)}`));
    });
  });
}

const DURATION_RE = /Duration:\s*(\d+):(\d+):(\d+\.\d+)/;
const VIDEO_RE = /Stream #\d+:\d+.*Video:\s*([a-zA-Z0-9_]+).*?(\d{2,5})x(\d{2,5})/;
const AUDIO_RE = /Stream #\d+:\d+.*Audio:\s*([a-zA-Z0-9_]+)/;

/** ffprobe is not bundled with ffmpeg-static, so read the ffmpeg banner instead. */
export async function probeVideo(filePath: string): Promise<VideoProbe> {
  const { stderr } = await runFfmpeg(["-hide_banner", "-i", filePath], 30_000).catch((error: Error) => {
    // `ffmpeg -i` exits with code 1 when no output is requested: the banner is still useful.
    const match = /stderr:(.*)$/s.exec(error.message);
    return { stdout: "", stderr: match ? match[1] : error.message };
  });

  const durationMatch = DURATION_RE.exec(stderr);
  const videoMatch = VIDEO_RE.exec(stderr);
  const audioMatch = AUDIO_RE.exec(stderr);
  const duration = durationMatch
    ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3])
    : 0;

  return {
    duration,
    width: videoMatch ? Number(videoMatch[2]) : 0,
    height: videoMatch ? Number(videoMatch[3]) : 0,
    hasAudio: Boolean(audioMatch),
    videoCodec: videoMatch?.[1] ?? null,
    audioCodec: audioMatch?.[1] ?? null,
  };
}

function signed(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(3)}`;
}

export interface RenderTarget {
  width: number;
  height: number;
}

/**
 * Build the FFmpeg filter chain from the stored parameters.
 * Every variant is 9:16, H.264/AAC, <= 90 s, with +faststart.
 */
export function buildFilter(params: VariantParams, target: RenderTarget, hasAudio: boolean): string {
  const { width, height } = target;
  const zoomWidth = Math.round((width * params.zoom) / 2) * 2;
  const zoomHeight = Math.round((height * params.zoom) / 2) * 2;
  const filters: string[] = [
    `scale=${zoomWidth}:${zoomHeight}:force_original_aspect_ratio=increase`,
    `crop=${width}:${height}`,
  ];

  if (params.rotationDeg !== 0) {
    filters.push(
      `rotate=${((params.rotationDeg * Math.PI) / 180).toFixed(5)}:ow=rotw(iw):oh=roth(ih):fillcolor=black`,
    );
  }

  filters.push(
    `eq=brightness=${signed(params.color.brightness)}:contrast=${1 + params.color.contrast}:saturation=${1 + params.color.saturation}`,
  );

  if (params.color.temperature !== 0) {
    const kelvin = Math.round(6500 + params.color.temperature * 2500);
    filters.push(`colortemperature=temperature=${Math.min(Math.max(kelvin, 2000), 12000)}`);
  }

  if (hasAudio) {
    filters.push("aresample=48000");
  }

  if (params.speed !== 1) {
    filters.push(`setpts=${(1 / params.speed).toFixed(4)}*PTS`);
    if (hasAudio) {
      const atempo = Math.min(Math.max(params.speed, 0.5), 2);
      filters.push(`atempo=${atempo.toFixed(3)}`);
    }
  }

  filters.push("format=yuv420p");
  return filters.join(",");
}

export function buildRenderArgs(opts: {
  input: string;
  output: string;
  params: VariantParams;
  target: RenderTarget;
  hasAudio: boolean;
  durationSeconds: number;
  overlayFontFile?: string;
}): string[] {
  const { params, hasAudio } = opts;
  const filters = buildFilter(params, opts.target, hasAudio);
  const maxDuration = Math.min(opts.durationSeconds / params.speed, 90);
  const args = [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-ss",
    params.trimStartSeconds.toFixed(2),
    "-i",
    opts.input,
    "-t",
    Math.max(maxDuration - params.trimStartSeconds, 1).toFixed(2),
    "-vf",
    filters,
    "-c:v",
    "libx264",
    "-preset",
    process.env.RENDER_PRESET ?? params.encoding.preset,
    "-crf",
    String(params.encoding.crf),
    "-profile:v",
    params.encoding.profile,
    "-level",
    "4.1",
    "-pix_fmt",
    "yuv420p",
    "-g",
    "60",
    "-r",
    "30",
  ];

  if (hasAudio) {
    args.push("-c:a", "aac", "-b:a", "128k", "-ac", "2", "-ar", "48000");
  } else {
    args.push("-an");
  }

  args.push("-movflags", "+faststart", "-max_muxing_queue_size", "1024", opts.output);
  return args;
}

export async function renderVariant(opts: {
  inputPath: string;
  outputPath: string;
  params: VariantParams;
  target: RenderTarget;
  hasAudio: boolean;
  durationSeconds: number;
}): Promise<number> {
  await runFfmpeg(
    buildRenderArgs({
      input: opts.inputPath,
      output: opts.outputPath,
      params: opts.params,
      target: opts.target,
      hasAudio: opts.hasAudio,
      durationSeconds: opts.durationSeconds,
    }),
  );
  const info = await stat(opts.outputPath);
  return info.size;
}

export async function renderThumbnail(inputPath: string, outputPath: string, atSeconds: number): Promise<void> {
  await runFfmpeg([
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-ss",
    Math.max(atSeconds, 0).toFixed(2),
    "-i",
    inputPath,
    "-frames:v",
    "1",
    "-vf",
    "scale=480:-2",
    "-q:v",
    "4",
    outputPath,
  ]);
}

export async function withTempDir<T>(work: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "variants-"));
  try {
    return await work(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** 9:16 frame that keeps the largest possible area of the source. */
export function targetFrame(width: number, height: number): RenderTarget {
  // The free Render instance uses 720x1280 to stay inside 512 MB of RAM.
  const targetWidth = Math.max(360, Number(process.env.RENDER_WIDTH ?? 1080));
  return { width: targetWidth, height: Math.round((targetWidth * 16) / 9 / 2) * 2 };
}


export interface ImageProbe {
  width: number;
  height: number;
}

/** Read still-image dimensions from the ffmpeg banner (no ffprobe in this image). */
export async function probeImage(filePath: string): Promise<ImageProbe> {
  const probe = await probeVideo(filePath);
  return { width: probe.width, height: probe.height };
}

/**
 * Still image (looped) or text/link source -> short 9:16 clip.
 * For images the zoom/pan Ken Burns effect comes from the per-variant zoom
 * baked into `params`. For text and link sources there is no picture: a dark
 * 9:16 card with the overlay text is rendered instead (inputPath may be a
 * generated caption file, or empty when params.overlayText carries the text).
 */
export function buildImageRenderArgs(opts: {
  input: string | null;
  output: string;
  params: VariantParams;
  target: RenderTarget;
  durationSeconds: number;
  text?: string;
  fontFile?: string;
}): string[] {
  const { params, target, durationSeconds } = opts;
  const seconds = Math.max(3, Math.min(durationSeconds, 30));
  const label = (opts.text ?? params.overlayText ?? "").replace(/:/g, "\:").replace(/'/g, "\'");
  const common = [
    "-y", "-hide_banner", "-loglevel", "error",
    "-framerate", "30",
    "-loop", "1",
    "-t", seconds.toFixed(2),
  ];
  const encode = [
    "-c:v", "libx264",
    "-preset", process.env.RENDER_PRESET ?? params.encoding.preset,
    "-crf", String(params.encoding.crf),
    "-profile:v", params.encoding.profile,
    "-pix_fmt", "yuv420p",
    "-g", "60",
    "-r", "30",
    "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-ar", "48000",
    "-movflags", "+faststart", "-max_muxing_queue_size", "1024",
  ];

  if (opts.input) {
    const filter = buildFilter(params, target, false).replace(/,aresample=48000$/, "");
    return [...common, "-i", opts.input, "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
      "-vf", filter, ...encode.filter((v) => v !== "-c:a" && v !== "aac" && v !== "-b:a" && v !== "128k" && v !== "-ac" && v !== "2" && v !== "-ar" && v !== "48000"),
      "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-ar", "48000",
      "-movflags", "+faststart", "-max_muxing_queue_size", "1024", opts.output];
  }

  const safeLabel = label || "AI-engine";
  const draw = `drawtext=text='${safeLabel}':fontsize=44:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2:box=1:boxcolor=black@0.55:boxborderw=24,format=yuv420p`;
  return [...common,
    "-f", "lavfi", "-i", `color=c=0x111827:s=${target.width}x${target.height}`,
    "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
    "-vf", draw,
    ...encode, opts.output];
}

export async function renderImageVariant(opts: {
  inputPath: string | null;
  outputPath: string;
  params: VariantParams;
  target: RenderTarget;
  durationSeconds: number;
  text?: string;
}): Promise<number> {
  await runFfmpeg(
    buildImageRenderArgs({
      input: opts.inputPath,
      output: opts.outputPath,
      params: opts.params,
      target: opts.target,
      durationSeconds: opts.durationSeconds,
      text: opts.text,
    }),
  );
  const info = await stat(opts.outputPath);
  return info.size;
}
