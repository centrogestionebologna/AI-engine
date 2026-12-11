import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  CircleAlert,
  Download,
  EyeOff,
  Instagram,
  Loader2,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  buildSlots,
  LIMITS,
  sourceKindLabel,
  retentionDeadline,
  slotInputValue,
  suggestCaption,
  TRANSFORMATION_LEVELS,
  validateSlots,
} from "@app/shared";
import { api } from "../lib/api";
import { useBatch, useIgAccount, usePosts, usePreviewUrls, useSnapshots } from "../lib/queries";
import { useBatchSync } from "../lib/realtime";
import { errorMessage, formatDateTime, formatDuration, minutesFromNow } from "../lib/utils";
import { VariantCard } from "../components/variant-card";
import { RankingTable } from "../components/ranking-table";
import { BatchStatusBadge, PostStatusBadge } from "../components/status-badge";
import { Alert, Badge, Button, Card, Progress, Skeleton, Textarea } from "../components/ui";
import { Modal } from "../components/ui/modal";
import { useToast } from "../components/ui/toast";

export function BatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error } = useBatch(id);
  const { data: posts } = usePosts(id);
  const { data: igAccount } = useIgAccount();
  const previews = usePreviewUrls(id, data?.variants);
  const queryClient = useQueryClient();
  const toast = useToast();

  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hydratedFor, setHydratedFor] = useState<string | null>(null);
  const [startAt, setStartAt] = useState(() => slotInputValue(minutesFromNow(60).toISOString()));
  const [slots, setSlots] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [understood, setUnderstood] = useState(false);

  const batch = data?.batch;
  const variants = data?.variants ?? [];
  const readyVariants = variants.filter((variant) => variant.status === "ready");
  const scheduledPosts = (posts ?? []).filter((post) => post.status !== "cancelled");
  const publishedPosts = scheduledPosts.filter((post) => post.status === "published");
  const postIds = useMemo(() => scheduledPosts.map((post) => post.id), [scheduledPosts]);
  const snapshots = useSnapshots(postIds);
  // Il telefono e il computer vedono lo stesso lotto in tempo reale.
  useBatchSync(id);

  useEffect(() => {
    if (!batch || variants.length === 0) return;
    // Variants arrive one at a time: fill the caption of every new variant.
    setCaptions((current) => {
      const next = { ...current };
      let changed = false;
      for (const variant of variants) {
        if (!(variant.id in next)) {
          next[variant.id] = variant.caption || suggestCaption(batch.title, variant.index, batch.level);
          changed = true;
        }
      }
      return changed ? next : current;
    });
    if (hydratedFor !== batch.id) {
      setSelected(new Set(variants.filter((variant) => variant.selected && variant.status === "ready").map((v) => v.id)));
      setHydratedFor(batch.id);
    }
  }, [batch, variants, hydratedFor]);

  const selectedKey = useMemo(() => [...selected].sort().join(","), [selected]);

  useEffect(() => {
    if (selected.size === 0) {
      setSlots([]);
      return;
    }
    const start = new Date(startAt);
    if (Number.isNaN(start.getTime())) return;
    setSlots(buildSlots({ start, count: selected.size }).map((date) => date.toISOString()));
  }, [selectedKey, startAt, selected.size]);

  const slotCheck = useMemo(() => (slots.length > 0 ? validateSlots(slots) : { ok: false, errors: [] }), [slots]);
  const allCaptionsOk = [...selected].every((variantId) => (captions[variantId] ?? "").trim().length > 0);
  const canConfirm =
    selected.size > 0 && slotCheck.ok && allCaptionsOk && Boolean(igAccount) && !confirmed && scheduledPosts.length === 0;

  const toggle = (variantId: string, checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(variantId);
      else next.delete(variantId);
      return next;
    });
    void api.updateVariant(id as string, variantId, { selected: checked }).catch(() => undefined);
  };

  const persistCaption = (variantId: string, value: string) => {
    void api.updateVariant(id as string, variantId, { caption: value }).catch(() => undefined);
  };

  const download = async (variantId: string, index: number) => {
    try {
      await api.downloadVariant(id as string, variantId, index);
    } catch (caught) {
      toast.push({ title: "Download non riuscito", description: errorMessage(caught), tone: "error" });
    }
  };

  const startInstagram = async () => {
    try {
      await api.startInstagramAuth();
    } catch (caught) {
      toast.push({ title: "Collegamento non riuscito", description: errorMessage(caught), tone: "error" });
    }
  };

  const confirmSchedule = async () => {
    const entries = [...selected].map((variantId, index) => ({
      variantId,
      caption: captions[variantId] ?? "",
      scheduledAt: slots[index],
    }));
    setBusy(true);
    try {
      await api.confirmSchedule(id as string, entries);
      setConfirmOpen(false);
      setConfirmed(true);
      await queryClient.invalidateQueries({ queryKey: ["posts"] });
      await queryClient.invalidateQueries({ queryKey: ["batch", id] });
      toast.push({
        title: "Programmazione confermata",
        description: `${entries.length} post in coda. Nessuna conversione automatica dei Reel.`,
        tone: "success",
      });
    } catch (caught) {
      toast.push({ title: "Conferma non riuscita", description: errorMessage(caught), tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  const cancelSchedule = async () => {
    setBusy(true);
    try {
      await api.cancelSchedule(id as string);
      setCancelOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["posts"] });
      await queryClient.invalidateQueries({ queryKey: ["batch", id] });
      toast.push({ title: "Post in coda annullati", tone: "success" });
    } catch (caught) {
      toast.push({ title: "Annullamento non riuscito", description: errorMessage(caught), tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="aspect-[9/16] w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !batch) {
    return (
      <Card className="p-6">
        <h1 className="text-lg font-semibold">Lotto non trovato</h1>
        <p className="mt-1 text-sm text-muted">
          Il lotto non esiste o non è tuo. {error ? errorMessage(error) : ""}
        </p>
        <Link to="/app" className="mt-4 inline-block text-sm underline underline-offset-2">
          Torna alla dashboard
        </Link>
      </Card>
    );
  }

  const generating = batch.status === "generating" || batch.status === "queued" || batch.status === "uploading";
  const progress = batch.variantCount > 0 ? (readyVariants.length / batch.variantCount) * 100 : 0;
  const level = TRANSFORMATION_LEVELS[batch.level];

  return (
    <div className="space-y-6">
      <div>
        <Link to="/app" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg">
          <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold sm:text-3xl">{batch.title}</h1>
              <BatchStatusBadge status={batch.status} />
            </div>
            <p className="mt-1 text-sm text-muted">
              Creato {formatDateTime(batch.createdAt)} · {batch.variantCount} varianti · livello {level.label.toLowerCase()} ·
              {sourceKindLabel(batch.sourceKind)} {formatDuration(batch.sourceVideo.duration)} · {batch.sourceVideo.width}×{batch.sourceVideo.height}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              Pulizia automatica dopo {LIMITS.retentionDays} giorni ({formatDateTime(retentionDeadline(batch.createdAt))}).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="neutral">
              <EyeOff className="h-3 w-3" /> Solo non-follower
            </Badge>
            <Badge tone="neutral">
              <ShieldCheck className="h-3 w-3" /> Graduazione manuale
            </Badge>
          </div>
        </div>
      </div>

      {batch.error ? (
        <Alert tone="danger" title="Generazione con problemi">
          {batch.error}
        </Alert>
      ) : null}

      {batch.aiBrief ? (
        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold">Brief AI</p>
            {(batch.aiProviders ?? []).map((provider) => (
              <Badge key={provider} tone="brand">
                {provider}
              </Badge>
            ))}
          </div>
          <p className="mt-1 text-sm text-muted">{batch.aiBrief}</p>
        </Card>
      ) : null}

      {!igAccount ? (
        <Alert
          tone="warn"
          title="Collega Instagram per programmare"
          action={
            <Button size="sm" onClick={() => void startInstagram()}>
              <Instagram className="h-3.5 w-3.5" /> Collega
            </Button>
          }
        >
          Serve un account Business o Creator. Puoi generare e scaricare le varianti anche senza collegarlo, ma non
          possiamo metterle in coda.
        </Alert>
      ) : null}

      {generating ? (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-brand" />
              <p className="text-sm font-medium">
                Versioni generate {readyVariants.length}/{batch.variantCount}
              </p>
            </div>
            <p className="text-xs text-muted">Circa 2 minuti per 10 varianti. Puoi lasciare la pagina aperta.</p>
          </div>
          <div className="mt-3">
            <Progress value={progress} label={`Versioni generate ${readyVariants.length} su ${batch.variantCount}`} />
          </div>
        </Card>
      ) : null}

      <section aria-labelledby="varianti">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="varianti" className="text-lg font-semibold">Varianti</h2>
            <p className="text-xs text-muted">
              Guarda l'anteprima, modifica la didascalia e scegli da 1 a {LIMITS.maxVariantsPerBatch} varianti.
            </p>
          </div>
          {readyVariants.length > 0 && scheduledPosts.length === 0 ? (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const next = new Set(readyVariants.map((variant) => variant.id));
                  setSelected(next);
                  readyVariants.forEach((variant) => {
                    if (!selected.has(variant.id)) void api.updateVariant(batch.id, variant.id, { selected: true });
                  });
                }}
              >
                Seleziona tutte
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelected(new Set());
                  selected.forEach((variantId) => void api.updateVariant(batch.id, variantId, { selected: false }));
                }}
              >
                Pulisci
              </Button>
            </div>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {variants.length === 0
            ? Array.from({ length: batch.variantCount }).map((_, index) => (
                <Skeleton key={index} className="aspect-[9/16] w-full" />
              ))
            : variants.map((variant) => (
                <VariantCard
                  key={variant.id}
                  variant={variant}
                  videoUrl={previews.data?.[variant.id]?.videoUrl ?? null}
                  thumbUrl={previews.data?.[variant.id]?.thumbUrl ?? null}
                  selected={selected.has(variant.id)}
                  caption={captions[variant.id] ?? ""}
                  level={batch.level}
                  batchTitle={batch.title}
                  editable={scheduledPosts.length === 0 && variant.status === "ready"}
                  onToggle={(checked) => toggle(variant.id, checked)}
                  onCaptionChange={(value) => setCaptions((current) => ({ ...current, [variant.id]: value }))}
                  onCaptionPersist={(value) => persistCaption(variant.id, value)}
                  onDownload={() => void download(variant.id, variant.index)}
                />
              ))}
        </div>
      </section>

      {scheduledPosts.length > 0 ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-base font-semibold">Coda di pubblicazione</h2>
              <p className="text-xs text-muted">
                {publishedPosts.length} di {scheduledPosts.length} pubblicati come Reel di prova.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => void queryClient.invalidateQueries({ queryKey: ["posts"] })}>
                Aggiorna
              </Button>
              {scheduledPosts.some((post) => post.status === "scheduled") ? (
                <Button variant="ghost" size="sm" onClick={() => setCancelOpen(true)}>
                  <Trash2 className="h-3.5 w-3.5" /> Annulla in coda
                </Button>
              ) : null}
            </div>
          </div>
          <ul className="divide-y divide-line">
            {scheduledPosts.map((post) => (
              <li key={post.id} className="flex flex-wrap items-start gap-3 px-5 py-3.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-elevated text-xs font-semibold">
                  V{String(post.variantIndex + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{formatDateTime(post.scheduledAt)}</p>
                    <PostStatusBadge status={post.status} />
                  </div>
                  <p className="mt-0.5 line-clamp-2 max-w-2xl text-xs text-muted">{post.caption}</p>
                  {post.lastError ? <p className="mt-1 text-[11px] text-danger">{post.lastError}</p> : null}
                </div>
                {post.publishedAt ? (
                  <span className="text-[11px] text-muted">pubblicato {formatDateTime(post.publishedAt)}</span>
                ) : (
                  <span className="text-[11px] text-muted">in attesa dello slot</span>
                )}
              </li>
            ))}
          </ul>
          {confirmed ? (
            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              Conferma registrata. Nessun Reel verrà convertito automaticamente per i follower: la graduazione resta
              manuale nell'app Instagram.
            </p>
          ) : null}
        </Card>
      ) : readyVariants.length > 0 ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-base font-semibold">Programmazione</h2>
              <p className="text-xs text-muted">
                Scegli l'inizio. Proponiamo uno slot ogni ora; puoi modificarli dentro i limiti.
              </p>
            </div>
            <Badge tone="brand">{selected.size} selezionate</Badge>
          </div>

          <div className="space-y-5 p-5">
            <div className="grid gap-3 sm:grid-cols-[220px_1fr] sm:items-end">
              <div className="space-y-1.5">
                <label htmlFor="start-at" className="text-sm font-medium">
                  Primo slot
                </label>
                <input
                  id="start-at"
                  type="datetime-local"
                  value={startAt}
                  onChange={(event) => setStartAt(event.target.value)}
                  className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm"
                />
              </div>
              <p className="text-xs text-muted">
                Il primo invio parte almeno {10} minuti dopo l'ora attuale. Massimo 1 all'ora e 10 ogni 24 ore.
              </p>
            </div>

            {selected.size === 0 ? (
              <p className="rounded-xl border border-dashed border-line p-5 text-center text-sm text-muted">
                Seleziona almeno una variante dalla griglia qui sopra.
              </p>
            ) : (
              <div className="space-y-2">
                {[...selected].map((variantId, index) => {
                  const variant = variants.find((item) => item.id === variantId);
                  return (
                    <div
                      key={variantId}
                      className="grid gap-2 rounded-xl border border-line bg-elevated/40 p-3 sm:grid-cols-[80px_200px_1fr] sm:items-start"
                    >
                      <p className="text-xs font-semibold">V{String((variant?.index ?? index) + 1).padStart(2, "0")}</p>
                      <input
                        type="datetime-local"
                        aria-label={`Orario della variante ${index + 1}`}
                        value={slotInputValue(slots[index] ?? "")}
                        onChange={(event) => {
                          const next = [...slots];
                          const date = new Date(event.target.value);
                          if (!Number.isNaN(date.getTime())) {
                            next[index] = date.toISOString();
                            setSlots(next);
                          }
                        }}
                        className="h-10 w-full rounded-lg border border-line bg-surface px-2.5 text-xs"
                      />
                      <div>
                        <Textarea
                          aria-label={`Didascalia per la variante ${index + 1} nella conferma`}
                          value={captions[variantId] ?? ""}
                          onChange={(event) =>
                            setCaptions((current) => ({ ...current, [variantId]: event.target.value }))
                          }
                          onBlur={(event) => persistCaption(variantId, event.target.value)}
                          rows={3}
                          className="text-xs"
                        />
                        <div className="mt-1 flex items-center justify-between">
                          <button
                            type="button"
                            className="text-[11px] text-muted hover:text-fg"
                            onClick={() => {
                              const next = suggestCaption(batch.title, variant?.index ?? index, batch.level);
                              setCaptions((current) => ({ ...current, [variantId]: next }));
                            }}
                          >
                            Suggerisci variazione
                          </button>
                          <span className="text-[10px] text-muted">{(captions[variantId] ?? "").length}/2200</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {slotCheck.errors.length > 0 ? (
              <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger" role="alert">
                <p className="flex items-center gap-1.5 font-medium">
                  <CircleAlert className="h-3.5 w-3.5" /> Controlla gli slot
                </p>
                <ul className="mt-1 list-disc pl-4">
                  {slotCheck.errors.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {!allCaptionsOk && selected.size > 0 ? (
              <p className="text-xs text-danger">Ogni variante scelta deve avere una didascalia.</p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="max-w-lg text-xs text-muted">
                <CalendarClock className="mr-1 inline h-3.5 w-3.5" />
                Una sola conferma autorizza tutti gli invii elencati. Non pubblichiamo nulla prima.
              </p>
              <Button
                variant="accent"
                size="lg"
                onClick={() => {
                  setUnderstood(false);
                  setConfirmOpen(true);
                }}
                disabled={!canConfirm}
              >
                <Send className="h-4 w-4" /> Rivedi e conferma
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      {publishedPosts.length > 0 ? (
        <section aria-labelledby="classifica">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="classifica" className="text-lg font-semibold">Classifica</h2>
              <p className="text-xs text-muted">Aggiornata dalle metriche disponibili per ogni Reel di prova.</p>
            </div>
            <BarChart3 className="h-4 w-4 text-muted" />
          </div>
          <Card className="mt-3 p-4">
            <RankingTable
              posts={scheduledPosts}
              snapshots={snapshots.data ?? {}}
              showBatch
            />
          </Card>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => void download(readyVariants[0]?.id ?? "", 0)} disabled={readyVariants.length === 0}>
          <Download className="h-3.5 w-3.5" /> Scarica la prima variante
        </Button>
        <Link
          to="/app/analisi"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm text-muted hover:bg-elevated hover:text-fg"
        >
          Analisi di tutti i lotti
        </Link>
      </div>

      <Modal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Conferma la programmazione"
        description="Controlla varianti, orari e didascalie. Da qui in poi i post sono in coda."
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={busy}>
              Torna indietro
            </Button>
            <Button
              variant="accent"
              onClick={() => void confirmSchedule()}
              loading={busy}
              disabled={!understood || !canConfirm}
            >
              Confermo la programmazione
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-elevated/50 p-3 text-xs text-muted">
            <p className="font-medium text-fg">Account Instagram</p>
            <p className="mt-0.5">
              {igAccount ? `@${igAccount.username} · token valido fino al ${formatDateTime(igAccount.expiresAt)}` : "Nessun account collegato"}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2 pr-3 font-medium">Variante</th>
                  <th className="py-2 pr-3 font-medium">Slot</th>
                  <th className="py-2 font-medium">Didascalia</th>
                </tr>
              </thead>
              <tbody>
                {[...selected].map((variantId, index) => {
                  const variant = variants.find((item) => item.id === variantId);
                  return (
                    <tr key={variantId} className="border-b border-line/60 align-top">
                      <td className="py-2 pr-3 font-semibold">V{String((variant?.index ?? index) + 1).padStart(2, "0")}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDateTime(slots[index])}</td>
                      <td className="py-2 text-muted">
                        <span className="line-clamp-3">{captions[variantId]}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="space-y-1.5 text-xs text-muted">
            <li>· Nessuna conversione automatica in Reel per i follower.</li>
            <li>· Massimo 1 invio all'ora e 10 ogni 24 ore per account.</li>
            <li>· Se un invio non riesce, il post resta in coda e ricevi un avviso.</li>
            <li>· Puoi annullare i post ancora in coda.</li>
          </ul>
          <label className="flex items-start gap-2 rounded-xl border border-line p-3 text-xs">
            <input
              type="checkbox"
              checked={understood}
              onChange={(event) => setUnderstood(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-accent"
            />
            <span>
              Ho rivisto varianti, slot e didascalie. Autorizzo l'invio programmato di questi {selected.size} Reel di
              prova su @{igAccount?.username ?? "account"}.
            </span>
          </label>
        </div>
      </Modal>

      <Modal
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Annullare i post in coda?"
        description="I post non ancora pubblicati vengono annullati. I Reel già pubblicati restano su Instagram."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelOpen(false)} disabled={busy}>
              No, lascia in coda
            </Button>
            <Button variant="danger" onClick={() => void cancelSchedule()} loading={busy}>
              Annulla i post in coda
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          Questa azione non cancella le varianti: restano scaricabili. Potrai programmare di nuovo il lotto in un
          secondo momento.
        </p>
      </Modal>

    </div>
  );
}
