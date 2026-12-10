import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  Link2,
  Link2Off,
  MoreVertical,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  Workflow as WorkflowIcon,
  X,
} from "lucide-react";
import { LIMITS, TRANSFORMATION_LEVELS, validateVideoFile, validateVideoMeta, type Level } from "@app/shared";
import { api } from "../lib/api";
import { apiBaseUrl, isFirebaseConfigured } from "../lib/config";
import { useIgAccount } from "../lib/queries";
import {
  categoryLabels,
  categoryOrder,
  createDefaultWorkflow,
  loadWorkflow,
  makeNode,
  providerById,
  providers,
  saveWorkflow,
  type ProviderDefinition,
  type ProviderId,
  type Workflow,
  type WorkflowNode,
} from "../lib/workflow";
import { cn, errorMessage, readVideoMeta } from "../lib/utils";
import { Badge, Button, Card, Field, Input, Progress, Select, buttonClasses } from "../components/ui";
import { Modal } from "../components/ui/modal";
import { useToast } from "../components/ui/toast";

type StatusTone = "success" | "warn" | "danger" | "neutral" | "brand";

interface NodeStatus {
  label: string;
  tone: StatusTone;
  blocking: boolean;
  hint: string;
}

interface Readiness {
  firebase: boolean;
  backend: boolean;
  instagram: boolean;
}

function statusFor(node: WorkflowNode, readiness: Readiness): NodeStatus {
  if (node.provider === "video") {
    return { label: "Pronto", tone: "success", blocking: false, hint: "Il primo nodo della catena." };
  }
  if (node.provider === "firebase") {
    return readiness.firebase
      ? { label: "Pronto", tone: "success", blocking: false, hint: "Sessione anonima e database disponibili." }
      : { label: "Da configurare", tone: "danger", blocking: true, hint: "Mancano le variabili Firebase." };
  }
  if (node.provider === "render") {
    return readiness.backend
      ? { label: "URL impostato", tone: "success", blocking: false, hint: "Il backend è configurato. Apri /health per verificare che risponda." }
      : { label: "Backend mancante", tone: "danger", blocking: true, hint: "Imposta VITE_API_BASE_URL o runtime-config.json." };
  }
  if (node.provider === "instagram") {
    return readiness.instagram
      ? { label: "Collegato", tone: "success", blocking: false, hint: "Account Instagram collegato." }
      : { label: "Da collegare", tone: "danger", blocking: true, hint: "Collega un account Business o Creator." };
  }
  if (node.provider === "cloudflare") {
    return { label: "Online", tone: "success", blocking: false, hint: "La webapp è servita dal Worker." };
  }
  if (node.provider === "metrics") {
    return { label: "Dopo il primo post", tone: "neutral", blocking: false, hint: "I numeri arrivano dopo la pubblicazione." };
  }
  if (node.provider === "supabase" || node.provider === "cron") {
    return node.done
      ? { label: "Configurato", tone: "success", blocking: false, hint: "Passaggi segnati come completati." }
      : { label: "Da configurare", tone: "warn", blocking: false, hint: "Segui le istruzioni e segna il nodo." };
  }
  const definition = providerById[node.provider];
  if (definition.optional) {
    return node.done
      ? { label: "Configurato", tone: "success", blocking: false, hint: "Passaggi segnati come completati." }
      : { label: "Opzionale", tone: "neutral", blocking: false, hint: "Non blocca il workflow di base." };
  }
  return node.done
    ? { label: "Configurato", tone: "success", blocking: false, hint: "Passaggi segnati come completati." }
    : { label: "Da configurare", tone: "warn", blocking: false, hint: "Segui le istruzioni e segna il nodo." };
}

function collectIssues(nodes: WorkflowNode[], readiness: Readiness): string[] {
  const issues: string[] = [];
  if (!nodes.some((node) => node.provider === "video")) issues.push("Manca il nodo Video sorgente.");
  if (!nodes.some((node) => node.provider === "render")) issues.push("Manca il nodo Render FFmpeg.");
  if (!nodes.some((node) => node.provider === "instagram")) issues.push("Manca il nodo Instagram.");
  const off = nodes.filter((node, index) => index > 0 && !node.connected).length;
  if (off > 0) issues.push(`${off} ${off === 1 ? "collegamento è spento" : "collegamenti sono spenti"}: la catena si interrompe.`);
  if (!readiness.firebase) issues.push("Firebase non è configurato: sessione e database non funzionano.");
  if (!readiness.backend) issues.push("Backend Render non impostato: upload, render e pubblicazione non partono.");
  if (nodes.some((node) => node.provider === "instagram") && !readiness.instagram) {
    issues.push("Instagram non è collegato: i Reel non possono essere pubblicati.");
  }
  return issues;
}

function hasAutomaticCheck(provider: ProviderId): boolean {
  return (
    provider === "firebase" ||
    provider === "render" ||
    provider === "instagram" ||
    provider === "video" ||
    provider === "cloudflare" ||
    provider === "metrics"
  );
}

function GuideLink({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith("http")) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-brand underline underline-offset-2"
      >
        {children} <ExternalLink className="h-3 w-3" />
      </a>
    );
  }
  return (
    <Link to={href} className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-brand underline underline-offset-2">
      {children}
    </Link>
  );
}

export function WorkflowMapPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [workflow, setWorkflow] = useState<Workflow>(() => loadWorkflow());
  const [selectedId, setSelectedId] = useState<string | null>(() => workflow.nodes[0]?.id ?? null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [addIndex, setAddIndex] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("Reel di prova");
  const [level, setLevel] = useState<Level>("medium");
  const [variants, setVariants] = useState(5);
  const [runError, setRunError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [creating, setCreating] = useState(false);

  const { data: igAccount } = useIgAccount();
  const readiness: Readiness = {
    firebase: isFirebaseConfigured,
    backend: Boolean(apiBaseUrl),
    instagram: igAccount?.status === "connected",
  };

  const selected = useMemo(
    () => workflow.nodes.find((node) => node.id === selectedId) ?? null,
    [workflow.nodes, selectedId],
  );
  const issues = useMemo(() => collectIssues(workflow.nodes, readiness), [workflow.nodes, readiness]);
  const ready = issues.length === 0;

  useEffect(() => {
    if (!menuFor) return;
    const close = () => setMenuFor(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menuFor]);

  const commit = (nodes: WorkflowNode[]) => {
    const copy = nodes.map((node, index) => (index === 0 ? { ...node, connected: true } : node));
    const next: Workflow = { ...workflow, nodes: copy, updatedAt: new Date().toISOString() };
    setWorkflow(next);
    saveWorkflow(next);
    setSavedAt(new Date().toISOString());
  };

  const addProvider = (provider: ProviderId) => {
    const at = addIndex ?? workflow.nodes.length;
    const next = [...workflow.nodes];
    const created = makeNode(provider);
    next.splice(at, 0, created);
    commit(next);
    setSelectedId(created.id);
    setAddIndex(null);
    setSearch("");
  };

  const removeNode = (id: string) => {
    const index = workflow.nodes.findIndex((node) => node.id === id);
    const next = workflow.nodes.filter((node) => node.id !== id);
    commit(next);
    if (selectedId === id) setSelectedId(next[Math.min(index, next.length - 1)]?.id ?? null);
    setMenuFor(null);
  };

  const toggleConnected = (id: string) => {
    commit(workflow.nodes.map((node) => (node.id === id ? { ...node, connected: !node.connected } : node)));
  };

  const toggleDone = (id: string) => {
    commit(workflow.nodes.map((node) => (node.id === id ? { ...node, done: !node.done } : node)));
  };

  const moveNode = (id: string, direction: -1 | 1) => {
    const index = workflow.nodes.findIndex((node) => node.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= workflow.nodes.length) return;
    const next = [...workflow.nodes];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    commit(next);
  };

  const resetWorkflow = () => {
    if (!window.confirm("Riportare il workflow alla catena iniziale? Le modifiche locali vanno perse.")) return;
    const next = createDefaultWorkflow();
    setWorkflow(next);
    saveWorkflow(next);
    setSelectedId(next.nodes[0]?.id ?? null);
    setSavedAt(new Date().toISOString());
  };

  const connectInstagram = async () => {
    setConnecting(true);
    try {
      await api.startInstagramAuth();
    } catch (caught) {
      toast.push({ title: "Collegamento non riuscito", description: errorMessage(caught), tone: "error" });
      setConnecting(false);
    }
  };

  const startRun = () => {
    if (!ready) {
      setVerifyOpen(true);
      return;
    }
    setRunOpen(true);
  };

  const runWorkflow = async () => {
    if (!file) {
      setRunError("Scegli un video.");
      return;
    }
    setCreating(true);
    setRunError(null);
    setProgress(0);
    try {
      const meta = await readVideoMeta(file);
      const errors = [...validateVideoFile(file), ...validateVideoMeta(meta)];
      if (errors.length > 0) throw new Error(errors[0]);
      const batchId = await api.createBatch(
        { file, meta, title: title.trim() || "Reel di prova", level, variantCount: variants },
        setProgress,
      );
      toast.push({ title: "Workflow avviato", description: "Il backend sta generando le varianti.", tone: "success" });
      setRunOpen(false);
      navigate(`/app/lotti/${batchId}`);
    } catch (caught) {
      setRunError(errorMessage(caught));
      setCreating(false);
    }
  };

  const filteredProviders = providers.filter((provider) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return `${provider.name} ${provider.action} ${provider.description}`.toLowerCase().includes(query);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Workflow</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl lg:text-4xl">Costruisci il tuo motore</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Aggiungi AI e servizi, collegali in sequenza e ottieni il prodotto finale. Tutto da questa schermata.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setVerifyOpen(true)}>
            <CheckCircle2 className="h-4 w-4" /> Verifica
          </Button>
          <Button variant="accent" onClick={startRun}>
            <Play className="h-4 w-4" /> Esegui
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge tone={readiness.firebase ? "success" : "warn"}>Firebase {readiness.firebase ? "pronto" : "da configurare"}</Badge>
        <Badge tone={readiness.backend ? "success" : "warn"}>Backend {readiness.backend ? "pronto" : "da impostare"}</Badge>
        <Badge tone={readiness.instagram ? "success" : "warn"}>
          Instagram {readiness.instagram ? "collegato" : "da collegare"}
        </Badge>
        <span className="inline-flex items-center gap-1.5 text-muted sm:ml-auto">
          <RefreshCw className="h-3 w-3" />
          {savedAt ? `Salvato ${new Date(savedAt).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}` : "Salvataggio automatico"}
        </span>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="relative overflow-hidden rounded-3xl border border-line bg-surface">
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              backgroundImage: "radial-gradient(rgb(var(--line)) 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between gap-2 border-b border-line bg-surface/90 px-5 py-3 backdrop-blur">
            <div className="flex min-w-0 items-center gap-2">
              <WorkflowIcon className="h-4 w-4 shrink-0 text-muted" />
              <input
                aria-label="Nome del workflow"
                value={workflow.name}
                onChange={(event) => {
                  const next = { ...workflow, name: event.target.value };
                  setWorkflow(next);
                  saveWorkflow(next);
                }}
                className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-sm font-semibold focus:outline-none"
              />
            </div>
            <Badge tone="neutral">{workflow.nodes.length} passi</Badge>
          </div>

          <div className="relative mx-auto w-full max-w-2xl px-4 py-8 sm:px-8">
            {workflow.nodes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
                <p className="text-sm font-medium">Il workflow è vuoto</p>
                <p className="mt-1 text-xs text-muted">Aggiungi il primo elemento: di solito è il video sorgente.</p>
                <Button variant="accent" className="mt-4" onClick={() => setAddIndex(0)}>
                  <Plus className="h-4 w-4" /> Aggiungi il primo elemento
                </Button>
              </div>
            ) : null}

            {workflow.nodes.map((node, index) => {
              const definition = providerById[node.provider];
              const status = statusFor(node, readiness);
              const Icon = definition.icon;
              return (
                <div key={node.id}>
                  {index > 0 ? (
                    <div className="relative flex h-20 items-center justify-center">
                      <div
                        className={cn(
                          "absolute inset-y-0 left-1/2 w-px -translate-x-1/2",
                          node.connected ? "bg-line" : "border-l border-dashed border-line",
                        )}
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        onClick={() => toggleConnected(node.id)}
                        aria-label={node.connected ? "Scollega questo passo" : "Collega questo passo"}
                        title={node.connected ? "Scollega" : "Collega"}
                        className={cn(
                          "relative z-10 flex h-9 w-9 items-center justify-center rounded-full border bg-surface shadow-soft",
                          node.connected ? "border-brand/40 text-brand" : "border-line text-muted",
                        )}
                      >
                        {node.connected ? <Link2 className="h-4 w-4" /> : <Link2Off className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddIndex(index)}
                        aria-label="Aggiungi un elemento prima di questo passo"
                        title="Aggiungi qui"
                        className="absolute left-1/2 z-10 ml-6 flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-line bg-surface text-muted hover:border-brand hover:text-brand"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  ) : null}

                  <article
                    className={cn(
                      "relative rounded-2xl border bg-surface p-4 shadow-soft transition-colors",
                      selectedId === node.id ? "border-brand ring-2 ring-brand/20" : "border-line",
                      !node.connected ? "opacity-60" : "",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", definition.accent)}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSelectedId(node.id)}>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                          {index + 1} · {categoryLabels[definition.category]}
                        </span>
                        <span className="mt-0.5 block text-sm font-semibold leading-snug">{definition.name}</span>
                        <span className="block text-xs text-muted">{definition.action}</span>
                      </button>
                      <div className="relative shrink-0">
                        <button
                            type="button"
                            aria-label={`Azioni per ${definition.name}`}
                            aria-expanded={menuFor === node.id}
                            onClick={(event) => {
                              event.stopPropagation();
                              setMenuFor(menuFor === node.id ? null : node.id);
                            }}
                            className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-fg"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          {menuFor === node.id ? (
                            <div
                              className="absolute right-0 top-9 z-20 w-48 rounded-xl border border-line bg-surface p-1 shadow-lift"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-elevated"
                                onClick={() => {
                                  setSelectedId(node.id);
                                  setMenuFor(null);
                                }}
                              >
                                <Settings2 className="h-3.5 w-3.5" /> Istruzioni
                              </button>
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-elevated"
                                onClick={() => {
                                  toggleConnected(node.id);
                                  setMenuFor(null);
                                }}
                                disabled={index === 0}
                              >
                                {node.connected ? <Link2Off className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                                {node.connected ? "Scollega" : "Collega"}
                              </button>
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-elevated disabled:opacity-40"
                                onClick={() => {
                                  moveNode(node.id, -1);
                                  setMenuFor(null);
                                }}
                                disabled={index === 0}
                              >
                                <ArrowUp className="h-3.5 w-3.5" /> Sposta su
                              </button>
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-elevated disabled:opacity-40"
                                onClick={() => {
                                  moveNode(node.id, 1);
                                  setMenuFor(null);
                                }}
                                disabled={index === workflow.nodes.length - 1}
                              >
                                <ArrowDown className="h-3.5 w-3.5" /> Sposta giù
                              </button>
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-danger hover:bg-danger/10"
                                onClick={() => removeNode(node.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Rimuovi
                              </button>
                            </div>
                          ) : null}
                        </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      {!node.connected ? <span className="text-[10px] text-muted">Collegamento spento</span> : null}
                    </div>
                    <p className="mt-2 text-xs text-muted">{status.hint}</p>
                  </article>
                </div>
              );
            })}

            <div className="relative mt-2 flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setAddIndex(workflow.nodes.length)}
                className="inline-flex items-center gap-2 rounded-full border border-dashed border-line bg-surface px-4 py-2 text-xs font-medium text-muted hover:border-brand hover:text-brand"
              >
                <Plus className="h-3.5 w-3.5" /> Aggiungi un passo
              </button>
            </div>
          </div>
        </section>

        <aside id="node-details" className="space-y-4 lg:sticky lg:top-20">
          {selected ? (
            <NodeDetails
              node={selected}
              definition={providerById[selected.provider]}
              status={statusFor(selected, readiness)}
              index={workflow.nodes.findIndex((node) => node.id === selected.id)}
              total={workflow.nodes.length}
              connecting={connecting}
              onConnectInstagram={() => void connectInstagram()}
              onToggleDone={() => toggleDone(selected.id)}
              onToggleConnected={() => toggleConnected(selected.id)}
              onMove={(direction) => moveNode(selected.id, direction)}
              onRemove={() => removeNode(selected.id)}
            />
          ) : (
            <Card className="p-5">
              <h2 className="text-sm font-semibold">Il workflow</h2>
              <p className="mt-2 text-xs text-muted">
                Seleziona un elemento sulla mappa per vedere le istruzioni. I collegamenti spenti interrompono la catena.
              </p>
              <div className="mt-4 space-y-2">
                <Button variant="accent" className="w-full" onClick={startRun}>
                  <Play className="h-4 w-4" /> Esegui il workflow
                </Button>
                <Button variant="outline" className="w-full" onClick={() => setVerifyOpen(true)}>
                  <CheckCircle2 className="h-4 w-4" /> Verifica i collegamenti
                </Button>
                <Button variant="ghost" className="w-full" onClick={resetWorkflow}>
                  <RefreshCw className="h-4 w-4" /> Ripristina il workflow iniziale
                </Button>
              </div>
              <div className="mt-4 border-t border-line pt-3">
                <Link to="/app/mappa-dettaglio" className="text-xs text-muted underline underline-offset-2 hover:text-fg">
                  Vedi la mappa tecnica completa
                </Link>
              </div>
            </Card>
          )}

          <Card className="p-4 text-xs text-muted">
            <p className="font-medium text-fg">Stato del motore</p>
            <ul className="mt-2 space-y-1.5">
              <li className="flex items-center justify-between gap-2">
                <span>Firebase</span>
                <Badge tone={readiness.firebase ? "success" : "warn"}>{readiness.firebase ? "pronto" : "manca"}</Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Backend</span>
                <Badge tone={readiness.backend ? "success" : "warn"}>{readiness.backend ? "pronto" : "manca"}</Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Instagram</span>
                <Badge tone={readiness.instagram ? "success" : "warn"}>{readiness.instagram ? "collegato" : "manca"}</Badge>
              </li>
            </ul>
            <p className="mt-3">
              {issues.length === 0 ? "Il workflow è pronto per partire." : `${issues.length} cose da sistemare prima di eseguire.`}
            </p>
          </Card>
        </aside>
      </div>

      <Modal
        open={addIndex !== null}
        onOpenChange={(open) => {
          if (!open) setAddIndex(null);
        }}
        title="Aggiungi un elemento"
        description="Scegli un ingresso, una AI, un servizio o un'uscita. Il nuovo passo entra dove hai premuto +."
        wide
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cerca ChatGPT, Instagram, Firebase…"
              className="pl-9"
              autoFocus
            />
          </div>

          {categoryOrder.map((category) => {
            const list = filteredProviders.filter((provider) => provider.category === category);
            if (list.length === 0) return null;
            return (
              <section key={category}>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{categoryLabels[category]}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {list.map((provider) => {
                    const Icon = provider.icon;
                    return (
                      <button
                        key={provider.id}
                        type="button"
                        onClick={() => addProvider(provider.id)}
                        className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:border-brand hover:bg-elevated"
                      >
                        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", provider.accent)}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">{provider.name}</span>
                          <span className="block text-xs text-muted">{provider.action}</span>
                        </span>
                        <Plus className="mt-1 h-4 w-4 shrink-0 text-muted" />
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </Modal>

      <Modal
        open={verifyOpen}
        onOpenChange={setVerifyOpen}
        title="Verifica del workflow"
        description="Controlla la catena e i servizi prima di eseguire."
        footer={
          <>
            <Button variant="ghost" onClick={() => setVerifyOpen(false)}>
              Chiudi
            </Button>
            {ready ? (
              <Button
                variant="accent"
                onClick={() => {
                  setVerifyOpen(false);
                  setRunOpen(true);
                }}
              >
                <Play className="h-4 w-4" /> Esegui
              </Button>
            ) : null}
          </>
        }
      >
        {ready ? (
          <div className="flex items-start gap-2 rounded-xl border border-ok/40 bg-ok/10 p-3 text-sm">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
            <p>Il workflow è pronto. Puoi caricare un video e avviare la generazione.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
              <p>Ci sono cose da sistemare. Il workflow non parte finché restano.</p>
            </div>
            <ul className="space-y-2 text-sm">
              {issues.map((issue) => (
                <li key={issue} className="flex items-start gap-2 rounded-lg border border-line p-2.5">
                  <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
                  <span>{issue}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Link to="/app/configurazione" className={buttonClasses("outline", "sm")} onClick={() => setVerifyOpen(false)}>
                <Settings2 className="h-3.5 w-3.5" /> Configurazione
              </Link>
              <Link to="/app/impostazioni" className={buttonClasses("outline", "sm")} onClick={() => setVerifyOpen(false)}>
                <Link2 className="h-3.5 w-3.5" /> Instagram
              </Link>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={runOpen}
        onOpenChange={(open) => {
          if (!open && !creating) setRunOpen(false);
        }}
        title="Esegui il workflow"
        description="Il backend riceve il video, genera le varianti e le prepara per Instagram."
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setRunOpen(false)} disabled={creating}>
              Annulla
            </Button>
            <Button variant="accent" onClick={() => void runWorkflow()} loading={creating}>
              <Play className="h-4 w-4" /> Avvia
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Video sorgente" htmlFor="workflow-video" hint={`MP4 o MOV, massimo ${Math.round(LIMITS.maxVideoBytes / (1024 * 1024))} MB e ${LIMITS.maxDurationSeconds} secondi.`}>
            <input
              id="workflow-video"
              type="file"
              accept="video/mp4,video/quicktime"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium"
            />
          </Field>
          <Field label="Titolo del lotto" htmlFor="workflow-title">
            <Input id="workflow-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Livello di trasformazione" htmlFor="workflow-level">
              <Select id="workflow-level" value={level} onChange={(event) => setLevel(event.target.value as Level)}>
                {Object.entries(TRANSFORMATION_LEVELS).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={`Varianti (3–${LIMITS.maxVariantsPerBatch})`} htmlFor="workflow-variants">
              <Input
                id="workflow-variants"
                type="number"
                min={3}
                max={LIMITS.maxVariantsPerBatch}
                value={variants}
                onChange={(event) => setVariants(Math.max(3, Math.min(LIMITS.maxVariantsPerBatch, Number(event.target.value) || 3)))}
              />
            </Field>
          </div>
          {creating ? <Progress value={progress} label="Caricamento del video" /> : null}
          {runError ? (
            <p className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs font-medium text-danger" role="alert">
              {runError}
            </p>
          ) : null}
          <p className="text-[11px] text-muted">
            Il video va nel bucket privato. La pubblicazione resta manuale: dopo la generazione scegli le varianti e
            confermi gli orari.
          </p>
        </div>
      </Modal>
    </div>
  );
}

function NodeDetails({
  node,
  definition,
  status,
  index,
  total,
  connecting,
  onConnectInstagram,
  onToggleDone,
  onToggleConnected,
  onMove,
  onRemove,
}: {
  node: WorkflowNode;
  definition: ProviderDefinition;
  status: NodeStatus;
  index: number;
  total: number;
  connecting: boolean;
  onConnectInstagram: () => void;
  onToggleDone: () => void;
  onToggleConnected: () => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  const Icon = definition.icon;
  const automatic = hasAutomaticCheck(definition.id);

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line p-5">
        <div className="flex items-start gap-3">
          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", definition.accent)}>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              Passo {index + 1} di {total} · {categoryLabels[definition.category]}
            </p>
            <h2 className="text-lg font-semibold">{definition.name}</h2>
            <p className="text-xs text-muted">{definition.action}</p>
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <p className="mt-3 text-xs text-muted">{definition.description}</p>
      </div>

      <div className="space-y-2 p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Istruzioni guidate</p>
        <ol className="space-y-2">
          {definition.steps.map((step, stepIndex) => (
            <li key={step.title} className="rounded-xl border border-line bg-elevated/30 p-3">
              <div className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-fg text-[10px] font-semibold text-bg">
                  {stepIndex + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold">{step.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{step.body}</p>
                  {step.env ? (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {step.env.map((name) => (
                        <code key={name} className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg">
                          {name}
                        </code>
                      ))}
                    </div>
                  ) : null}
                  {step.link ? <GuideLink href={step.link.href}>{step.link.label}</GuideLink> : null}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-2 border-t border-line p-5">
        {definition.id === "instagram" ? (
          <Button variant="primary" className="w-full" loading={connecting} onClick={onConnectInstagram}>
            <Link2 className="h-4 w-4" /> {status.label === "Collegato" ? "Ricollega Instagram" : "Collega Instagram"}
          </Button>
        ) : null}
        {definition.id === "video" ? (
          <Link to="/app/lotti/nuovo" className={buttonClasses("primary", "md", "w-full")}>
            <Play className="h-4 w-4" /> Apri Nuovo lotto
          </Link>
        ) : null}
        {definition.id === "firebase" || definition.id === "render" ? (
          <Link to="/app/configurazione" className={buttonClasses("outline", "md", "w-full")}>
            <Settings2 className="h-4 w-4" /> Apri configurazione
          </Link>
        ) : null}

        {!automatic ? (
          <Button variant={node.done ? "soft" : "outline"} className="w-full" onClick={onToggleDone}>
            <Check className="h-4 w-4" /> {node.done ? "Segnato come configurato" : "Segna come configurato"}
          </Button>
        ) : (
          <p className="text-[11px] text-muted">
            {status.blocking
              ? "Questo nodo blocca il workflow finché il servizio non è pronto."
              : "Lo stato è controllato dalla app, non devi segnarlo a mano."}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={onToggleConnected} disabled={index === 0}>
            {node.connected ? <Link2Off className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            {node.connected ? "Scollega" : "Collega"}
          </Button>
          <Button variant="ghost" size="sm" onClick={onRemove}>
            <Trash2 className="h-3.5 w-3.5" /> Rimuovi
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onMove(-1)} disabled={index === 0}>
            <ArrowUp className="h-3.5 w-3.5" /> Su
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onMove(1)} disabled={index === total - 1}>
            <ArrowDown className="h-3.5 w-3.5" /> Giù
          </Button>
        </div>
      </div>
    </Card>
  );
}
