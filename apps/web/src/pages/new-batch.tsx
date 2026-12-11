import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Info } from "lucide-react";
import {
  LIMITS,
  MAX_SOURCE_TEXT_CHARS,
  TRANSFORMATION_LEVELS,
  batchInputSchema,
  classifySourceUrl,
  imageClipDurationSeconds,
  suggestTitle,
  validateImageFile,
  validateSourceUrl,
  type Level,
  type SourceKind,
} from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { clearPendingVideo, getPendingVideo } from "../lib/pending";
import { cn, errorMessage, readImageMeta } from "../lib/utils";
import { VideoDropzone, type SelectedVideo } from "../components/video-dropzone";
import { Button, Card, Field, Input, Progress, Textarea } from "../components/ui";
import { useToast } from "../components/ui/toast";

const counts = [3, 5, 10] as const;

export function NewBatchPage() {
  const pending = getPendingVideo();
  const [video, setVideo] = useState<SelectedVideo | null>(
    pending ? { file: pending.file, meta: pending.meta } : null,
  );
  const [sourceKind, setSourceKind] = useState<SourceKind>("video");
  const [image, setImage] = useState<{ file: File; width: number; height: number } | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [sourceText, setSourceText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [title, setTitle] = useState(() => suggestTitle(1));
  const [level, setLevel] = useState<Level>("medium");
  const [variantCount, setVariantCount] = useState<number>(10);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const busy = progress !== null;

  const canSubmit =
    sourceKind === "video" ? Boolean(video)
    : sourceKind === "image" ? Boolean(image)
    : sourceKind === "text" ? sourceText.trim().length >= 2
    : validateSourceUrl(sourceUrl).length === 0;

  const handleImage = async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    const basic = validateImageFile(file);
    if (basic.length > 0) { setImageError(basic[0]); return; }
    try {
      const meta = await readImageMeta(file);
      if (meta.width < 240 || meta.height < 240) { setImageError("L'immagine è troppo piccola (minimo 240 px per lato)."); return; }
      setImage({ file, width: meta.width, height: meta.height });
    } catch (caught) {
      setImageError(caught instanceof Error ? caught.message : "File non valido.");
    }
  };

  const submit = async () => {
    setError(null);
    if (sourceKind === "video" && !video) { setError("Scegli prima un video MP4 o MOV."); return; }
    if (sourceKind === "image" && !image) { setError("Scegli prima un'immagine JPG, PNG o WebP."); return; }
    if (sourceKind === "text" && sourceText.trim().length < 2) { setError("Scrivi almeno qualche parola di testo."); return; }
    if (sourceKind === "link") {
      const urlErrors = validateSourceUrl(sourceUrl);
      if (urlErrors.length > 0) { setError(urlErrors[0]); return; }
    }
    const parsed = batchInputSchema.safeParse({
      title,
      level,
      variantCount,
      sourceKind,
      ...(sourceKind === "link" ? { sourceUrl: sourceUrl.trim() } : {}),
      ...(sourceKind === "text" ? { sourceText: sourceText.trim() } : {}),
      ...(sourceKind === "video" && video ? {
        sourceVideo: {
          fileName: video.file.name,
          duration: video.meta.duration,
          width: video.meta.width,
          height: video.meta.height,
          size: video.file.size,
          mime: video.file.type || "video/mp4",
          r2Key: "pending",
        },
      } : {}),
      ...(sourceKind === "image" && image ? {
        sourceVideo: {
          fileName: image.file.name,
          duration: imageClipDurationSeconds(level),
          width: image.width,
          height: image.height,
          size: image.file.size,
          mime: image.file.type || "image/jpeg",
          r2Key: "pending",
        },
      } : {}),
      ...(sourceKind === "text" || sourceKind === "link" ? {
        sourceVideo: {
          fileName: sourceKind === "link" ? "link" : "testo",
          duration: imageClipDurationSeconds(level),
          width: 720,
          height: 1280,
          size: 1024,
          mime: "image/png",
          r2Key: "pending",
        },
      } : {}),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Controlla i dati del lotto.");
      return;
    }
    setProgress(0);
    try {
      const batchId = await api.createBatch(
        sourceKind === "video" && video
          ? { file: video.file, meta: video.meta, sourceKind, title, level, variantCount }
          : sourceKind === "image" && image
            ? { file: image.file, meta: { duration: imageClipDurationSeconds(level), width: image.width, height: image.height }, sourceKind, title, level, variantCount }
            : sourceKind === "text"
              ? { sourceKind, sourceText: sourceText.trim(), title, level, variantCount }
              : { sourceKind, sourceUrl: sourceUrl.trim(), title, level, variantCount },
        (percent) => setProgress(percent),
      );
      clearPendingVideo();
      await queryClient.invalidateQueries({ queryKey: ["batches"] });
      toast.push({ title: "Lotto creato", description: "Le varianti si stanno generando.", tone: "success" });
      navigate(`/app/lotti/${batchId}`);
    } catch (caught) {
      setError(errorMessage(caught));
      setProgress(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="eyebrow">Nuovo lotto</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Da una fonte a 10 varianti</h1>
        <p className="mt-1 text-sm text-muted">
          Video, immagine, testo o link: scegli la fonte, imposti livello e varianti. Il workflow gira comunque.
          Puoi rivedere e cambiare tutto prima della conferma finale.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="space-y-5 p-5">
          <div>
            <h2 className="text-sm font-semibold">1. Fonte</h2>
            <p className="mt-0.5 text-xs text-muted">Video, immagine, testo o link: il lotto parte in ogni caso.</p>
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo di fonte">
              {([
                ["video", "Video"],
                ["image", "Immagine"],
                ["text", "Testo"],
                ["link", "Link"],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={sourceKind === key}
                  disabled={busy}
                  onClick={() => setSourceKind(key)}
                  className={cn("rounded-xl border px-4 py-2 text-sm font-medium transition-colors",
                    sourceKind === key ? "border-brand bg-brand-soft" : "border-line bg-surface hover:bg-elevated")}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3">
              {sourceKind === "video" ? (
                <>
                  <p className="mb-2 text-xs text-muted">Solo file tuoi, MP4 o MOV, massimo {LIMITS.maxDurationSeconds} s.</p>
                  <VideoDropzone value={video} onChange={setVideo} disabled={busy} />
                </>
              ) : sourceKind === "image" ? (
                <div className="space-y-2">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    disabled={busy}
                    onChange={(event) => void handleImage(event.target.files?.[0])}
                    className="block w-full max-w-md rounded-xl border border-line bg-surface px-3 py-2.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium"
                  />
                  <p className="text-xs text-muted">JPG, PNG o WebP. Il motore crea clip verticali con zoom e ritmo diversi per variante.</p>
                  {image ? (
                    <p className="text-xs font-medium">{image.file.name} · {image.width}×{image.height}</p>
                  ) : null}
                  {imageError ? <p className="text-xs font-medium text-danger" role="alert">{imageError}</p> : null}
                </div>
              ) : sourceKind === "text" ? (
                <div className="space-y-2">
                  <Field label="Testo di partenza" htmlFor="source-text" hint={`Massimo ${MAX_SOURCE_TEXT_CHARS} caratteri. L'AI lo usa per brief e didascalie; il rendering mostra il testo sulla card.`}>
                    <Textarea id="source-text" value={sourceText} onChange={(event) => setSourceText(event.target.value)} rows={6} maxLength={MAX_SOURCE_TEXT_CHARS} disabled={busy} placeholder="Incolla qui il testo, il brief o l'idea da trasformare…" />
                  </Field>
                </div>
              ) : (
                <div className="space-y-2">
                  <Field label="Link" htmlFor="source-url" hint="Incolla per intero un link pubblico: pagina web, profilo o post Instagram, YouTube o altro. Il link entra come materiale per l'AI: il motore non scarica i media dal link, crea la card dal testo/didascalia.">
                    <Input id="source-url" type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} disabled={busy} placeholder="https://…" />
                  </Field>
                  {sourceUrl.trim() ? (
                    <p className="text-xs text-muted">
                      {classifySourceUrl(sourceUrl) === "instagram"
                        ? "Link Instagram: verrà passato all'AI come materiale del lotto."
                        : classifySourceUrl(sourceUrl) === "video"
                          ? "Link a un video: verrà passato all'AI come materiale del lotto (il media non viene scaricato)."
                          : "Link generico: verrà passato all'AI come materiale del lotto."}
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Field label="Nome del lotto" htmlFor="title" hint={`Massimo ${LIMITS.titleMaxChars} caratteri.`}>
              <Input
                id="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={LIMITS.titleMaxChars}
                disabled={busy}
              />
            </Field>
          </div>

          <div>
            <h2 className="text-sm font-semibold">2. Livello di trasformazione</h2>
            <p className="mt-0.5 text-xs text-muted">
              Più il livello è forte, più le varianti sono diverse tra loro.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Livello di trasformazione">
              {(Object.keys(TRANSFORMATION_LEVELS) as Level[]).map((key) => {
                const spec = TRANSFORMATION_LEVELS[key];
                const active = level === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={busy}
                    onClick={() => setLevel(key)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
                      active ? "border-brand bg-brand-soft" : "border-line bg-surface hover:bg-elevated",
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-sm font-medium">{spec.label}</span>
                      {active ? <Check className="h-4 w-4 text-brand" /> : null}
                    </span>
                    <span className="mt-1 block text-[11px] leading-snug text-muted">{spec.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold">3. Numero di varianti</h2>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Numero di varianti">
              {counts.map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={variantCount === count}
                  disabled={busy}
                  onClick={() => setVariantCount(count)}
                  className={cn(
                    "h-11 min-w-[72px] rounded-xl border px-4 text-sm font-medium transition-colors",
                    variantCount === count
                      ? "border-brand bg-brand-soft"
                      : "border-line bg-surface text-muted hover:text-fg",
                  )}
                >
                  {count}
                </button>
              ))}
              <span className="inline-flex h-11 items-center gap-2 rounded-xl border border-dashed border-line px-4 text-xs text-muted">
                20 · non attivo in v1
                <Info className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">
              Massimo {LIMITS.maxVariantsPerBatch} varianti per lotto.
            </p>
          </div>

          {error ? (
            <p className="rounded-lg border border-danger/40 bg-danger/10 p-3 text-xs font-medium text-danger" role="alert">
              {error}
            </p>
          ) : null}

          {progress !== null ? (
            <div className="space-y-2 rounded-xl border border-line bg-elevated p-3">
              <div className="flex justify-between text-xs text-muted">
                <span>{progress < 100 ? "Caricamento della fonte" : "Generazione in corso"}</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} label="Caricamento della fonte" />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="accent" size="lg" onClick={() => void submit()} loading={busy} disabled={!canSubmit}>
              Avvia la generazione
            </Button>
            <Button variant="ghost" onClick={() => navigate("/app")} disabled={busy}>
              Annulla
            </Button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Cosa ottieni</h2>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              <li>· Varianti 9:16, H.264/AAC, pronte per Instagram.</li>
              <li>· Parametri salvati e riproducibili per ogni versione.</li>
              <li>· Miniatura, anteprima e download in MP4.</li>
              <li>· Didascalie suggerite, poi modificabili.</li>
            </ul>
            <div className="mt-4 rounded-xl border border-line bg-elevated p-3 text-xs text-muted">
              <p className="font-medium text-fg">Dopo la generazione</p>
              <p className="mt-1">
                Scegli 1–{LIMITS.maxVariantsPerBatch} varianti, imposta gli slot e conferma. Solo allora i post entrano
                in coda.
              </p>
            </div>
          </Card>

          <Card className="p-5 text-xs text-muted">
            <p className="text-sm font-semibold text-fg">Retention</p>
            <p className="mt-1">
              L'originale e le varianti non selezionate vengono rimossi dopo {LIMITS.retentionDays} giorni. Scarica ciò
              che vuoi tenere.
            </p>
            <p className="mt-3 text-sm font-semibold text-fg">Nessuna conversione automatica</p>
            <p className="mt-1">
              I Reel di prova restano di prova: la graduazione ai follower è solo manuale, nell'app Instagram.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
