import { useState } from "react";
import { Check, Download, Loader2, Play, Wand2 } from "lucide-react";
import { describeParams, suggestCaption, type Variant } from "@app/shared";
import { cn } from "../lib/utils";
import { Button, Badge, Textarea } from "./ui";
import { VariantStatusBadge } from "./status-badge";

export function VariantCard({
  variant,
  videoUrl,
  thumbUrl,
  selected,
  caption,
  level,
  batchTitle,
  onToggle,
  onCaptionChange,
  onCaptionPersist,
  onDownload,
  editable,
}: {
  variant: Variant;
  videoUrl: string | null;
  thumbUrl: string | null;
  selected: boolean;
  caption: string;
  level: "light" | "medium" | "strong";
  batchTitle: string;
  onToggle: (checked: boolean) => void;
  onCaptionChange: (value: string) => void;
  onCaptionPersist: (value: string) => void;
  onDownload: () => void;
  editable: boolean;
}) {
  const [showParams, setShowParams] = useState(false);
  const ready = variant.status === "ready";
  const colorFilter = `brightness(${1 + variant.params.color.brightness}) contrast(${1 + variant.params.color.contrast}) saturate(${1 + variant.params.color.saturation}) hue-rotate(${(variant.params.color.temperature * 8).toFixed(1)}deg)`;

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-surface transition-colors",
        selected ? "border-brand ring-1 ring-brand" : "border-line",
      )}
    >
      <div className="relative aspect-[9/16] overflow-hidden bg-elevated">
        {videoUrl ? (
          <video
            src={videoUrl}
            className="h-full w-full object-cover"
            style={{ filter: colorFilter, transform: `scale(${variant.params.zoom})` }}
            muted
            loop
            playsInline
            controls={false}
            preload="metadata"
            onMouseEnter={(event) => void event.currentTarget.play().catch(() => undefined)}
            onMouseLeave={(event) => {
              event.currentTarget.pause();
              event.currentTarget.currentTime = 0;
            }}
          />
        ) : thumbUrl ? (
          <img
            src={thumbUrl}
            alt={`Anteprima della variante ${variant.index + 1}`}
            className="h-full w-full object-cover"
            style={{ filter: colorFilter }}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-elevated to-surface p-4 text-center">
            {ready ? (
              <>
                <Play className="h-6 w-6 text-muted" />
                <p className="text-[11px] text-muted">
                  Anteprima non disponibile in questo ambiente. Il file è pronto per il download.
                </p>
              </>
            ) : variant.status === "failed" ? (
              <p className="text-[11px] font-medium text-danger">{variant.error ?? "Rendering non riuscito"}</p>
            ) : (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-brand" />
                <p className="text-[11px] text-muted">In preparazione…</p>
              </>
            )}
          </div>
        )}

        <div className="absolute left-2 top-2 flex items-center gap-1.5">
          <span className="rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            V{String(variant.index + 1).padStart(2, "0")}
          </span>
          <VariantStatusBadge status={variant.status} />
        </div>

        {editable && ready ? (
          <label className="absolute right-2 top-2 flex cursor-pointer items-center gap-1.5 rounded-md bg-black/55 px-2 py-1 text-[10px] font-medium text-white">
            <input
              type="checkbox"
              checked={selected}
              onChange={(event) => onToggle(event.target.checked)}
              className="h-3.5 w-3.5 accent-accent"
            />
            {selected ? "scelta" : "scegli"}
          </label>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="text-[11px] font-medium text-muted underline-offset-2 hover:text-fg hover:underline"
            onClick={() => setShowParams((value) => !value)}
            aria-expanded={showParams}
          >
            {showParams ? "Nascondi parametri" : "Vedi parametri"}
          </button>
          <Badge tone="neutral">{variant.params.encoding.crf} CRF</Badge>
        </div>

        {showParams ? (
          <ul className="space-y-0.5 rounded-lg border border-line bg-elevated p-2 text-[11px] text-muted">
            {describeParams(variant.params).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}

        {editable && ready ? (
          <div className="space-y-1.5">
            <Textarea
              aria-label={`Didascalia della variante ${variant.index + 1}`}
              value={caption}
              onChange={(event) => onCaptionChange(event.target.value)}
              onBlur={(event) => onCaptionPersist(event.target.value)}
              rows={4}
              maxLength={2200}
              className="text-xs"
              placeholder="Scrivi la didascalia…"
            />
            <div className="flex items-center justify-between">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-fg"
                onClick={() => {
                  const next = suggestCaption(batchTitle, variant.index, level);
                  onCaptionChange(next);
                  onCaptionPersist(next);
                }}
              >
                <Wand2 className="h-3 w-3" /> Suggerisci
              </button>
              <span className="text-[10px] text-muted">{caption.length}/2200</span>
            </div>
          </div>
        ) : (
          <p className="line-clamp-3 text-[11px] text-muted">{caption || "Nessuna didascalia."}</p>
        )}

        {ready ? (
          <Button variant="outline" size="sm" className="mt-auto w-full" onClick={onDownload}>
            <Download className="h-3.5 w-3.5" /> Scarica MP4
          </Button>
        ) : (
          <div className="mt-auto flex items-center gap-1.5 text-[11px] text-muted">
            <Check className="h-3.5 w-3.5 opacity-30" /> Disponibile al termine
          </div>
        )}
      </div>
    </div>
  );
}
