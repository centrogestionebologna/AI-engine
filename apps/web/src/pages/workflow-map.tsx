import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  GitBranch,
  Link2,
  Link2Off,
  Loader2,
  MoreVertical,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Workflow as WorkflowIcon,
  X,
} from "lucide-react";
import { FREE_BUFF_TASKS, LIMITS, TRANSFORMATION_LEVELS, imageClipDurationSeconds, validateImageFile, validateSourceUrl, validateVideoFile, validateVideoMeta, type Level, type SourceKind } from "@app/shared";
import {
  api,
  checkBackend,
  type BackendHealth,
  type FreebuffTasksResult,
  type IntegrationStatus,
  type IntegrationTestResult,
} from "../lib/api";
import { isFirebaseConfigured, useApiBaseUrl } from "../lib/config";
import { useAuth } from "../lib/auth";
import { useIgAccount } from "../lib/queries";
import {
  categoryLabels,
  categoryOrder,
  createDefaultWorkflow,
  integrationLabels,
  integrationTones,
  makeNode,
  providerById,
  providers,
  saveWorkflow,
  subscribeWorkflow,
  type ProviderDefinition,
  type ProviderId,
  type Workflow,
  type WorkflowNode,
} from "../lib/workflow";
import { cn, readVideoMeta, readImageMeta } from "../lib/utils";
import { Badge, Button, Card, Field, Input, Progress, Select, Textarea, buttonClasses } from "../components/ui";
import { Modal } from "../components/ui/modal";
import { useToast } from "../components/ui/toast";
import { ServiceKeyForm } from "../components/service-key-form";
import { BufferPanel } from "../components/buffer-panel";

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
  session: boolean;
}

const NOTIFICATION_PROVIDERS = new Set(["slack", "discord", "telegram", "make", "n8n", "zapier"]);
const CUSTOM_ACTION = "__custom__";
const PUBLISH_PROVIDERS = new Set(["instagram", "buffer", "make", "n8n", "zapier", "facebook-pages", "youtube", "tiktok", "linkedin"]);
const AI_PROVIDERS = new Set(["chatgpt", "claude", "gemini", "mistral", "groq", "grok", "openrouter", "nvidia"]);

/** Opzioni di azione di un elemento: l'azione di default e le opzioni proprie. */
function nodeActionOptions(definition: ProviderDefinition): string[] {
  const own = definition.actions ?? [];
  return [definition.action, ...own].filter((value, index, list) => value && list.indexOf(value) === index);
}

/** Azioni già spuntate nel nodo, con la migrazione della vecchia scelta singola. */
function nodeSelectedActions(node: WorkflowNode, definition: ProviderDefinition): string[] {
  const options = nodeActionOptions(definition);
  const saved = node.selectedActions ?? [];
  const legacy =
    typeof node.selectedAction === "string" && node.selectedAction && node.selectedAction !== CUSTOM_ACTION
      ? node.selectedAction
      : "";
  const all = [...saved, ...(legacy ? [legacy] : [])];
  // Nessuna scelta salvata: l'azione di default resta spuntata, come quando era una tendina.
  const chosen = all.length > 0 ? all : [definition.action];
  return options.filter((option) => chosen.includes(option));
}

function nodeCustomEnabled(node: WorkflowNode): boolean {
  return node.customActionEnabled === true || node.selectedAction === CUSTOM_ACTION;
}

function technicalDetail(error: unknown): string {
  if (error instanceof Error) {
    const code = (error as Error & { code?: string }).code;
    return `${error.name}${code ? ` [${code}]` : ""}: ${error.message}`;
  }
  return String(error);
}

function statusFor(node: WorkflowNode, readiness: Readiness, authError: string | null): NodeStatus {
  if (node.provider === "video") {
    return { label: "Pronto", tone: "success", blocking: false, hint: "Il primo nodo della catena." };
  }
  if (node.provider === "firebase") {
    if (!readiness.firebase) {
      return { label: "Da configurare", tone: "danger", blocking: true, hint: "Mancano le variabili Firebase." };
    }
    if (!readiness.session) {
      return { label: "Sessione fallita", tone: "danger", blocking: true, hint: authError ?? "Il login anonimo non è partito." };
    }
    return { label: "Pronto", tone: "success", blocking: false, hint: "Sessione anonima e database disponibili." };
  }
  if (node.provider === "render") {
    return readiness.backend
      ? { label: "URL impostato", tone: "success", blocking: false, hint: "Apri /health per verificare che il backend risponda." }
      : { label: "Backend mancante", tone: "danger", blocking: true, hint: "Apri Configurazione e incolla l'URL del backend Render. È lo stesso valore di VITE_API_BASE_URL o apiBaseUrl." };
  }
  if (node.provider === "instagram") {
    return readiness.instagram
      ? { label: "Collegato", tone: "success", blocking: false, hint: "Account Instagram collegato." }
      : { label: "Facoltativo con Buffer", tone: "warn", blocking: false, hint: "Se pubblichi tramite Buffer (o un'altra app collegata), il collegamento diretto a Instagram non è necessario. Collega Instagram solo se vuoi pubblicare direttamente da qui." };
  }
  if (node.provider === "meta") {
    return { label: "Facoltativo", tone: "neutral", blocking: false, hint: "Serve solo per gestire pagina e permessi. Non è richiesto se pubblichi tramite un'app collegata come Buffer." };
  }
  if (node.provider === "cloudflare") {
    return { label: "Online", tone: "success", blocking: false, hint: "La webapp è servita dal Worker." };
  }
  if (node.provider === "metrics") {
    return { label: "Dopo il primo post", tone: "neutral", blocking: false, hint: "I numeri arrivano dopo la pubblicazione." };
  }
  if (node.provider === "freebuff") {
    if (!readiness.backend) {
      return {
        label: "Backend mancante",
        tone: "warn",
        blocking: false,
        hint: "Freebuff chiama il backend. Apri Configurazione e inserisci l'URL.",
      };
    }
    const count = node.tasks?.length ?? 0;
    return count > 0
      ? { label: `${count} ${count === 1 ? "compito scelto" : "compiti scelti"}`, tone: "brand", blocking: false, hint: "Apri il nodo e premi Esegui compiti per ottenere i risultati." }
      : { label: "Scegli i compiti", tone: "warn", blocking: false, hint: "Apri il nodo e seleziona i compiti da eseguire." };
  }
  if (node.provider === "supabase" || node.provider === "cron") {
    return node.done
      ? { label: "Configurato", tone: "success", blocking: false, hint: "Passaggi segnati come completati." }
      : { label: "Da configurare", tone: "warn", blocking: false, hint: "Segui le istruzioni e segna il nodo." };
  }

  const definition = providerById[node.provider];
  if (definition.integration === "guide") {
    return {
      label: "Serve adattatore",
      tone: "warn",
      blocking: false,
      hint: "Questo servizio non è ancora eseguibile nel workflow: serve una funzione nel backend.",
    };
  }
  if (definition.integration === "adapter") {
    if (!readiness.backend) {
      return {
        label: "Backend mancante",
        tone: "warn",
        blocking: false,
        hint: "L'adattatore esiste, ma senza l'URL del backend non può essere testato né eseguito. Apri Configurazione e inseriscilo.",
      };
    }
    if (AI_PROVIDERS.has(definition.id)) {
      return node.done
        ? { label: "Attivo in Esegui", tone: "success", blocking: false, hint: "Durante Esegui genera brief e didascalie, poi li salva nel lotto." }
        : { label: "Solo test", tone: "neutral", blocking: false, hint: "Non viene usato in Esegui. Apri il nodo e premi Attiva in Esegui per usarlo davvero." };
    }
    return node.done
      ? { label: "Configurato", tone: "success", blocking: false, hint: "Passaggi segnati come completati." }
      : { label: "Adattatore pronto", tone: "brand", blocking: false, hint: "Il backend ha il test. Manca la chiave o la verifica." };
  }
  return { label: "Funziona ora", tone: "success", blocking: false, hint: "Fa parte del pipeline attuale." };
}

function collectIssues(nodes: WorkflowNode[], readiness: Readiness, authError: string | null): string[] {
  const issues: string[] = [];
  if (!nodes.some((node) => node.provider === "video")) issues.push("Manca il nodo Video sorgente.");
  if (!nodes.some((node) => node.provider === "render")) issues.push("Manca il nodo Render FFmpeg.");
  const off = nodes.filter((node, index) => index > 0 && !node.connected).length;
  if (off > 0) issues.push(`${off} ${off === 1 ? "collegamento è spento" : "collegamenti sono spenti"}: la catena si interrompe.`);
  if (!readiness.firebase) issues.push("Firebase non è configurato: sessione e database non funzionano.");
  if (readiness.firebase && !readiness.session) issues.push(`Sessione Firebase non avviata. ${authError ?? ""}`.trim());
  if (!readiness.backend)
    issues.push("Backend non impostato: upload, render e pubblicazione non partono. Apri Configurazione e incolla l'URL.");
  const hasPublisherApp = nodes.some((node) => node.connected !== false && PUBLISH_PROVIDERS.has(node.provider) && node.provider !== "instagram");
  if (!readiness.instagram && !hasPublisherApp) {
    issues.push("Nessuna pubblicazione possibile: collega Instagram oppure aggiungi un'app che pubblica (es. Buffer) al workflow.");
  }
  const guides = nodes
    .map((node) => providerById[node.provider])
    .filter((definition) => definition.integration === "guide");
  for (const definition of guides) {
    issues.push(`${definition.name}: serve un adattatore nel backend. Non è eseguibile nel workflow.`);
  }
  return [...new Set(issues)];
}

function hasAutomaticCheck(provider: ProviderId): boolean {
  return (
    provider === "firebase" ||
    provider === "render" ||
    provider === "instagram" ||
    provider === "video" ||
    provider === "cloudflare" ||
    provider === "metrics" ||
    provider === "meta"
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
  const { user, error: authError } = useAuth();
  const { data: igAccount } = useIgAccount();
  const apiBaseUrl = useApiBaseUrl();
  // Nessuna copia locale: il workflow arriva solo dal documento Firestore dell'account.
  const [workflow, setWorkflow] = useState<Workflow>(() => createDefaultWorkflow());
  const workflowRef = useRef<Workflow>(workflow);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [addIndex, setAddIndex] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [synced, setSynced] = useState(!isFirebaseConfigured);
  const [connecting, setConnecting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [runSourceKind, setRunSourceKind] = useState<SourceKind>("video");
  const [runText, setRunText] = useState("");
  const [runUrl, setRunUrl] = useState("");
  const [title, setTitle] = useState("Reel di prova");
  const [level, setLevel] = useState<Level>("medium");
  const [variants, setVariants] = useState(5);
  const [runError, setRunError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [runLabel, setRunLabel] = useState("Caricamento del video");
  const [creating, setCreating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [backendHealth, setBackendHealth] = useState<BackendHealth | null>(null);
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus | null>(null);
  const [integrationError, setIntegrationError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ provider: string; result: IntegrationTestResult } | null>(null);
  const [freebuffTitle, setFreebuffTitle] = useState("");
  const [freebuffInput, setFreebuffInput] = useState("");
  const [freebuffRunning, setFreebuffRunning] = useState(false);
  const [freebuffResult, setFreebuffResult] = useState<FreebuffTasksResult | null>(null);
  const [freebuffError, setFreebuffError] = useState<string | null>(null);

  const readiness: Readiness = {
    firebase: isFirebaseConfigured,
    backend: Boolean(apiBaseUrl),
    instagram: igAccount?.status === "connected",
    session: !authError,
  };

  const selected = useMemo(
    () => workflow.nodes.find((node) => node.id === selectedId) ?? null,
    [workflow.nodes, selectedId],
  );
  const issues = useMemo(
    () => collectIssues(workflow.nodes, readiness, authError),
    [workflow.nodes, readiness.firebase, readiness.backend, readiness.instagram, readiness.session, authError],
  );
  const ready = issues.length === 0;

  useEffect(() => {
    if (!menuFor) return;
    const close = () => setMenuFor(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menuFor]);

  useEffect(() => {
    workflowRef.current = workflow;
  }, [workflow]);

  // Firestore è l'unica copia del workflow: ogni istantanea arriva tale e quale
  // su telefono e computer.
  useEffect(() => {
    if (!user?.uid) {
      setSynced(!isFirebaseConfigured);
      return;
    }
    setSynced(false);
    setSyncError(null);
    const unsubscribe = subscribeWorkflow(
      user.uid,
      (incoming) => {
        setWorkflow(incoming);
        setSyncError(null);
        setSynced(true);
      },
      (error) => {
        setSyncError(technicalDetail(error));
        setSynced(true);
      },
    );
    // Se le regole Firestore bloccano la lettura, la pagina non resta in attesa.
    const timer = window.setTimeout(() => setSynced(true), 5_000);
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [user?.uid]);

  /** Scrive solo sul server e mostra l'errore esatto se Firestore rifiuta. */
  const persist = (next: Workflow) => {
    void saveWorkflow(next)
      .then(() => setSaveError(null))
      .catch((error) => setSaveError(technicalDetail(error)));
  };

  const commit = (nodes: WorkflowNode[]) => {
    const copy = nodes.map((node, index) => (index === 0 ? { ...node, connected: true } : node));
    const next: Workflow = { ...workflowRef.current, nodes: copy, updatedAt: new Date().toISOString() };
    setWorkflow(next);
    persist(next);
    setSavedAt(new Date().toISOString());
  };

  const openNode = (id: string) => {
    setSelectedId(id);
    setTestResult(null);
    setFreebuffResult(null);
    setFreebuffError(null);
    setDetailsOpen(true);
    setMenuFor(null);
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
    setTestResult(null);
    setFreebuffResult(null);
    setFreebuffError(null);
    setDetailsOpen(true);
  };

  const removeNode = (id: string) => {
    const index = workflow.nodes.findIndex((node) => node.id === id);
    const next = workflow.nodes.filter((node) => node.id !== id);
    commit(next);
    if (selectedId === id) {
      setSelectedId(next[Math.min(index, next.length - 1)]?.id ?? null);
      setDetailsOpen(false);
    }
    setMenuFor(null);
  };

  const toggleConnected = (id: string) => {
    commit(workflow.nodes.map((node) => (node.id === id ? { ...node, connected: !node.connected } : node)));
  };

  const toggleDone = (id: string) => {
    commit(workflow.nodes.map((node) => (node.id === id ? { ...node, done: !node.done } : node)));
  };

  const toggleNodeAction = (id: string, value: string) => {
    commit(
      workflow.nodes.map((node) => {
        if (node.id !== id) return node;
        const definition = providerById[node.provider];
        const current = new Set(nodeSelectedActions(node, definition));
        if (current.has(value)) current.delete(value);
        else current.add(value);
        return { ...node, selectedActions: Array.from(current) };
      }),
    );
  };

  const toggleNodeCustomAction = (id: string) => {
    commit(
      workflow.nodes.map((node) =>
        node.id === id ? { ...node, customActionEnabled: !nodeCustomEnabled(node), customAction: node.customAction ?? "" } : node,
      ),
    );
  };

  const setNodeCustomAction = (id: string, text: string) => {
    commit(
      workflow.nodes.map((node) => (node.id === id ? { ...node, customActionEnabled: true, customAction: text } : node)),
    );
  };

  const toggleFreebuffTask = (id: string, taskId: string) => {
    commit(
      workflow.nodes.map((node) => {
        if (node.id !== id) return node;
        const current = new Set(node.tasks ?? []);
        if (current.has(taskId)) current.delete(taskId);
        else current.add(taskId);
        return { ...node, tasks: Array.from(current) };
      }),
    );
  };

  const runFreebuff = async (id: string) => {
    const tasks = workflow.nodes.find((node) => node.id === id)?.tasks ?? [];
    if (tasks.length === 0) {
      setFreebuffError("Scegli almeno un compito prima di eseguire.");
      return;
    }
    if (!readiness.backend) {
      setFreebuffError("Manca l'URL del backend. Apri Configurazione e inseriscilo.");
      return;
    }
    setFreebuffRunning(true);
    setFreebuffError(null);
    setFreebuffResult(null);
    try {
      const result = await api.freebuffTasks({
        tasks,
        title: freebuffTitle.trim() || undefined,
        input: freebuffInput.trim() || undefined,
      });
      setFreebuffResult(result);
    } catch (caught) {
      setFreebuffError(technicalDetail(caught));
    } finally {
      setFreebuffRunning(false);
    }
  };

  const toggleParallel = (id: string) => {
    const index = workflow.nodes.findIndex((node) => node.id === id);
    if (index <= 0) return;
    commit(workflow.nodes.map((node) => (node.id === id ? { ...node, parallel: !node.parallel } : node)));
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
    persist(next);
    setSelectedId(null);
    setDetailsOpen(false);
    setSavedAt(new Date().toISOString());
  };

  const runChecks = async () => {
    setVerifyOpen(true);
    setChecking(true);
    setIntegrationError(null);
    try {
      const health = await checkBackend();
      setBackendHealth(health);
      if (health.ok) {
        try {
          const status = await api.getIntegrationStatus();
          setIntegrationStatus(status);
        } catch (caught) {
          setIntegrationError(technicalDetail(caught));
        }
      }
    } finally {
      setChecking(false);
    }
  };

  const verifyNode = async () => {
    if (!selected) return;
    const definition = providerById[selected.provider];
    setTesting(true);
    setTestResult(null);
    try {
      if (definition.id === "firebase") {
        const message = !readiness.firebase
          ? "Mancano apiKey, authDomain, projectId o appId in runtime-config.json."
          : authError
            ? authError
            : "Config web presente e sessione anonima attiva.";
        setTestResult({
          provider: definition.id,
          result: { ok: readiness.firebase && !authError, code: authError ? "auth_error" : readiness.firebase ? "ok" : "missing_config", message },
        });
        return;
      }

      if (definition.id === "instagram") {
        setTestResult({
          provider: definition.id,
          result: readiness.instagram
            ? { ok: true, code: "connected", message: `Account @${igAccount?.username ?? ""} collegato. Token valido fino al ${igAccount?.expiresAt ?? "—"}.` }
            : { ok: false, code: "not_connected", message: "Nessun account Instagram collegato. Apri Impostazioni e premi Collega Instagram." },
        });
        return;
      }

      if (definition.id === "render" || definition.id === "cron" || definition.id === "supabase") {
        const health = await checkBackend();
        setBackendHealth(health);
        setTestResult({
          provider: definition.id,
          result: {
            ok: health.ok,
            code: health.status ? `http_${health.status}` : "backend_unreachable",
            status: health.status ?? undefined,
            message: `${health.message} URL: ${health.url || "non impostato"}${health.body ? ` Corpo: ${health.body.slice(0, 300)}` : ""}`,
          },
        });
        return;
      }

      if (definition.id === "freebuff") {
        if (!readiness.backend) {
          setTestResult({
            provider: definition.id,
            result: {
              ok: false,
              code: "missing_api_base",
              message: "Manca l'URL del backend. Apri Configurazione e incollalo: Freebuff passa dal backend.",
            },
          });
          return;
        }
        const check = await api.freebuffTasks({ tasks: ["brief"], title: "Test di collegamento" });
        const first = check.results[0];
        setTestResult({
          provider: definition.id,
          result: first?.ok
            ? { ok: true, code: "ok", message: `${first.provider ?? "AI"}: ${(first.output ?? "").slice(0, 300)}` }
            : { ok: false, code: "ai_error", message: first?.error ?? "Nessuna risposta dal provider AI." },
        });
        return;
      }

      if (definition.id === "video") {
        setTestResult({
          provider: definition.id,
          result: {
            ok: true,
            code: "ready",
            message: `Nessun collegamento al backend e nessuna chiave servono per il Video sorgente. Il file si sceglie e si controlla nel browser in "Nuovo lotto" (MP4 o MOV, massimo ${LIMITS.maxDurationSeconds} secondi e ${Math.round(LIMITS.maxVideoBytes / (1024 * 1024))} MB). Apri Nuovo lotto per caricarlo.`,
          },
        });
        return;
      }

      if (definition.integration === "native") {
        const messages: Record<string, string> = {
          cloudflare:
            "La webapp è già servita da Cloudflare: se stai vedendo queste pagine, il collegamento funziona. Non c'è nessuna chiave da verificare in questo nodo.",
          metrics:
            "Non serve un adattatore separato: le metriche si leggono dopo la prima pubblicazione, diretta o tramite un'app collegata come Buffer, e compaiono in Analisi.",
          meta:
            "Meta Business Suite è facoltativo: serve solo per pagina e permessi. Se pubblichi tramite un'app collegata come Buffer, non ti serve collegarlo qui.",
        };
        setTestResult({
          provider: definition.id,
          result: {
            ok: true,
            code: "ready",
            message:
              messages[definition.id] ??
              `${definition.name} fa già parte del motore: non serve un adattatore separato nel backend e non ci sono chiavi da verificare qui.`,
          },
        });
        return;
      }

      if (definition.integration === "adapter" && definition.testable) {
        if (!readiness.backend) {
          setTestResult({
            provider: definition.id,
            result: {
              ok: false,
              code: "missing_api_base",
              message: "Manca l'URL del backend. Apri Configurazione e incollalo: il test deve passare dal backend.",
            },
          });
          return;
        }
        const result = await api.testIntegration(definition.id);
        setTestResult({ provider: definition.id, result });
        return;
      }

      setTestResult({
        provider: definition.id,
        result: {
          ok: false,
          code: "adapter_missing",
          message: `${definition.name} non ha un adattatore nel backend. Variabili attese: ${(definition.env ?? []).join(", ") || "nessuna"}.`,
        },
      });
    } catch (caught) {
      setTestResult({
        provider: definition.id,
        result: { ok: false, code: "request_failed", message: technicalDetail(caught) },
      });
    } finally {
      setTesting(false);
    }
  };

  const connectInstagram = async () => {
    if (!readiness.backend) {
      toast.push({
        title: "Backend non configurato",
        description: "Senza URL del backend il login Instagram non può partire. Apri Configurazione e incollalo.",
        tone: "error",
      });
      return;
    }
    setConnecting(true);
    try {
      await api.startInstagramAuth();
    } catch (caught) {
      toast.push({ title: "Collegamento non riuscito", description: technicalDetail(caught), tone: "error" });
      setConnecting(false);
    }
  };

  const startRun = () => {
    if (!ready) {
      void runChecks();
      return;
    }
    setRunOpen(true);
  };

  const runWorkflow = async () => {
    if (runSourceKind === "video" || runSourceKind === "image") {
      if (!file) {
        setRunError(runSourceKind === "video" ? "Nessun file selezionato: scegli un video MP4 o MOV." : "Nessun file selezionato: scegli un'immagine JPG, PNG o WebP.");
        return;
      }
    } else if (runSourceKind === "text" && runText.trim().length < 2) {
      setRunError("Scrivi almeno qualche parola di testo.");
      return;
    } else if (runSourceKind === "link") {
      const urlErrors = validateSourceUrl(runUrl);
      if (urlErrors.length > 0) { setRunError(urlErrors[0]); return; }
    }
    setCreating(true);
    setRunError(null);
    setProgress(0);
    setRunLabel("Preparazione del lotto");
    try {
      let meta: { duration: number; width: number; height: number } | undefined;
      if (runSourceKind === "video" && file) {
        meta = await readVideoMeta(file);
        const errors = [...validateVideoFile(file), ...validateVideoMeta(meta)];
        if (errors.length > 0) throw new Error(errors[0]);
      } else if (runSourceKind === "image" && file) {
        const basic = validateImageFile(file);
        if (basic.length > 0) throw new Error(basic[0]);
        const img = await readImageMeta(file);
        if (img.width < 240 || img.height < 240) throw new Error("L'immagine è troppo piccola (minimo 240 px per lato).");
        meta = { duration: imageClipDurationSeconds(level), width: img.width, height: img.height };
      }
      const cleanTitle = title.trim() || "Reel di prova";
      const aiNodes = workflow.nodes.filter(
        (node) => node.connected && node.done && AI_PROVIDERS.has(node.provider),
      );
      let ai: { brief?: string; captions?: string[]; providers?: string[] } | undefined;
      if (aiNodes.length > 0) {
        setRunLabel("Generazione AI in corso");
        const draft = await api.aiDraft({
          title: cleanTitle,
          level,
          variantCount: variants,
          providers: aiNodes.map((node) => node.provider),
          sourceKind: runSourceKind,
          ...(runSourceKind === "text" ? { sourceText: runText.trim() } : {}),
          ...(runSourceKind === "link" ? { sourceUrl: runUrl.trim() } : {}),
        });
        ai = { brief: draft.brief, captions: draft.captions, providers: draft.providers };
        if (draft.warnings?.length) {
          toast.push({
            title: "AI completata con avvisi",
            description: draft.warnings.join(" | "),
            tone: "error",
          });
        }
      }
      setRunLabel(file ? "Caricamento della fonte" : "Preparazione della fonte");
      const batchId = await api.createBatch(
        runSourceKind === "video" || runSourceKind === "image"
          ? { file, meta, sourceKind: runSourceKind, title: cleanTitle, level, variantCount: variants, ai }
          : runSourceKind === "text"
            ? { sourceKind: runSourceKind, sourceText: runText.trim(), title: cleanTitle, level, variantCount: variants, ai }
            : { sourceKind: runSourceKind, sourceUrl: runUrl.trim(), title: cleanTitle, level, variantCount: variants, ai },
        setProgress,
      );
      const notifications = workflow.nodes.filter((node) => node.connected && NOTIFICATION_PROVIDERS.has(node.provider));
      if (notifications.length > 0) {
        const results = await Promise.all(
          notifications.map(async (node) => {
            try {
              return await api.notifyIntegration(
                node.provider,
                `AI-engine: workflow avviato per "${cleanTitle}". Lotto ${batchId}.`,
              );
            } catch (caught) {
              return { ok: false, code: "request_failed", message: technicalDetail(caught) };
            }
          }),
        );
        const failed = results.filter((result) => !result.ok);
        if (failed.length > 0) {
          toast.push({
            title: "Workflow avviato, ma una notifica non è partita",
            description: failed.map((result) => `${result.code}: ${result.message}`).join(" | "),
            tone: "error",
          });
        }
      }
      toast.push({ title: "Workflow avviato", description: "Il backend sta generando le varianti.", tone: "success" });
      setRunOpen(false);
      navigate(`/app/lotti/${batchId}`);
    } catch (caught) {
      setRunError(technicalDetail(caught));
      setCreating(false);
    }
  };

  const renderNodeCard = (node: WorkflowNode, index: number) => {
    const definition = providerById[node.provider];
    const status = statusFor(node, readiness, authError);
    const Icon = definition.icon;
    return (
      <article
        className={cn(
          "relative rounded-2xl border bg-surface p-4 shadow-soft transition-colors",
          selectedId === node.id && detailsOpen ? "border-brand ring-2 ring-brand/20" : "border-line",
          !node.connected ? "opacity-60" : "",
        )}
      >
        <div className="flex items-start gap-3">
          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", definition.accent)}>
            <Icon className="h-5 w-5" />
          </span>
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openNode(node.id)}>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              {index + 1} · {categoryLabels[definition.category]}
            </span>
            <span className="mt-0.5 block text-sm font-semibold leading-snug">{definition.name}</span>
            <span className="block text-xs text-muted">
              {(() => {
                const chosen = nodeSelectedActions(node, definition);
                const labels = [...chosen];
                if (nodeCustomEnabled(node)) {
                  labels.push(node.customAction?.trim() ? `Personalizza: ${node.customAction.trim()}` : "Personalizza…");
                }
                return labels.length > 0 ? labels.join(" · ") : "Nessuna azione scelta";
              })()}
            </span>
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
                  onClick={() => openNode(node.id)}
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
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-elevated disabled:opacity-40"
                  onClick={() => {
                    toggleParallel(node.id);
                    setMenuFor(null);
                  }}
                  disabled={index === 0}
                >
                  {node.parallel ? <GitBranch className="h-3.5 w-3.5" /> : <GitBranch className="h-3.5 w-3.5" />}
                  {node.parallel ? "Non più in parallelo" : "In parallelo al precedente"}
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
          {node.parallel ? <Badge tone="brand">In parallelo</Badge> : null}
          {!node.connected ? <span className="text-[10px] text-muted">Collegamento spento</span> : null}
        </div>
        <p className="mt-2 text-xs text-muted">{status.hint}</p>
      </article>
    );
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
            Aggiungi AI e servizi, collegali in sequenza e ottieni il prodotto finale. Le istruzioni si aprono in una finestra.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void runChecks()}>
            <CheckCircle2 className="h-4 w-4" /> Verifica
          </Button>
          <Button variant="accent" onClick={startRun}>
            <Play className="h-4 w-4" /> Esegui
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge tone={readiness.firebase ? "success" : "warn"}>Firebase {readiness.firebase ? "pronto" : "da configurare"}</Badge>
        <Badge tone={readiness.session ? "success" : "danger"}>Sessione {readiness.session ? "attiva" : "fallita"}</Badge>
        <Badge tone={readiness.backend ? "success" : "warn"}>Backend {readiness.backend ? "pronto" : "da impostare"}</Badge>
        <Badge tone={readiness.instagram ? "success" : "warn"}>
          Instagram {readiness.instagram ? "collegato" : "da collegare"}
        </Badge>
        <span className="inline-flex items-center gap-1.5 text-muted sm:ml-auto">
          <RefreshCw className={cn("h-3 w-3", synced ? "" : "animate-spin")} />
          {!synced
            ? "Sincronizzazione…"
            : savedAt
              ? `Salvato ${new Date(savedAt).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}`
              : "Salvataggio automatico"}
        </span>
      </div>

      {saveError ? (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs">
          <p className="font-semibold text-danger">Salvataggio non riuscito: il workflow non è sul server</p>
          <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[11px] text-danger">{saveError}</pre>
          <p className="mt-1 text-muted">
            Pubblica le regole Firestore (`firebase deploy --only firestore:rules`) e riprova.
          </p>
        </div>
      ) : null}

      {syncError ? (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs">
          <p className="font-semibold text-danger">Lettura in tempo reale non riuscita</p>
          <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[11px] text-danger">{syncError}</pre>
        </div>
      ) : null}

      {authError ? (
        <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs">
          <p className="font-semibold text-danger">Sessione Firebase non avviata</p>
          <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[11px] text-danger">{authError}</pre>
          <p className="mt-1 text-muted">Apri Firebase → Authentication → Sign-in method → Anonimo e attivalo.</p>
        </div>
      ) : null}

      <section className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-3xl border border-line bg-surface">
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
                const next: Workflow = {
                  ...workflowRef.current,
                  name: event.target.value,
                  updatedAt: new Date().toISOString(),
                };
                setWorkflow(next);
                persist(next);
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

          {(() => {
            const groups: WorkflowNode[][] = [];
            for (const n of workflow.nodes) {
              if (n.parallel && groups.length > 0) groups[groups.length - 1].push(n);
              else groups.push([n]);
            }
            return groups.map((group, groupIndex) => {
              const firstIndex = workflow.nodes.findIndex((x) => x.id === group[0].id);
              return (
                <div key={group.map((n) => n.id).join("-")}>
                  {groupIndex > 0 ? (
                    <div className="relative flex h-20 items-center justify-center">
                      <div
                        className={cn(
                          "absolute inset-y-0 left-1/2 w-px -translate-x-1/2",
                          group[0].connected ? "bg-line" : "border-l border-dashed border-line",
                        )}
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        onClick={() => toggleConnected(group[0].id)}
                        aria-label={group[0].connected ? "Scollega questo passo" : "Collega questo passo"}
                        title={group[0].connected ? "Scollega" : "Collega"}
                        className={cn(
                          "relative z-10 flex h-9 w-9 items-center justify-center rounded-full border bg-surface shadow-soft",
                          group[0].connected ? "border-brand/40 text-brand" : "border-line text-muted",
                        )}
                      >
                        {group[0].connected ? <Link2 className="h-4 w-4" /> : <Link2Off className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddIndex(firstIndex)}
                        aria-label="Aggiungi un elemento prima di questo passo"
                        title="Aggiungi qui"
                        className="absolute left-1/2 z-10 ml-6 flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-line bg-surface text-muted hover:border-brand hover:text-brand"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  ) : null}
                  <div className={cn("flex flex-wrap justify-center gap-4", group.length > 1 ? "items-stretch" : "")}>
                    {group.map((node) => {
                      const idx = workflow.nodes.findIndex((x) => x.id === node.id);
                      return (
                        <div key={node.id} className={cn("w-full", group.length > 1 ? "max-w-sm" : "max-w-2xl")}>
                          {renderNodeCard(node, idx)}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            });
          })()}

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

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Stato del motore</p>
            <p className="text-xs text-muted">
              {issues.length === 0 ? "Il workflow è pronto per partire." : `${issues.length} cose da sistemare prima di eseguire.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void runChecks()}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Verifica tecnica
            </Button>
            <Button variant="ghost" size="sm" onClick={resetWorkflow}>
              <RefreshCw className="h-3.5 w-3.5" /> Ripristina
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone={readiness.firebase ? "success" : "warn"}>Firebase {readiness.firebase ? "pronto" : "manca"}</Badge>
          <Badge tone={readiness.backend ? "success" : "warn"}>Backend {readiness.backend ? "pronto" : "manca"}</Badge>
          <Badge tone={readiness.instagram ? "success" : "warn"}>Instagram {readiness.instagram ? "collegato" : "manca"}</Badge>
          <Link to="/app/mappa-dettaglio" className="ml-auto text-xs text-muted underline underline-offset-2 hover:text-fg">
            Mappa tecnica completa
          </Link>
        </div>
      </Card>

      <Modal
        open={addIndex !== null}
        onOpenChange={(open) => {
          if (!open) setAddIndex(null);
        }}
        title="Aggiungi un elemento"
        description="Scegli un ingresso, una AI, un servizio o un'uscita. Il badge dice se è già eseguibile nel workflow."
        wide
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cerca ChatGPT, Instagram, Notion, Stripe…"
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
                          <span className="mt-1 block">
                            {AI_PROVIDERS.has(provider.id) ? (
                              <Badge tone="neutral">Solo test / attivabile</Badge>
                            ) : (
                              <Badge tone={integrationTones[provider.integration]}>{integrationLabels[provider.integration]}</Badge>
                            )}
                          </span>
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
        description="Controlli tecnici reali: backend, chiavi e connessioni."
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setVerifyOpen(false)}>
              Chiudi
            </Button>
            <Button variant="outline" onClick={() => void runChecks()} loading={checking}>
              <RefreshCw className="h-4 w-4" /> Ricontrolla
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
        <div className="space-y-4">
          {ready ? (
            <div className="flex items-start gap-2 rounded-xl border border-ok/40 bg-ok/10 p-3 text-sm">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
              <p>La catena è completa e i servizi obbligatori risultano pronti.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                <p>Il workflow non parte finché restano questi problemi.</p>
              </div>
              <ul className="space-y-2 text-sm">
                {issues.map((issue) => (
                  <li key={issue} className="flex items-start gap-2 rounded-lg border border-line p-2.5">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
                    <span>{issue}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold">Backend /health</p>
              {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin text-muted" /> : null}
            </div>
            {backendHealth ? (
              <div className="mt-1.5 space-y-1">
                <p className={cn("font-mono text-[11px]", backendHealth.ok ? "text-ok" : "text-danger")}>
                  {backendHealth.ok ? "OK" : "ERRORE"} · HTTP {backendHealth.status ?? "—"} · {backendHealth.url || "URL non impostato"}
                </p>
                <pre className="whitespace-pre-wrap break-words font-mono text-[10px] text-muted">
                  {backendHealth.message}
                  {backendHealth.body ? `\n${backendHealth.body}` : ""}
                </pre>
              </div>
            ) : (
              <p className="mt-1.5 font-mono text-[11px] text-muted">Premi Ricontrolla per interrogare /health.</p>
            )}
          </div>

          <div className="rounded-xl border border-line p-3">
            <p className="text-xs font-semibold">Chiavi delle integrazioni</p>
            {integrationError ? (
              <pre className="mt-1.5 whitespace-pre-wrap break-words font-mono text-[10px] text-danger">{integrationError}</pre>
            ) : integrationStatus ? (
              <ul className="mt-2 space-y-1.5 text-xs">
                {Object.entries(integrationStatus.providers).map(([id, provider]) => (
                  <li key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-elevated/40 px-2.5 py-1.5">
                    <span>{provider.label}</span>
                    <span className="flex items-center gap-1.5">
                      <Badge tone={provider.configured ? "success" : "warn"}>
                        {provider.configured ? "chiave presente" : "manca chiave"}
                      </Badge>
                      <Badge tone={provider.adapter ? "brand" : "neutral"}>
                        {provider.adapter ? "adattatore" : "solo guida"}
                      </Badge>
                    </span>
                    {provider.missing.length > 0 ? (
                      <code className="w-full font-mono text-[10px] text-muted">Mancano: {provider.missing.join(", ")}</code>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs text-muted">
                {readiness.backend
                  ? "Il backend non ha ancora risposto. Premi Ricontrolla."
                  : "Apri Configurazione e incolla l'URL del backend."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Link to="/app/configurazione" className={buttonClasses("outline", "sm")} onClick={() => setVerifyOpen(false)}>
              <Settings2 className="h-3.5 w-3.5" /> Configurazione
            </Link>
            <Link to="/app/impostazioni" className={buttonClasses("outline", "sm")} onClick={() => setVerifyOpen(false)}>
              <Link2 className="h-3.5 w-3.5" /> Instagram
            </Link>
          </div>
        </div>
      </Modal>

      <Modal
        open={detailsOpen && Boolean(selected)}
        onOpenChange={setDetailsOpen}
        title={selected ? providerById[selected.provider].name : "Elemento"}
        description={selected ? providerById[selected.provider].action : undefined}
        wide
        footer={
          <Button variant="ghost" onClick={() => setDetailsOpen(false)}>
            Chiudi
          </Button>
        }
      >
        {selected ? (
          <NodeDetailsContent
            node={selected}
            definition={providerById[selected.provider]}
            status={statusFor(selected, readiness, authError)}
            index={workflow.nodes.findIndex((node) => node.id === selected.id)}
            total={workflow.nodes.length}
            connecting={connecting}
            testing={testing}
            testResult={testResult?.provider === selected.provider ? testResult.result : null}
            onVerify={() => void verifyNode()}
            onConnectInstagram={() => void connectInstagram()}
            onToggleDone={() => toggleDone(selected.id)}
            freebuffTitle={freebuffTitle}
            freebuffInput={freebuffInput}
            freebuffRunning={freebuffRunning}
            freebuffResult={freebuffResult}
            freebuffError={freebuffError}
            onFreebuffTitle={setFreebuffTitle}
            onFreebuffInput={setFreebuffInput}
            onToggleTask={(taskId) => toggleFreebuffTask(selected.id, taskId)}
            onToggleAction={(value) => toggleNodeAction(selected.id, value)}
            onToggleCustomAction={() => toggleNodeCustomAction(selected.id)}
            onCustomAction={(text) => setNodeCustomAction(selected.id, text)}
            onRunFreebuff={() => void runFreebuff(selected.id)}
            onToggleConnected={() => toggleConnected(selected.id)}
            onMove={(direction) => moveNode(selected.id, direction)}
            onRemove={() => removeNode(selected.id)}
          />
        ) : null}
      </Modal>

      <Modal
        open={runOpen}
        onOpenChange={(open) => {
          if (!open && !creating) setRunOpen(false);
        }}
        title="Esegui il workflow"
        description="Il backend riceve la fonte (video, immagine, testo o link), genera le varianti e le prepara per Instagram."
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
          <Field label="Tipo di fonte" htmlFor="workflow-source-kind" hint="Il workflow gira con video, immagine, testo o link.">
            <Select id="workflow-source-kind" value={runSourceKind} onChange={(event) => setRunSourceKind(event.target.value as SourceKind)}>
              <option value="video">Video (MP4 o MOV)</option>
              <option value="image">Immagine (JPG, PNG, WebP)</option>
              <option value="text">Testo</option>
              <option value="link">Link (web, Instagram, YouTube)</option>
            </Select>
          </Field>
          {runSourceKind === "video" ? (
            <Field label="Video sorgente" htmlFor="workflow-video" hint={`MP4 o MOV, massimo ${Math.round(LIMITS.maxVideoBytes / (1024 * 1024))} MB e ${LIMITS.maxDurationSeconds} secondi.`}>
              <input
                id="workflow-video"
                type="file"
                accept="video/mp4,video/quicktime"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="block w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium"
              />
            </Field>
          ) : runSourceKind === "image" ? (
            <Field label="Immagine sorgente" htmlFor="workflow-image" hint="JPG, PNG o WebP. Il motore crea clip verticali con zoom diversi.">
              <input
                id="workflow-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="block w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium"
              />
            </Field>
          ) : runSourceKind === "text" ? (
            <Field label="Testo di partenza" htmlFor="workflow-source-text" hint="L'AI lo usa per brief e didascalie; il rendering mostra il testo sulla card.">
              <Textarea id="workflow-source-text" value={runText} onChange={(event) => setRunText(event.target.value)} rows={5} disabled={creating} placeholder="Incolla qui il testo o l'idea da trasformare…" />
            </Field>
          ) : (
            <Field label="Link" htmlFor="workflow-source-url" hint="Link pubblico per intero (pagina web, Instagram, YouTube). Entra come materiale per l'AI.">
              <Input id="workflow-source-url" type="url" value={runUrl} onChange={(event) => setRunUrl(event.target.value)} disabled={creating} placeholder="https://…" />
            </Field>
          )}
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
          {creating ? <Progress value={progress} label={runLabel} /> : null}
          {runError ? (
            <div className="rounded-xl border border-danger/40 bg-danger/10 p-3" role="alert">
              <p className="text-xs font-semibold text-danger">Errore tecnico</p>
              <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[10px] text-danger">{runError}</pre>
            </div>
          ) : null}
          <p className="text-[11px] text-muted">
            Il file va nel bucket privato. La pubblicazione resta manuale: dopo la generazione scegli le varianti e
            confermi gli orari.
          </p>
        </div>
      </Modal>
    </div>
  );
}

function NodeDetailsContent({
  node,
  definition,
  status,
  index,
  total,
  connecting,
  testing,
  testResult,
  onVerify,
  onConnectInstagram,
  onToggleDone,
  freebuffTitle,
  freebuffInput,
  freebuffRunning,
  freebuffResult,
  freebuffError,
  onFreebuffTitle,
  onFreebuffInput,
  onToggleTask,
  onToggleAction,
  onToggleCustomAction,
  onCustomAction,
  onRunFreebuff,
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
  testing: boolean;
  testResult: IntegrationTestResult | null;
  onVerify: () => void;
  onConnectInstagram: () => void;
  onToggleDone: () => void;
  freebuffTitle: string;
  freebuffInput: string;
  freebuffRunning: boolean;
  freebuffResult: FreebuffTasksResult | null;
  freebuffError: string | null;
  onFreebuffTitle: (value: string) => void;
  onFreebuffInput: (value: string) => void;
  onToggleTask: (taskId: string) => void;
  onToggleAction: (value: string) => void;
  onToggleCustomAction: () => void;
  onCustomAction: (text: string) => void;
  onRunFreebuff: () => void;
  onToggleConnected: () => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  const Icon = definition.icon;
  const apiBaseUrl = useApiBaseUrl();
  const automatic = hasAutomaticCheck(definition.id);
  const canVerify = definition.integration !== "guide" || definition.id === "freebuff";
  const isAiProvider = AI_PROVIDERS.has(definition.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", definition.accent)}>
          <Icon className="h-5 w-5" />
        </span>
        <Badge tone={status.tone}>{status.label}</Badge>
        <span className="text-[11px] text-muted">
          Passo {index + 1} di {total}
        </span>
      </div>

      <div className="rounded-xl border border-line bg-elevated/30 p-3">
        <p className="text-xs font-semibold">Azioni di questo elemento</p>
        <p className="mt-0.5 text-[11px] text-muted">
          Spunta una o più azioni. Puoi scegliere più azioni insieme per {definition.name}.
          L'ultima casella è libera: scrivi quello che vuoi.
        </p>
        <div className="mt-2 grid gap-1.5">
          {nodeActionOptions(definition).map((option) => {
            const checked = nodeSelectedActions(node, definition).includes(option);
            return (
              <label
                key={option}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-xs",
                  checked ? "border-brand/60 bg-surface" : "border-line bg-elevated/20",
                )}
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 rounded-[4px] accent-brand"
                  checked={checked}
                  onChange={() => onToggleAction(option)}
                />
                <span className={checked ? "font-medium text-fg" : "text-muted"}>{option}</span>
              </label>
            );
          })}
          <label
            className={cn(
              "flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-xs",
              nodeCustomEnabled(node) ? "border-brand/60 bg-surface" : "border-line bg-elevated/20",
            )}
          >
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0 rounded-[4px] accent-brand"
              checked={nodeCustomEnabled(node)}
              onChange={onToggleCustomAction}
            />
            <span className={nodeCustomEnabled(node) ? "font-medium text-fg" : "text-muted"}>
              Personalizza…
            </span>
          </label>
        </div>
        {nodeCustomEnabled(node) ? (
          <div className="mt-2">
            <Field label="La tua azione" htmlFor={`custom-action-${node.id}`}>
              <Textarea
                id={`custom-action-${node.id}`}
                value={node.customAction ?? ""}
                onChange={(event) => onCustomAction(event.target.value)}
                placeholder="Scrivi quello che vuoi che faccia questo elemento…"
                rows={3}
              />
            </Field>
          </div>
        ) : null}
      </div>

      <p className="text-xs text-muted">{definition.description}</p>

      <div className="rounded-xl border border-line bg-elevated/30 p-3 text-xs">
        <p className="font-semibold">Può funzionare nel workflow?</p>
        <p className="mt-1 text-muted">
          {definition.integration === "native"
            ? "Sì. Questo servizio fa già parte del pipeline attuale."
            : definition.integration === "adapter"
              ? !apiBaseUrl
                ? "L'adattatore esiste nel codice, ma il backend non è configurato. Apri Configurazione e incolla l'URL del backend Render."
                : definition.id === "freebuff"
                  ? "Sì. Scegli i compiti nel pannello qui sotto e premi Esegui compiti: il backend usa il primo provider AI disponibile."
                  : isAiProvider
                    ? node.done
                      ? "Sì. Durante Esegui questo provider genera brief, didascalie e hashtag, e li salva nel lotto."
                      : "Solo test. Il nodo non viene usato in Esegui. Premi Attiva in Esegui per generare davvero brief e didascalie."
                    : "Sì, il backend ha un adattatore per il test. Servono la chiave e la verifica."
              : "Non ancora. Questo servizio è solo un connettore descritto: per eseguirlo nel workflow serve un adattatore nel backend. Intanto puoi salvare le chiavi nel modulo qui sotto: restano nel database dell'app, pronte per l'adattatore."}
        </p>
        {definition.env?.length ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {definition.env.map((name) => (
              <code key={name} className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg">
                {name}
              </code>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {canVerify ? (
          <Button variant="outline" size="sm" onClick={onVerify} loading={testing}>
            <ShieldCheck className="h-3.5 w-3.5" /> Verifica adesso
          </Button>
        ) : null}
        {definition.id === "instagram" ? (
          <Button variant="primary" size="sm" loading={connecting} onClick={onConnectInstagram}>
            <Link2 className="h-3.5 w-3.5" /> {status.label === "Collegato" ? "Ricollega" : "Collega Instagram"}
          </Button>
        ) : null}
        {definition.id === "video" ? (
          <Link to="/app/lotti/nuovo" className={buttonClasses("primary", "sm")}>
            <Play className="h-3.5 w-3.5" /> Apri Nuovo lotto
          </Link>
        ) : null}
        {definition.id === "firebase" || definition.id === "render" ? (
          <Link to="/app/configurazione" className={buttonClasses("outline", "sm")}>
            <Settings2 className="h-3.5 w-3.5" /> Configurazione
          </Link>
        ) : null}
      </div>

      {testResult ? (
        <div
          className={cn(
            "rounded-xl border p-3",
            testResult.ok ? "border-ok/40 bg-ok/10" : "border-danger/40 bg-danger/10",
          )}
        >
          <p className={cn("font-mono text-[10px] font-semibold", testResult.ok ? "text-ok" : "text-danger")}>
            {testResult.code}
            {testResult.status ? ` · HTTP ${testResult.status}` : ""}
          </p>
          <pre className={cn("mt-1 whitespace-pre-wrap break-words font-mono text-[10px]", testResult.ok ? "text-ok" : "text-danger")}>
            {testResult.message}
          </pre>
        </div>
      ) : null}

      {definition.integration === "guide" && definition.env?.length ? (
        <ServiceKeyForm serviceName={definition.name} keys={definition.env} />
      ) : null}

      {definition.id === "buffer" ? (
        <div className="space-y-3">
          <ServiceKeyForm serviceName={definition.name} keys={definition.env ?? []} providerId="buffer" />
          <BufferPanel />
        </div>
      ) : null}

      {definition.id === "freebuff" ? (
        <div className="space-y-3 rounded-xl border border-violet-500/40 bg-violet-500/5 p-3">
          <div>
            <p className="text-xs font-semibold">Compiti Freebuff</p>
            <p className="mt-1 text-[11px] text-muted">
              Scegli i compiti. Freebuff usa i provider AI già configurati e risponde con il primo disponibile.
            </p>
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {FREE_BUFF_TASKS.map((task) => {
              const checked = node.tasks?.includes(task.id) ?? false;
              return (
                <label
                  key={task.id}
                  className={cn(
                    "flex cursor-pointer gap-2 rounded-lg border p-2 text-[11px]",
                    checked ? "border-violet-500/60 bg-surface" : "border-line bg-elevated/20",
                  )}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={checked}
                    onChange={() => onToggleTask(task.id)}
                    disabled={freebuffRunning}
                  />
                  <span>
                    <span className="block font-medium text-fg">{task.label}</span>
                    <span className="block text-muted">{task.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <Field label="Titolo o tema" htmlFor="freebuff-title">
            <Input
              id="freebuff-title"
              value={freebuffTitle}
              onChange={(event) => onFreebuffTitle(event.target.value)}
              placeholder="Esempio: tre errori nella cura del sonno"
              maxLength={120}
              disabled={freebuffRunning}
            />
          </Field>
          <Field label="Materiale di partenza (facoltativo)" htmlFor="freebuff-input">
            <Textarea
              id="freebuff-input"
              value={freebuffInput}
              onChange={(event) => onFreebuffInput(event.target.value)}
              rows={4}
              placeholder="Incolla trascrizione, testo, CSV, JSON o numeri. Vale per tutti i compiti scelti."
              disabled={freebuffRunning}
            />
          </Field>
          <Button
            variant="primary"
            size="sm"
            loading={freebuffRunning}
            onClick={onRunFreebuff}
            disabled={!node.tasks?.length}
          >
            <Play className="h-3.5 w-3.5" /> Esegui compiti{node.tasks?.length ? ` (${node.tasks.length})` : ""}
          </Button>
          {freebuffError ? (
            <pre className="whitespace-pre-wrap break-words font-mono text-[10px] text-danger">{freebuffError}</pre>
          ) : null}
          {freebuffResult ? (
            <div className="space-y-2">
              {freebuffResult.results.map((result) => (
                <div
                  key={result.id}
                  className={cn(
                    "rounded-lg border p-2.5",
                    result.ok ? "border-line bg-surface" : "border-danger/40 bg-danger/10",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] font-semibold">{result.label}</p>
                    {result.provider ? <Badge tone="brand">{result.provider}</Badge> : null}
                  </div>
                  <pre
                    className={cn(
                      "mt-1 whitespace-pre-wrap break-words text-[11px]",
                      result.ok ? "text-fg" : "font-mono text-danger",
                    )}
                  >
                    {result.ok ? result.output : result.error}
                  </pre>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-2">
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

      {isAiProvider ? (
        <div
          className={cn(
            "rounded-xl border p-3",
            node.done ? "border-ok/40 bg-ok/10" : "border-line bg-elevated/30",
          )}
        >
          <p className="text-xs font-semibold">{node.done ? "Attivo in Esegui" : "Solo test"}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            {node.done
              ? "Durante Esegui il backend usa questo provider. Il brief e le didascalie vanno nel lotto."
              : "Non viene usato in Esegui. Il pulsante Verifica controlla solo la chiave."}
          </p>
          <Button variant={node.done ? "soft" : "primary"} className="mt-2 w-full" onClick={onToggleDone}>
            <Check className="h-4 w-4" /> {node.done ? "Disattiva in Esegui" : "Attiva in Esegui"}
          </Button>
        </div>
      ) : null}

      {!automatic && definition.integration !== "guide" && !isAiProvider && definition.id !== "freebuff" ? (
        <Button variant={node.done ? "soft" : "outline"} className="w-full" onClick={onToggleDone}>
          <Check className="h-4 w-4" /> {node.done ? "Segnato come configurato" : "Segna come configurato"}
        </Button>
      ) : null}

      <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">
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
  );
}
