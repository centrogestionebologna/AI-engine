import {
  BarChart3,
  Bot,
  BrainCircuit,
  Cloud,
  Code2,
  Database,
  Film,
  Flame,
  Globe,
  Instagram,
  Link2,
  MessageSquare,
  Server,
  Sparkles,
  Timer,
  Video,
  type LucideIcon,
} from "lucide-react";
import { randomId } from "./utils";

export type NodeCategory = "trigger" | "ai" | "service" | "output";
export type ProviderId =
  | "video"
  | "chatgpt"
  | "claude"
  | "gemini"
  | "freebuff"
  | "render"
  | "instagram"
  | "meta"
  | "supabase"
  | "firebase"
  | "cloudflare"
  | "cron"
  | "metrics";

export interface GuideStep {
  title: string;
  body: string;
  link?: { label: string; href: string };
  env?: string[];
}

export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  category: NodeCategory;
  action: string;
  description: string;
  icon: LucideIcon;
  accent: string;
  optional?: boolean;
  requires?: Array<"firebase" | "backend" | "instagram">;
  steps: GuideStep[];
}

export interface WorkflowNode {
  id: string;
  provider: ProviderId;
  /** Collegato al nodo precedente. */
  connected: boolean;
  /** Passaggi seguiti e completati (per i servizi che non si possono verificare dal browser). */
  done: boolean;
}

export interface Workflow {
  version: 1;
  name: string;
  nodes: WorkflowNode[];
  updatedAt: string;
}

export const categoryLabels: Record<NodeCategory, string> = {
  trigger: "Ingresso",
  ai: "Intelligenza artificiale",
  service: "Servizi",
  output: "Uscita",
};

export const categoryOrder: NodeCategory[] = ["trigger", "ai", "service", "output"];

export const providers: ProviderDefinition[] = [
  {
    id: "video",
    name: "Video sorgente",
    category: "trigger",
    action: "Carica il file",
    description: "Il punto di partenza: un video MP4 o MOV che scegli tu.",
    icon: Video,
    accent: "bg-brand-soft text-fg",
    steps: [
      {
        title: "Scegli il file",
        body: "MP4 o MOV, massimo 90 secondi e 50 MB. Il browser legge durata e risoluzione prima di caricare.",
      },
      {
        title: "Apri Nuovo lotto",
        body: "Da qui imposti titolo, livello di trasformazione e numero di varianti.",
        link: { label: "Apri Nuovo lotto", href: "/app/lotti/nuovo" },
      },
      {
        title: "Controlla l'anteprima",
        body: "Se il video non si legge, convertilo in MP4 H.264 e riprova.",
      },
    ],
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    category: "ai",
    action: "Analizza e genera idee",
    description: "Analisi del contenuto, titoli e idee per le varianti.",
    icon: Sparkles,
    accent: "bg-emerald-500/10 text-emerald-500",
    optional: true,
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi a OpenAI Platform, sezione API keys, e crea una chiave nuova.",
        link: { label: "OpenAI API keys", href: "https://platform.openai.com/api-keys" },
      },
      {
        title: "Salva la chiave su Render",
        body: "Aggiungi il secret OPENAI_API_KEY al servizio backend. Non metterla nel repository.",
        env: ["OPENAI_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta OPENAI_MODEL, per esempio gpt-4o-mini. Cambia modello senza toccare il codice.",
        env: ["OPENAI_MODEL"],
      },
      {
        title: "Segna il nodo come configurato",
        body: "Quando il backend risponde, usa il pulsante in fondo a questa scheda.",
      },
    ],
  },
  {
    id: "claude",
    name: "Claude",
    category: "ai",
    action: "Scrive e rivede i testi",
    description: "Didascalie, varianti di tono e controllo del linguaggio.",
    icon: Bot,
    accent: "bg-orange-500/10 text-orange-500",
    optional: true,
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi ad Anthropic Console, sezione API keys, e crea una chiave.",
        link: { label: "Anthropic Console", href: "https://console.anthropic.com/settings/keys" },
      },
      {
        title: "Salva la chiave su Render",
        body: "Aggiungi il secret ANTHROPIC_API_KEY al backend. Non condividerla e non salvarla nel repository.",
        env: ["ANTHROPIC_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta ANTHROPIC_MODEL, per esempio claude-3-5-sonnet-latest.",
        env: ["ANTHROPIC_MODEL"],
      },
      {
        title: "Segna il nodo come configurato",
        body: "Quando il backend risponde, usa il pulsante in fondo a questa scheda.",
      },
    ],
  },
  {
    id: "gemini",
    name: "Gemini",
    category: "ai",
    action: "Analisi multimodale",
    description: "Legge video e immagini per descrivere scene e oggetti.",
    icon: BrainCircuit,
    accent: "bg-sky-500/10 text-sky-500",
    optional: true,
    steps: [
      {
        title: "Crea la chiave API",
        body: "Apri Google AI Studio e crea una API key per Gemini.",
        link: { label: "Google AI Studio", href: "https://aistudio.google.com/app/apikey" },
      },
      {
        title: "Salva la chiave su Render",
        body: "Aggiungi GEMINI_API_KEY ai secret del backend.",
        env: ["GEMINI_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta GEMINI_MODEL, per esempio gemini-1.5-flash.",
        env: ["GEMINI_MODEL"],
      },
    ],
  },
  {
    id: "freebuff",
    name: "Freebuff",
    category: "ai",
    action: "Modifica il motore",
    description: "Qui chiedi nuove funzioni, adattatori e correzioni al codice.",
    icon: Code2,
    accent: "bg-violet-500/10 text-violet-500",
    optional: true,
    steps: [
      {
        title: "Chiedi la modifica",
        body: "Scrivi nella chat di Freebuff cosa vuoi cambiare. Indica il file o il comportamento.",
        link: { label: "Repository su GitHub", href: "https://github.com/centrogestionebologna/AI-engine" },
      },
      {
        title: "Salva le chiavi nei segreti",
        body: "Settings → Project settings → Secrets. Le chiavi non vanno incollate nella chat.",
      },
      {
        title: "Commit e push",
        body: "Chiedi di committare e pushare su main. Cloudflare ricostruisce la webapp.",
      },
      {
        title: "Verifica la build",
        body: "Apri il pannello Cloudflare e controlla che l'ultima build sia verde.",
        link: { label: "Cloudflare", href: "https://dash.cloudflare.com" },
      },
    ],
  },
  {
    id: "render",
    name: "Render FFmpeg",
    category: "service",
    action: "Genera le varianti",
    description: "Il backend Node con FFmpeg crea i Reel 9:16 e le miniature.",
    icon: Server,
    accent: "bg-cyan-500/10 text-cyan-500",
    requires: ["backend"],
    steps: [
      {
        title: "Crea il Web Service",
        body: "Render → New → Web Service → collega il repository AI-engine → runtime Docker.",
        link: { label: "Render Dashboard", href: "https://dashboard.render.com" },
      },
      {
        title: "Imposta le variabili",
        body: "Firebase, storage, Instagram, APP_URL e TICK_SECRET. Il backend legge tutto dall'ambiente.",
        env: ["FIREBASE_SERVICE_ACCOUNT_JSON", "STORAGE_ENDPOINT", "APP_URL", "TICK_SECRET"],
      },
      {
        title: "Copia l'URL",
        body: "Metti l'URL pubblico in VITE_API_BASE_URL su Cloudflare (oppure in runtime-config.json) e rifai la build.",
        env: ["VITE_API_BASE_URL"],
      },
      {
        title: "Verifica /health",
        body: "Apri https://<servizio>.onrender.com/health: deve rispondere con ok: true.",
      },
    ],
  },
  {
    id: "instagram",
    name: "Instagram",
    category: "service",
    action: "Pubblica il Reel di prova",
    description: "Collega un account Business o Creator e metti in coda i Reel.",
    icon: Instagram,
    accent: "bg-pink-500/10 text-pink-500",
    requires: ["instagram"],
    steps: [
      {
        title: "Usa un account Business o Creator",
        body: "Un account personale non può pubblicare con l'API. Convertilo da Impostazioni Instagram.",
      },
      {
        title: "Crea l'app Meta",
        body: "Meta for Developers → Create app → aggiungi il prodotto Instagram.",
        link: { label: "Meta for Developers", href: "https://developers.facebook.com/apps" },
      },
      {
        title: "Imposta il redirect",
        body: "Nel prodotto Instagram inserisci https://<servizio>.onrender.com/instagram/callback.",
      },
      {
        title: "Salva le variabili su Render",
        body: "IG_APP_ID, IG_APP_SECRET, IG_REDIRECT_URI e IG_TOKEN_ENC_KEY.",
        env: ["IG_APP_ID", "IG_APP_SECRET", "IG_REDIRECT_URI", "IG_TOKEN_ENC_KEY"],
      },
      {
        title: "Collega dall'app",
        body: "Apri Impostazioni e premi Collega Instagram. Il token resta cifrato sul server.",
        link: { label: "Apri Impostazioni", href: "/app/impostazioni" },
      },
    ],
  },
  {
    id: "meta",
    name: "Meta Business Suite",
    category: "service",
    action: "Gestisci pagina e permessi",
    description: "Portfolio, pagina Facebook, account Instagram e ruoli.",
    icon: MessageSquare,
    accent: "bg-blue-500/10 text-blue-500",
    optional: true,
    steps: [
      {
        title: "Crea il portfolio",
        body: "Business Settings → Accounts → aggiungi la pagina e l'account Instagram.",
        link: { label: "Meta Business Suite", href: "https://business.facebook.com" },
      },
      {
        title: "Assegna i ruoli",
        body: "L'utente che collega Instagram deve essere amministratore del portfolio e della pagina.",
      },
      {
        title: "Chiedi i permessi",
        body: "Per pubblicare servono instagram_basic, instagram_content_publish e instagram_manage_insights.",
      },
      {
        title: "Completa l'App Review",
        body: "Meta for Developers → App Review. Senza approvazione resti in modalità sviluppo.",
        link: { label: "App Review", href: "https://developers.facebook.com/apps" },
      },
    ],
  },
  {
    id: "supabase",
    name: "Supabase Storage",
    category: "service",
    action: "Archivia video e varianti",
    description: "Bucket privato S3-compatibile per originali, varianti e miniature.",
    icon: Database,
    accent: "bg-emerald-500/10 text-emerald-500",
    requires: ["backend"],
    steps: [
      {
        title: "Crea il progetto",
        body: "Supabase → New project. Il piano Free basta per iniziare.",
        link: { label: "Supabase Dashboard", href: "https://supabase.com/dashboard" },
      },
      {
        title: "Crea il bucket",
        body: "Storage → New bucket → nome media, privato. Non attivare l'accesso pubblico.",
      },
      {
        title: "Genera le chiavi S3",
        body: "Storage → S3 access keys. Copia access key ID e secret.",
        env: ["STORAGE_ACCESS_KEY_ID", "STORAGE_SECRET_ACCESS_KEY"],
      },
      {
        title: "Salva su Render",
        body: "Imposta STORAGE_ENDPOINT, STORAGE_BUCKET e STORAGE_REGION.",
        env: ["STORAGE_ENDPOINT", "STORAGE_BUCKET", "STORAGE_REGION"],
      },
      {
        title: "Abilita CORS",
        body: "Consenti il dominio Cloudflare per gli upload diretti dal browser.",
      },
    ],
  },
  {
    id: "firebase",
    name: "Firebase",
    category: "service",
    action: "Sessione e database",
    description: "Auth anonima e Firestore per lotti, post e impostazioni.",
    icon: Flame,
    accent: "bg-amber-500/10 text-amber-500",
    requires: ["firebase"],
    steps: [
      {
        title: "Crea il progetto",
        body: "Firebase Console → Add project. Tieni il piano Spark: non serve una carta.",
        link: { label: "Firebase Console", href: "https://console.firebase.google.com" },
      },
      {
        title: "Attiva Anonimo",
        body: "Authentication → Sign-in method → Anonimo → Enable. La sessione parte da sola.",
      },
      {
        title: "Crea Firestore",
        body: "Firestore Database → Create database → modalità produzione. Pubblica le regole del repository.",
      },
      {
        title: "Copia la config web",
        body: "Impostazioni progetto → Le tue app → Config. Servono apiKey, authDomain, projectId e appId.",
      },
      {
        title: "Salva la config",
        body: "Incolla i valori in apps/web/public/runtime-config.json, oppure nelle variabili VITE_FIREBASE_* di Cloudflare.",
        env: ["VITE_FIREBASE_API_KEY", "VITE_FIREBASE_AUTH_DOMAIN", "VITE_FIREBASE_PROJECT_ID", "VITE_FIREBASE_APP_ID"],
      },
    ],
  },
  {
    id: "cloudflare",
    name: "Cloudflare",
    category: "service",
    action: "Pubblica la webapp",
    description: "Serve la build statica sul Worker ai-engine, con le rotte dell'app.",
    icon: Cloud,
    accent: "bg-orange-500/10 text-orange-500",
    steps: [
      {
        title: "Collega il repository",
        body: "Workers & Pages → Create → Worker → Connect to Git → scegli AI-engine.",
        link: { label: "Cloudflare Dashboard", href: "https://dash.cloudflare.com" },
      },
      {
        title: "Controlla la build",
        body: "Build command: npm run build. Output: apps/web/dist. Il file wrangler.jsonc è già pronto.",
      },
      {
        title: "Aggiungi le variabili",
        body: "Settings → Build → Build variables. Le VITE_* devono esserci prima della build.",
      },
      {
        title: "Fai il deploy",
        body: "Save, poi Retry deployment. Apri l'URL workers.dev e controlla la mappa.",
      },
    ],
  },
  {
    id: "cron",
    name: "Cron tick",
    category: "service",
    action: "Tiene sveglio il backend",
    description: "Una chiamata al minuto a /internal/tick per la coda e i post programmati.",
    icon: Timer,
    accent: "bg-slate-500/10 text-slate-400",
    optional: true,
    requires: ["backend"],
    steps: [
      {
        title: "Crea il cron",
        body: "cron-job.org (o simile) → Create cronjob → ogni minuto.",
        link: { label: "cron-job.org", href: "https://cron-job.org" },
      },
      {
        title: "Imposta l'URL",
        body: "POST https://<servizio>.onrender.com/internal/tick.",
      },
      {
        title: "Aggiungi l'header",
        body: "x-tick-secret con lo stesso valore di TICK_SECRET su Render.",
        env: ["TICK_SECRET"],
      },
      {
        title: "Testa la risposta",
        body: "Il job deve ricevere {ok:true}. Se riceve 401, il secret non coincide.",
      },
    ],
  },
  {
    id: "metrics",
    name: "Metriche",
    category: "output",
    action: "Legge i risultati",
    description: "Visualizzazioni, like, commenti e salvataggi dei Reel pubblicati.",
    icon: BarChart3,
    accent: "bg-teal-500/10 text-teal-500",
    steps: [
      {
        title: "Pubblica almeno un Reel",
        body: "Le metriche arrivano solo dopo la pubblicazione e con i permessi insights.",
      },
      {
        title: "Apri Analisi",
        body: "Confronta le varianti e guarda quale ha performato meglio.",
        link: { label: "Apri Analisi", href: "/app/analisi" },
      },
      {
        title: "Aggiorna il playbook",
        body: "Le regole con più evidenza entrano nel motore come priors deboli.",
        link: { label: "Apri Playbook", href: "/admin/playbook" },
      },
    ],
  },
];

export const providerById: Record<ProviderId, ProviderDefinition> = Object.fromEntries(
  providers.map((provider) => [provider.id, provider]),
) as Record<ProviderId, ProviderDefinition>;

export const categoryIcon: Record<NodeCategory, LucideIcon> = {
  trigger: Film,
  ai: Sparkles,
  service: Link2,
  output: Globe,
};

function node(provider: ProviderId, connected = true): WorkflowNode {
  return { id: randomId("node"), provider, connected, done: false };
}

export function createDefaultWorkflow(): Workflow {
  return {
    version: 1,
    name: "Workflow Instagram",
    nodes: [
      node("video"),
      node("chatgpt"),
      node("claude"),
      node("render"),
      node("instagram"),
      node("metrics"),
    ],
    updatedAt: new Date().toISOString(),
  };
}

const STORAGE_KEY = "ai-engine.workflow.v1";

export function loadWorkflow(): Workflow {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultWorkflow();
    const parsed = JSON.parse(raw) as Partial<Workflow>;
    if (!Array.isArray(parsed.nodes) || parsed.nodes.length === 0) return createDefaultWorkflow();
    const nodes = parsed.nodes
      .filter((item): item is WorkflowNode => Boolean(item && providerById[item.provider as ProviderId]))
      .map((item) => ({
        id: typeof item.id === "string" ? item.id : randomId("node"),
        provider: item.provider,
        connected: item.connected !== false,
        done: item.done === true,
      }));
    if (nodes.length === 0) return createDefaultWorkflow();
    return {
      version: 1,
      name: typeof parsed.name === "string" && parsed.name.trim() ? parsed.name : "Workflow Instagram",
      nodes,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return createDefaultWorkflow();
  }
}

export function saveWorkflow(workflow: Workflow): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...workflow, updatedAt: new Date().toISOString() }));
  } catch {
    // Storage might be full or blocked: the editor keeps working in memory.
  }
}

export function makeNode(provider: ProviderId): WorkflowNode {
  return node(provider);
}
