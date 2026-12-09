import { Badge } from "./ui";
import type { BatchStatus, PostStatus, VariantStatus } from "@app/shared";

const batchLabels: Record<BatchStatus, { label: string; tone: "neutral" | "brand" | "success" | "warn" | "danger" | "accent" }> = {
  uploading: { label: "Caricamento", tone: "neutral" },
  queued: { label: "In coda", tone: "neutral" },
  generating: { label: "Generazione", tone: "brand" },
  ready: { label: "Pronto", tone: "accent" },
  scheduled: { label: "Programmato", tone: "brand" },
  publishing: { label: "In pubblicazione", tone: "warn" },
  done: { label: "Completato", tone: "success" },
  failed: { label: "Errore", tone: "danger" },
};

const postLabels: Record<PostStatus, { label: string; tone: "neutral" | "brand" | "success" | "warn" | "danger" }> = {
  scheduled: { label: "In coda", tone: "brand" },
  publishing: { label: "Invio in corso", tone: "warn" },
  published: { label: "Pubblicato", tone: "success" },
  failed: { label: "Errore", tone: "danger" },
  cancelled: { label: "Annullato", tone: "neutral" },
};

const variantLabels: Record<VariantStatus, { label: string; tone: "neutral" | "brand" | "success" | "danger" }> = {
  pending: { label: "In attesa", tone: "neutral" },
  rendering: { label: "Rendering", tone: "brand" },
  ready: { label: "Pronta", tone: "success" },
  failed: { label: "Errore", tone: "danger" },
};

export function BatchStatusBadge({ status }: { status: BatchStatus }) {
  const item = batchLabels[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

export function PostStatusBadge({ status }: { status: PostStatus }) {
  const item = postLabels[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

export function VariantStatusBadge({ status }: { status: VariantStatus }) {
  const item = variantLabels[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}
