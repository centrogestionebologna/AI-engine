import { useRef, useState, type DragEvent } from "react";
import { FileVideo, RotateCcw, Upload } from "lucide-react";
import { LIMITS, validateVideoFile, validateVideoMeta } from "@app/shared";
import { cn, formatBytes, formatDuration, readVideoMeta } from "../lib/utils";
import { Button } from "./ui";

export interface SelectedVideo {
  file: File;
  meta: { duration: number; width: number; height: number };
}

export function VideoDropzone({
  value,
  onChange,
  disabled = false,
  compact = false,
}: {
  value: SelectedVideo | null;
  onChange: (video: SelectedVideo | null) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const basic = validateVideoFile(file);
    if (basic.length > 0) {
      setError(basic[0]);
      return;
    }
    setReading(true);
    try {
      const meta = await readVideoMeta(file);
      const issues = validateVideoMeta(meta);
      if (issues.length > 0) {
        setError(issues[0]);
        return;
      }
      onChange({ file, meta });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "File non valido.");
    } finally {
      setReading(false);
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = event.dataTransfer.files?.[0];
    void handleFile(file);
  };

  return (
    <div className="space-y-2">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative rounded-2xl border-2 border-dashed border-line bg-surface transition-colors",
          dragging && "border-brand bg-brand-soft",
          disabled && "opacity-60",
          compact ? "p-4" : "p-6 sm:p-8",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/quicktime,.mp4,.mov"
          className="sr-only"
          id="video-input"
          onChange={(event) => void handleFile(event.target.files?.[0])}
          disabled={disabled}
        />

        {value ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <FileVideo className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{value.file.name}</p>
              <p className="text-xs text-muted">
                {formatDuration(value.meta.duration)} · {value.meta.width}×{value.meta.height} ·{" "}
                {formatBytes(value.file.size)}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onChange(null);
                setError(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              disabled={disabled}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Cambia file
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-elevated text-muted">
              <Upload className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-medium">
                {reading ? "Leggo il video…" : "Trascina il tuo video o clicca per sceglierlo"}
              </p>
              <p className="mt-1 text-xs text-muted">
                MP4 o MOV · massimo {LIMITS.maxDurationSeconds} secondi · fino a{" "}
                {Math.round(LIMITS.maxVideoBytes / (1024 * 1024))} MB · verticale consigliato
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={disabled || reading}
            >
              Scegli file
            </Button>
          </div>
        )}
      </div>
      {error ? (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
