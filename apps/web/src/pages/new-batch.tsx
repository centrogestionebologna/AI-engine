import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Info } from "lucide-react";
import {
  LIMITS,
  TRANSFORMATION_LEVELS,
  batchInputSchema,
  suggestTitle,
  type Level,
} from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { clearPendingVideo, getPendingVideo } from "../lib/pending";
import { useAuth } from "../lib/auth";
import { useProfile } from "../lib/queries";
import { cn, errorMessage } from "../lib/utils";
import { VideoDropzone, type SelectedVideo } from "../components/video-dropzone";
import { Alert, Button, Card, Field, Input, Progress } from "../components/ui";
import { useToast } from "../components/ui/toast";

const counts = [3, 5, 10] as const;

export function NewBatchPage() {
  const pending = getPendingVideo();
  const [video, setVideo] = useState<SelectedVideo | null>(
    pending ? { file: pending.file, meta: pending.meta } : null,
  );
  const [title, setTitle] = useState(() => suggestTitle(1));
  const [level, setLevel] = useState<Level>("medium");
  const [variantCount, setVariantCount] = useState<number>(10);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const { data: profile } = useProfile();

  const remaining = useMemo(() => {
    if (!profile) return LIMITS.defaultMonthlyVariants;
    return Math.max(profile.usage.variantsLimit - profile.usage.variantsGenerated, 0);
  }, [profile]);

  const tooMany = variantCount > remaining;
  const busy = progress !== null;

  const submit = async () => {
    setError(null);
    if (!video) {
      setError("Scegli prima un video MP4 o MOV.");
      return;
    }
    const parsed = batchInputSchema.safeParse({
      title,
      level,
      variantCount,
      sourceVideo: {
        fileName: video.file.name,
        duration: video.meta.duration,
        width: video.meta.width,
        height: video.meta.height,
        size: video.file.size,
        mime: video.file.type || "video/mp4",
        r2Key: "pending",
      },
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Controlla i dati del lotto.");
      return;
    }
    if (tooMany) {
      setError("La quota del piano non basta per questo numero di varianti.");
      return;
    }
    setProgress(0);
    try {
      const batchId = await api.createBatch(
        { file: video.file, meta: video.meta, title, level, variantCount },
        (percent) => setProgress(percent),
      );
      clearPendingVideo();
      await queryClient.invalidateQueries({ queryKey: ["batches"] });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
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
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Da un video a 10 varianti</h1>
        <p className="mt-1 text-sm text-muted">
          Carica il girato, scegli il livello di trasformazione e quante varianti vuoi. Puoi rivedere e cambiare tutto
          prima della conferma finale.
        </p>
      </div>

      {!user ? null : tooMany ? (
        <Alert tone="warn" title="Quota insufficiente">
          Hai {remaining} varianti disponibili questo mese. Riduci il numero o passa a un piano superiore.
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="space-y-5 p-5">
          <div>
            <h2 className="text-sm font-semibold">1. Video</h2>
            <p className="mt-0.5 text-xs text-muted">Solo file tuoi, MP4 o MOV, massimo {LIMITS.maxDurationSeconds} s.</p>
            <div className="mt-3">
              <VideoDropzone value={video} onChange={setVideo} disabled={busy} />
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
              Massimo {LIMITS.maxVariantsPerBatch} per lotto. Restano {remaining} varianti nel piano.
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
                <span>{progress < 100 ? "Caricamento del video" : "Generazione in corso"}</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} label="Caricamento del video" />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="accent" size="lg" onClick={() => void submit()} loading={busy} disabled={!video}>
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
