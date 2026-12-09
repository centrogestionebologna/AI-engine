import { LIMITS, SCHEDULING } from "./config.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function nextStep(date: Date, now: Date): Date {
  const earliest = now.getTime() + SCHEDULING.minLeadMinutes * MINUTE;
  const base = Math.max(date.getTime(), earliest);
  const step = SCHEDULING.slotStepMinutes * MINUTE;
  return new Date(Math.ceil(base / step) * step);
}

/**
 * Build the proposed slots: one publish per hour, starting from `start`.
 * Never returns more than ten slots.
 */
export function buildSlots(opts: {
  start: Date;
  count: number;
  now?: Date;
  existing?: Date[];
}): Date[] {
  const now = opts.now ?? new Date();
  const count = Math.min(Math.max(opts.count, 0), SCHEDULING.maxPer24h);
  const first = nextStep(opts.start, now);
  const taken = (opts.existing ?? []).map((d) => d.getTime());

  const slots: Date[] = [];
  let cursor = first.getTime();
  while (slots.length < count) {
    const isFree = !taken.some((t) => Math.abs(t - cursor) < SCHEDULING.minGapMinutes * MINUTE);
    if (isFree) {
      slots.push(new Date(cursor));
      taken.push(cursor);
    }
    cursor += SCHEDULING.minGapMinutes * MINUTE;
  }
  return slots;
}

export interface SlotValidation {
  ok: boolean;
  errors: string[];
}

/** Enforce the platform limits client-side *and* server-side with this same function. */
export function validateSlots(slots: string[], now: Date = new Date()): SlotValidation {
  const errors: string[] = [];
  if (slots.length === 0) {
    return { ok: false, errors: ["Serve almeno uno slot di pubblicazione."] };
  }
  if (slots.length > SCHEDULING.maxPer24h) {
    errors.push(`Massimo ${SCHEDULING.maxPer24h} pubblicazioni in 24 ore.`);
  }

  const times = slots.map((value) => new Date(value).getTime());
  if (times.some((t) => Number.isNaN(t))) {
    return { ok: false, errors: ["Uno slot non ha una data valida."] };
  }

  const sorted = [...times].sort((a, b) => a - b);
  const leadMs = now.getTime() + SCHEDULING.minLeadMinutes * MINUTE;
  if (sorted[0] < leadMs) {
    errors.push(`Il primo slot deve essere almeno ${SCHEDULING.minLeadMinutes} minuti dopo l'ora attuale.`);
  }

  for (let i = 1; i < sorted.length; i += 1) {
    const gap = sorted[i] - sorted[i - 1];
    if (gap < SCHEDULING.minGapMinutes * MINUTE) {
      errors.push(
        `Tra due slot servono almeno ${SCHEDULING.minGapMinutes} minuti (max 1 pubblicazione all'ora).`,
      );
      break;
    }
  }

  const windowMs = SCHEDULING.totalViolationWindowHours * HOUR;
  for (let i = 0; i < sorted.length; i += 1) {
    const inWindow = sorted.filter((t) => t >= sorted[i] && t < sorted[i] + windowMs).length;
    if (inWindow > SCHEDULING.maxPer24h) {
      errors.push(`Massimo ${SCHEDULING.maxPer24h} pubblicazioni ogni ${SCHEDULING.totalViolationWindowHours} ore.`);
      break;
    }
  }

  if (new Set(sorted).size !== sorted.length) {
    errors.push("Due slot hanno lo stesso orario.");
  }

  return { ok: errors.length === 0, errors };
}

export function formatSlot(iso: string, timeZone = "Europe/Rome"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(date);
}

export function slotInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function retentionDeadline(createdAt: string): string {
  const date = new Date(createdAt);
  date.setDate(date.getDate() + LIMITS.retentionDays);
  return date.toISOString();
}
