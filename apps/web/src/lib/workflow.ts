import {
  AudioLines,
  BarChart3,
  Bot,
  Box,
  BrainCircuit,
  Briefcase,
  CalendarClock,
  Clapperboard,
  Cloud,
  CloudUpload,
  Code2,
  CreditCard,
  Database,
  FileAudio,
  FileSpreadsheet,
  Film,
  Flame,
  FolderOpen,
  Gauge,
  GitBranch,
  Globe,
  HardDrive,
  Hash,
  Image,
  Instagram,
  LineChart,
  Link as LinkIcon,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Music2,
  NotebookPen,
  Palette,
  Rocket,
  Send,
  Search,
  Server,
  ShoppingBag,
  Sparkles,
  Table2,
  Timer,
  TrendingUp,
  UserRound,
  Video,
  Wand2,
  Wind,
  Workflow as WorkflowIcon,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { randomId } from "./utils";
import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  type DocumentReference,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb, getFirebaseAuth } from "./firebase";
import { isFirebaseConfigured } from "./config";

export type NodeCategory = "trigger" | "ai" | "service" | "output";
export type ProviderId = string;
export type IntegrationKind = "native" | "adapter" | "guide";

export interface GuideStep {
  title: string;
  body: string;
  link?: { label: string; href: string };
  env?: string[];
}

export interface ProviderDefinition {
  id: string;
  name: string;
  category: NodeCategory;
  action: string;
  /** Opzioni di azione selezionabili per questo elemento (la UI aggiunge sempre "Personalizza"). */
  actions?: string[];

  description: string;
  icon: LucideIcon;
  accent: string;
  optional?: boolean;
  requires?: Array<"firebase" | "backend">;
  /** native = already in the pipeline; adapter = code exists; guide = only instructions. */
  integration: IntegrationKind;
  /** The backend testIntegration call knows this provider. */
  testable?: boolean;
  /** Environment variables the adapter needs. */
  env?: string[];
  steps: GuideStep[];
}

export interface WorkflowNode {
  id: string;
  provider: ProviderId;
  /** Collegato al nodo precedente. */
  connected: boolean;
  /** Passaggi seguiti e completati (per i servizi che non si possono verificare dal browser). */
  done: boolean;
  /** Se vero, il nodo viene mostrato in parallelo al nodo precedente (stessa riga). */
  parallel?: boolean;
  /** Compiti Freebuff scelti per questo nodo (solo per provider "freebuff"). */
  tasks?: string[];
  /** Azioni scelte per questo nodo: più opzioni del provider insieme. */
  selectedActions?: string[];
  /** Se vero, l'utente ha spuntato "Personalizza" e scritto un testo libero. */
  customActionEnabled?: boolean;
  /** Testo libero dell'opzione "Personalizza" (solo se spuntata). */
  customAction?: string;
  /** Vecchio campo singolo: letto solo per migrare le scelte già salvate. */
  selectedAction?: string;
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

export const integrationLabels: Record<IntegrationKind, string> = {
  native: "Funziona ora",
  adapter: "Adattatore pronto",
  guide: "Serve un adattatore",
};

export const integrationTones: Record<IntegrationKind, "success" | "brand" | "warn"> = {
  native: "success",
  adapter: "brand",
  guide: "warn",
};

export const providers: ProviderDefinition[] = [
  {
    id: "video",
    name: "Video sorgente",
    category: "trigger",
    action: "Carica il file",
    actions: [
      'Carica un video MP4/MOV',
      "Usa un'immagine come fonte",
      'Parte da un testo',
      'Parte da un link (web, Instagram, YouTube)',
      'Importa da link (YouTube/Drive)',
      'Riusa un video già caricato',
      'Crea varianti dal video',
    ],
    description: "Il punto di partenza: un video MP4 o MOV, un'immagine, un testo o un link che scegli tu. Il workflow gira con ogni fonte.",
    icon: Video,
    accent: "bg-brand-soft text-fg",
    integration: "native",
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
    id: "social-input",
    name: "Info dai social",
    category: "trigger",
    action: "Raccoglie dati automaticamente",
    actions: [
      'Legge post e metriche',
      'Estrae commenti e domande',
      'Aggiorna il playbook dai dati',
    ],
    description: "Post, metriche e commenti raccolti dai social per alimentare il motore in parallelo al video.",
    icon: Globe,
    accent: "bg-sky-500/10 text-sky-500",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Collega il social",
        body: "Usa un adattatore per leggere post, metriche o commenti dai social (Instagram, TikTok, YouTube).",
      },
      {
        title: "Estrai i dati",
        body: "I dati raccolti entrano nel motore come seconda fonte, in parallelo al video sorgente.",
      },
      {
        title: "Serve un adattatore",
        body: "Scrivi un adattatore nel backend che legga i dati e li passi al workflow.",
      },
    ],
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    category: "ai",
    action: "Analizza e genera idee",
    actions: [
      'Analizza il contenuto',
      'Genera titoli e idee di varianti',
      'Scrive il brief del lotto',
      'Revisione testi',
    ],
    description: "Analisi del contenuto, titoli e idee per le varianti.",
    icon: Sparkles,
    accent: "bg-emerald-500/10 text-emerald-500",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["OPENAI_API_KEY", "OPENAI_MODEL"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi a OpenAI Platform, sezione API keys, e crea una chiave nuova.",
        link: { label: "OpenAI API keys", href: "https://platform.openai.com/api-keys" },
      },
      {
        title: "Incolla la chiave nell'app",
        body: "Apri Configurazione → Chiavi AI e incolla il valore in OPENAI_API_KEY. Il backend la usa subito, senza pannello Render.",
        env: ["OPENAI_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta OPENAI_MODEL, per esempio gpt-4o-mini. Cambia modello senza toccare il codice.",
        env: ["OPENAI_MODEL"],
      },
      {
        title: "Verifica e attiva",
        body: "Verifica fa una generazione minima con OpenAI e mostra lo stato HTTP e il messaggio esatto. Poi premi Attiva in Esegui: il nodo scrive il brief del lotto.",
      },
    ],
  },
  {
    id: "claude",
    name: "Claude",
    category: "ai",
    action: "Scrive e rivede i testi",
    actions: [
      'Scrive didascalie',
      'Rivede tono e linguaggio',
      'Genera varianti di testo',
    ],
    description: "Didascalie, varianti di tono e controllo del linguaggio.",
    icon: Bot,
    accent: "bg-orange-500/10 text-orange-500",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["ANTHROPIC_API_KEY", "ANTHROPIC_MODEL"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi ad Anthropic Console, sezione API keys, e crea una chiave.",
        link: { label: "Anthropic Console", href: "https://console.anthropic.com/settings/keys" },
      },
      {
        title: "Incolla la chiave nell'app",
        body: "Apri Configurazione → Chiavi AI e incolla il valore in ANTHROPIC_API_KEY. Il backend la usa subito.",
        env: ["ANTHROPIC_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta ANTHROPIC_MODEL, per esempio claude-sonnet-4-5.",
        env: ["ANTHROPIC_MODEL"],
      },
      {
        title: "Verifica e attiva",
        body: "Verifica fa una generazione minima con Anthropic e mostra il codice HTTP o l'errore esatto. Poi premi Attiva in Esegui: il nodo scrive le didascalie.",
      },
    ],
  },
  {
    id: "gemini",
    name: "Gemini",
    category: "ai",
    action: "Hashtag e idee",
    actions: [
      'Genera hashtag',
      'Propone idee di contenuto',
      'Analizza trend e argomenti',
    ],
    description: "Genera hashtag e idee testuali per il lotto.",
    icon: BrainCircuit,
    accent: "bg-sky-500/10 text-sky-500",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["GEMINI_API_KEY", "GEMINI_MODEL"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Apri Google AI Studio e crea una API key per Gemini.",
        link: { label: "Google AI Studio", href: "https://aistudio.google.com/app/apikey" },
      },
      {
        title: "Incolla la chiave nell'app",
        body: "Apri Configurazione → Chiavi AI e incolla il valore in GEMINI_API_KEY, poi premi Verifica con la chiave vera.",
        env: ["GEMINI_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta GEMINI_MODEL, per esempio gemini-3.5-flash-lite.",
        env: ["GEMINI_MODEL"],
      },
      {
        title: "Verifica e attiva",
        body: "Verifica fa una generazione minima con Gemini e mostra lo stato HTTP e l'errore esatto di Google. Poi premi Attiva in Esegui: il nodo scrive gli hashtag.",
      },
    ],
  },
  {
    id: "mistral",
    name: "Mistral",
    category: "ai",
    action: "Modello europeo",
    actions: [
      'Scrive riassunti',
      'Bozze rapide di testo',
      'Classifica contenuti',
    ],
    description: "Alternativa economica per testi e riassunti.",
    icon: Wind,
    accent: "bg-amber-500/10 text-amber-500",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["MISTRAL_API_KEY", "MISTRAL_MODEL"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi a Mistral Console e crea una API key. Il piano gratuito non chiede la carta.",
        link: { label: "Mistral Console", href: "https://console.mistral.ai/api-keys" },
      },
      {
        title: "Incolla la chiave nell'app",
        body: "Apri Configurazione → Chiavi AI e incolla il valore in MISTRAL_API_KEY.",
        env: ["MISTRAL_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta MISTRAL_MODEL, per esempio mistral-small-latest.",
        env: ["MISTRAL_MODEL"],
      },
      {
        title: "Verifica e attiva",
        body: "Verifica fa una generazione minima con Mistral e mostra lo stato HTTP e l'errore esatto.",
      },
    ],
  },
  {
    id: "groq",
    name: "Groq",
    category: "ai",
    action: "Testi molto veloci",
    actions: [
      'Bozze velocissime',
      'Classifica contenuti',
      'Idee lampo',
    ],
    description: "Inferenza rapida per bozze e classifiche. Attenzione: Groq non è Grok (xAI): sono due servizi diversi, con chiavi diverse.",
    icon: Gauge,
    accent: "bg-red-500/10 text-red-500",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["GROQ_API_KEY", "GROQ_MODEL"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi a Groq Console e crea una API key. Il piano gratuito non chiede la carta.",
        link: { label: "Groq Console", href: "https://console.groq.com/keys" },
      },
      {
        title: "Incolla la chiave nell'app",
        body: "Apri Configurazione → Chiavi AI e incolla il valore in GROQ_API_KEY.",
        env: ["GROQ_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta GROQ_MODEL, per esempio openai/gpt-oss-20b.",
        env: ["GROQ_MODEL"],
      },
      {
        title: "Verifica e attiva",
        body: "Verifica fa una generazione minima con Groq e mostra lo stato HTTP e l'errore esatto.",
      },
    ],
  },
  {
    id: "grok",
    name: "Grok (xAI)",
    category: "ai",
    action: "Testi con Grok",
    actions: [
      'Scrive brief e didascalie',
      'Idee e hashtag',
      'Analisi rapida di trend e argomenti',
    ],
    description: "I modelli Grok di xAI via API. Non confondere Grok (xAI) con Groq: sono due servizi diversi, con chiavi diverse.",
    icon: Gauge,
    accent: "bg-zinc-500/10 text-zinc-300",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["XAI_API_KEY", "XAI_MODEL"],
    steps: [
      {
        title: "Crea la chiave API xAI",
        body: "Apri console.x.ai e crea una API key. L'API xAI è a pagamento dopo eventuali crediti iniziali: controlla prezzi e limiti prima dell'uso.",
        link: { label: "xAI Console", href: "https://console.x.ai/team/default/api-keys" },
      },
      {
        title: "Incolla la chiave nell'app",
        body: "Apri Configurazione → Chiavi AI e incolla il valore in XAI_API_KEY. Non è la chiave Groq (gsk_…): sono due servizi diversi.",
        env: ["XAI_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta XAI_MODEL, per esempio grok-4.3. Cambia modello senza toccare il codice.",
        env: ["XAI_MODEL"],
      },
      {
        title: "Verifica e attiva",
        body: "Verifica fa una generazione minima con Grok e mostra lo stato HTTP e l'errore esatto. Poi premi Attiva in Esegui: il nodo scrive brief, didascalie o hashtag secondo il suo turno.",
      },
    ],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    category: "ai",
    action: "Molti modelli con una chiave",
    actions: [
      'Prova modelli gratuiti a rotazione',
      'Testa più modelli con una chiave',
    ],
    description: "Una sola chiave per decine di modelli gratuiti, come Llama e Qwen.",
    icon: Globe,
    accent: "bg-violet-500/10 text-violet-400",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["OPENROUTER_API_KEY", "OPENROUTER_MODEL"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi a OpenRouter, sezione Keys, e crea una chiave. Il piano gratuito non chiede la carta.",
        link: { label: "OpenRouter Keys", href: "https://openrouter.ai/keys" },
      },
      {
        title: "Incolla la chiave nell'app",
        body: "Apri Configurazione → Chiavi AI e incolla il valore in OPENROUTER_API_KEY.",
        env: ["OPENROUTER_API_KEY"],
      },
      {
        title: "Scegli un modello :free",
        body: "Imposta OPENROUTER_MODEL, per esempio meta-llama/llama-3.3-70b-instruct:free. Controlla il limite di richieste al giorno.",
        env: ["OPENROUTER_MODEL"],
      },
      {
        title: "Verifica e attiva",
        body: "Verifica fa una generazione minima con OpenRouter e mostra lo stato HTTP e l'errore esatto.",
      },
    ],
  },
  {
    id: "nvidia",
    name: "NVIDIA NIM",
    category: "ai",
    action: "Modelli open-weight",
    actions: [
      'Prova modelli open-weight',
      'Genera testi con modelli aperti',
    ],
    description: "Oltre 100 modelli open-weight, come DeepSeek, Llama e Qwen.",
    icon: Box,
    accent: "bg-lime-500/10 text-lime-400",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["NVIDIA_API_KEY", "NVIDIA_MODEL"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi a build.nvidia.com, sezione Settings → API Keys, e crea una chiave. Il piano gratuito non chiede la carta.",
        link: { label: "NVIDIA API Keys", href: "https://build.nvidia.com/settings/api-keys" },
      },
      {
        title: "Incolla la chiave nell'app",
        body: "Apri Configurazione → Chiavi AI e incolla il valore in NVIDIA_API_KEY.",
        env: ["NVIDIA_API_KEY"],
      },
      {
        title: "Scegli il modello",
        body: "Imposta NVIDIA_MODEL, per esempio meta/llama-3.3-70b-instruct. I modelli gratuiti hanno il segno Free Endpoint su build.nvidia.com.",
        env: ["NVIDIA_MODEL"],
      },
      {
        title: "Verifica e attiva",
        body: "Verifica fa una generazione minima con NVIDIA NIM e mostra lo stato HTTP e l'errore esatto.",
      },
    ],
  },
  {
    id: "elevenlabs",
    name: "ElevenLabs",
    category: "ai",
    action: "Voce sintetica",
    actions: [
      'Voce per voice-over',
      'Doppiaggio Reel parlati',
    ],
    description: "Trasforma il testo in voce per voice-over e Reel parlati.",
    icon: AudioLines,
    accent: "bg-zinc-500/10 text-zinc-300",
    optional: true,
    integration: "guide",
    env: ["ELEVENLABS_API_KEY"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi a ElevenLabs, sezione API keys, e crea una chiave.",
        link: { label: "ElevenLabs API keys", href: "https://elevenlabs.io/app/settings/api-keys" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi ELEVENLABS_API_KEY su Render e collega il nodo all'endpoint text-to-speech.",
        env: ["ELEVENLABS_API_KEY"],
      },
    ],
  },
  {
    id: "heygen",
    name: "HeyGen",
    category: "ai",
    action: "Avatar video",
    actions: [
      'Avatar che parla',
      'Video con presenter AI',
    ],
    description: "Genera un video con un avatar che parla il testo.",
    icon: UserRound,
    accent: "bg-fuchsia-500/10 text-fuchsia-500",
    optional: true,
    integration: "guide",
    env: ["HEYGEN_API_KEY"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi a HeyGen e crea una API key nelle impostazioni.",
        link: { label: "HeyGen API", href: "https://app.heygen.com/settings?nav=API" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi HEYGEN_API_KEY su Render e collega il nodo alla Video Generation API.",
        env: ["HEYGEN_API_KEY"],
      },
    ],
  },
  {
    id: "runway",
    name: "Runway",
    category: "ai",
    action: "Video generativo",
    actions: [
      'Genera clip da testo',
      'Trasforma clip esistenti',
    ],
    description: "Genera o trasforma clip video da testo o immagine.",
    icon: Clapperboard,
    accent: "bg-indigo-500/10 text-indigo-400",
    optional: true,
    integration: "guide",
    env: ["RUNWAY_API_SECRET"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi a Runway Developer e crea una API key.",
        link: { label: "Runway Developer", href: "https://dev.runwayml.com" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi RUNWAY_API_SECRET su Render e collega il nodo alla Image to Video API.",
        env: ["RUNWAY_API_SECRET"],
      },
    ],
  },
  {
    id: "assemblyai",
    name: "AssemblyAI",
    category: "ai",
    action: "Trascrizione e sottotitoli",
    actions: [
      "Trascrive l'audio",
      'Genera sottotitoli con tempi',
    ],
    description: "Trascrive l'audio e produce i tempi per i sottotitoli.",
    icon: FileAudio,
    accent: "bg-teal-500/10 text-teal-500",
    optional: true,
    integration: "guide",
    env: ["ASSEMBLYAI_API_KEY"],
    steps: [
      {
        title: "Crea la chiave API",
        body: "Accedi ad AssemblyAI e copia la API key dalla dashboard.",
        link: { label: "AssemblyAI Dashboard", href: "https://www.assemblyai.com/app/account" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi ASSEMBLYAI_API_KEY su Render e collega il nodo alla Transcript API.",
        env: ["ASSEMBLYAI_API_KEY"],
      },
    ],
  },
  {
    id: "freebuff",
    name: "Freebuff",
    category: "ai",
    action: "Compiti AI selezionabili",
    actions: [
      'Esegue i compiti scelti',
    ],
    description: "Scegli i compiti utili al workflow: brief, didascalie, hashtag, calendario, dati e altro.",
    icon: Code2,
    accent: "bg-violet-500/10 text-violet-500",
    optional: true,
    integration: "adapter",
    env: [],
    steps: [
      {
        title: "Scegli i compiti",
        body: "Apri il nodo Freebuff e seleziona uno o più compiti. Ogni compito ha un testo di partenza facoltativo.",
      },
      {
        title: "Aggiungi una chiave AI",
        body: "Freebuff usa i provider AI configurati. Apri Configurazione → Chiavi AI e inserisci almeno una chiave (Gemini gratuita, OpenRouter, Groq, Mistral, NVIDIA NIM; Grok xAI è a pagamento dopo i crediti iniziali).",
        link: { label: "Apri Configurazione", href: "/app/configurazione" },
      },
      {
        title: "Esegui i compiti",
        body: "Premi Esegui compiti nel nodo. Il backend risponde con il primo provider disponibile e mostra il risultato, pronto da copiare.",
      },
    ],
  },
  {
    id: "render",
    name: "Render FFmpeg",
    category: "service",
    action: "Genera le varianti",
    actions: [
      'Crea Reel 9:16',
      'Genera miniature',
      'Taglia e adatta le varianti',
    ],
    description: "Il backend Node con FFmpeg crea i Reel 9:16 e le miniature.",
    icon: Server,
    accent: "bg-cyan-500/10 text-cyan-500",
    integration: "native",
    requires: ["backend"],
    steps: [
      {
        title: "Crea il Web Service",
        body: "Render → New → Web Service → collega il repository AI-engine → runtime Docker.",
        link: { label: "Render Dashboard", href: "https://dashboard.render.com" },
      },
      {
        title: "Imposta le variabili",
        body: "Su Render resta solo FIREBASE_SERVICE_ACCOUNT_JSON. AI, storage, Instagram, APP_URL e TICK_SECRET si inseriscono dai form in Configurazione.",
        env: ["FIREBASE_SERVICE_ACCOUNT_JSON", "STORAGE_ENDPOINT", "APP_URL", "TICK_SECRET"],
      },
      {
        title: "Copia l'URL",
        body: "Incolla l'URL pubblico nella pagina Configurazione dell'app (oppure in VITE_API_BASE_URL o runtime-config.json).",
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
    actions: [
      'Pubblica il Reel',
      'Programma la pubblicazione',
      'Risponde ai commenti',
    ],
    description: "Collega un account Business o Creator e metti in coda i Reel.",
    icon: Instagram,
    accent: "bg-pink-500/10 text-pink-500",
    integration: "native",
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
        title: "Salva i valori nei form",
        body: "Apri Configurazione → Instagram, incolla ID e secret e premi Compila campi automatici per redirect e chiave di cifratura.",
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
    actions: [
      'Gestisce pagina e permessi',
      'Verifica ruoli e accessi',
    ],
    description: "Strumento ufficiale gratuito: collega l'account Creator/Business e programma Post, Caroselli, Reel e Storie con settimane di anticipo.",
    icon: MessageSquare,
    accent: "bg-blue-500/10 text-blue-500",
    optional: true,
    integration: "native",
    env: ["META_APP_ID", "META_APP_SECRET"],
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
    actions: [
      'Archivia originali e varianti',
      'Serve i file al backend',
    ],
    description: "Bucket privato S3-compatibile per originali, varianti e miniature.",
    icon: Database,
    accent: "bg-emerald-500/10 text-emerald-500",
    integration: "native",
    requires: ["backend"],
    env: ["STORAGE_ENDPOINT", "STORAGE_BUCKET", "STORAGE_ACCESS_KEY_ID", "STORAGE_SECRET_ACCESS_KEY"],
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
        title: "Incolla i valori nell'app",
        body: "Apri Configurazione → Supabase Storage e inserisci endpoint, bucket, regione e chiavi.",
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
    actions: [
      'Sessione utente',
      'Database lotti e post',
      'Sincronizza il workflow',
    ],
    description: "Auth anonima e Firestore per lotti, post e impostazioni.",
    icon: Flame,
    accent: "bg-amber-500/10 text-amber-500",
    integration: "native",
    requires: ["firebase"],
    env: ["FIREBASE_SERVICE_ACCOUNT_JSON", "VITE_FIREBASE_API_KEY", "VITE_FIREBASE_PROJECT_ID"],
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
        body: "Incolla i quattro valori nel form Firebase di Configurazione. Vale subito in questo browser, senza build.",
        env: ["VITE_FIREBASE_API_KEY", "VITE_FIREBASE_AUTH_DOMAIN", "VITE_FIREBASE_PROJECT_ID", "VITE_FIREBASE_APP_ID"],
      },
    ],
  },
  {
    id: "cloudflare",
    name: "Cloudflare",
    category: "service",
    action: "Pubblica la webapp",
    actions: [
      'Pubblica la webapp',
      'Aggiorna il sito al deploy',
    ],
    description: "Serve la build statica sul Worker ai-engine, con le rotte dell'app.",
    icon: Cloud,
    accent: "bg-orange-500/10 text-orange-500",
    integration: "native",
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
        body: "Settings → Build → Build variables. Le VITE_* devono esserci prima della build. Con runtime-config.json non servono.",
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
    actions: [
      'Tiene sveglio il backend',
      'Processa la coda dei post programmati',
    ],
    description: "Una chiamata al minuto a /internal/tick per la coda e i post programmati.",
    icon: Timer,
    accent: "bg-slate-500/10 text-slate-400",
    optional: true,
    integration: "native",
    requires: ["backend"],
    env: ["TICK_SECRET"],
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
        body: "x-tick-secret con il TICK_SECRET generato in Configurazione → Motore e tick.",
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
    actions: [
      'Legge visualizzazioni e like',
      'Confronta le varianti',
      'Aggiorna il playbook',
    ],
    description: "Visualizzazioni, like, commenti e salvataggi dei Reel pubblicati.",
    icon: BarChart3,
    accent: "bg-teal-500/10 text-teal-500",
    integration: "native",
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
  {
    id: "google-drive",
    name: "Google Drive",
    category: "service",
    action: "Legge e salva file",
    actions: [
      'Legge video e materiali',
      'Salva brief e output',
    ],
    description: "Cartelle condivise con video, immagini e brief.",
    icon: FolderOpen,
    accent: "bg-blue-500/10 text-blue-400",
    optional: true,
    integration: "guide",
    env: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN"],
    steps: [
      {
        title: "Crea le credenziali OAuth",
        body: "Google Cloud Console → APIs & Services → Credentials → OAuth client ID.",
        link: { label: "Google Cloud Console", href: "https://console.cloud.google.com/apis/credentials" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e GOOGLE_REFRESH_TOKEN su Render. Il backend deve chiamare Drive API v3.",
        env: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN"],
      },
    ],
  },
  {
    id: "dropbox",
    name: "Dropbox",
    category: "service",
    action: "Cartelle e file",
    actions: [
      'Legge materiali dalla cartella',
      'Salva output in cartella',
    ],
    description: "Un'altra cartella per brief, video e materiali.",
    icon: Box,
    accent: "bg-blue-600/10 text-blue-500",
    optional: true,
    integration: "guide",
    env: ["DROPBOX_ACCESS_TOKEN"],
    steps: [
      {
        title: "Crea l'app",
        body: "Dropbox App Console → Create app → Scoped access → Full Dropbox.",
        link: { label: "Dropbox App Console", href: "https://www.dropbox.com/developers/apps" },
      },
      {
        title: "Serve un adattatore",
        body: "Genera DROPBOX_ACCESS_TOKEN e aggiungilo su Render. Il backend deve chiamare Dropbox API v2.",
        env: ["DROPBOX_ACCESS_TOKEN"],
      },
    ],
  },
  {
    id: "notion",
    name: "Notion",
    category: "service",
    action: "Brief e calendario editoriale",
    actions: [
      'Legge il brief dal database',
      'Scrive il piano editoriale',
    ],
    description: "Quartier generale gratuito: tabella con Idea, Testo slide, Prompt immagine e Stato. Legge brief e scrive il piano dei contenuti.",
    icon: NotebookPen,
    accent: "bg-zinc-500/10 text-zinc-300",
    optional: true,
    integration: "guide",
    env: ["NOTION_TOKEN", "NOTION_DATABASE_ID"],
    steps: [
      {
        title: "Crea l'integrazione",
        body: "Notion → Settings → Integrations → New integration. Copia il token.",
        link: { label: "Notion Integrations", href: "https://www.notion.so/my-integrations" },
      },
      {
        title: "Condividi la pagina",
        body: "Apri il database, Share → Invite → la tua integrazione. Senza condivisione l'API risponde 404.",
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi NOTION_TOKEN e NOTION_DATABASE_ID su Render e collega il nodo all'API Notion.",
        env: ["NOTION_TOKEN", "NOTION_DATABASE_ID"],
      },
    ],
  },
  {
    id: "airtable",
    name: "Airtable",
    category: "service",
    action: "Database di contenuti",
    actions: [
      'Traccia idee e stati',
      'Aggiorna date di pubblicazione',
    ],
    description: "Tiene traccia di idee, stati e date di pubblicazione.",
    icon: Table2,
    accent: "bg-yellow-500/10 text-yellow-500",
    optional: true,
    integration: "guide",
    env: ["AIRTABLE_TOKEN", "AIRTABLE_BASE_ID"],
    steps: [
      {
        title: "Crea il token",
        body: "Airtable → Developer hub → Personal access tokens → Create token.",
        link: { label: "Airtable Tokens", href: "https://airtable.com/create/tokens" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi AIRTABLE_TOKEN e AIRTABLE_BASE_ID su Render e collega il nodo all'API Airtable.",
        env: ["AIRTABLE_TOKEN", "AIRTABLE_BASE_ID"],
      },
    ],
  },
  {
    id: "google-sheets",
    name: "Google Sheets",
    category: "service",
    action: "Righe e report",
    actions: [
      'Legge brief dal foglio',
      'Scrive risultati e metriche',
    ],
    description: "Legge brief e scrive risultati in un foglio condiviso.",
    icon: FileSpreadsheet,
    accent: "bg-green-500/10 text-green-500",
    optional: true,
    integration: "guide",
    env: ["GOOGLE_SERVICE_ACCOUNT_JSON", "GOOGLE_SHEETS_ID"],
    steps: [
      {
        title: "Crea il service account",
        body: "Google Cloud Console → IAM → Service accounts → Create key JSON.",
        link: { label: "Google Cloud IAM", href: "https://console.cloud.google.com/iam-admin/serviceaccounts" },
      },
      {
        title: "Condividi il foglio",
        body: "Apri il foglio e condividilo con l'email del service account come Editor.",
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi GOOGLE_SERVICE_ACCOUNT_JSON e GOOGLE_SHEETS_ID su Render e collega il nodo a Sheets API v4.",
        env: ["GOOGLE_SERVICE_ACCOUNT_JSON", "GOOGLE_SHEETS_ID"],
      },
    ],
  },
  {
    id: "canva",
    name: "Canva",
    category: "service",
    action: "Grafiche e copertine",
    actions: [
      'Crea copertine',
      'Applica template grafici',
    ],
    description: "Crea copertine e template grafici. Nel piano free incolli i testi nei template fissi, poi scarichi tutto.",
    icon: Palette,
    accent: "bg-cyan-500/10 text-cyan-400",
    optional: true,
    integration: "guide",
    env: ["CANVA_CLIENT_ID", "CANVA_CLIENT_SECRET"],
    steps: [
      {
        title: "Crea l'integrazione",
        body: "Canva Developers → Create integration → ottieni client ID e secret.",
        link: { label: "Canva Developers", href: "https://www.canva.com/developers" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi CANVA_CLIENT_ID e CANVA_CLIENT_SECRET su Render e collega il nodo alle Connect API.",
        env: ["CANVA_CLIENT_ID", "CANVA_CLIENT_SECRET"],
      },
    ],
  },
  {
    id: "cloudinary",
    name: "Cloudinary",
    category: "service",
    action: "Immagini e trasformazioni",
    actions: [
      'Ospita immagini',
      'Ottimizza copertine e miniature',
    ],
    description: "Archivia e ridimensiona immagini, copertine e thumbnail.",
    icon: Image,
    accent: "bg-blue-500/10 text-blue-400",
    optional: true,
    integration: "guide",
    env: ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"],
    steps: [
      {
        title: "Copia le credenziali",
        body: "Cloudinary Console → Dashboard → Product Environment Credentials.",
        link: { label: "Cloudinary Console", href: "https://console.cloudinary.com" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY e CLOUDINARY_API_SECRET su Render.",
        env: ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"],
      },
    ],
  },
  {
    id: "youtube",
    name: "YouTube",
    category: "service",
    action: "Pubblica video",
    actions: [
      'Pubblica il video',
      'Pubblica come Short',
    ],
    description: "Carica il video finale o i Reel come Shorts.",
    icon: Video,
    accent: "bg-red-500/10 text-red-500",
    optional: true,
    integration: "guide",
    env: ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN"],
    steps: [
      {
        title: "Abilita YouTube Data API",
        body: "Google Cloud Console → APIs & Services → Enable YouTube Data API v3 → OAuth client.",
        link: { label: "Google Cloud Console", href: "https://console.cloud.google.com/apis/library/youtube.googleapis.com" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET e YOUTUBE_REFRESH_TOKEN su Render.",
        env: ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN"],
      },
    ],
  },
  {
    id: "tiktok",
    name: "TikTok",
    category: "service",
    action: "Pubblica video",
    actions: [
      'Pubblica il video',
      'Programma su TikTok',
    ],
    description: "Carica lo stesso contenuto su TikTok.",
    icon: Music2,
    accent: "bg-zinc-500/10 text-zinc-200",
    optional: true,
    integration: "guide",
    env: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
    steps: [
      {
        title: "Crea l'app",
        body: "TikTok for Developers → Manage apps → Create app → aggiungi Content Posting API.",
        link: { label: "TikTok for Developers", href: "https://developers.tiktok.com" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET su Render e completa il login OAuth.",
        env: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
      },
    ],
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    category: "service",
    action: "Pubblica post",
    actions: [
      'Pubblica post con video',
      "Condivide l'aggiornamento",
    ],
    description: "Porta il contenuto su LinkedIn con testo e video.",
    icon: Briefcase,
    accent: "bg-sky-600/10 text-sky-400",
    optional: true,
    integration: "guide",
    env: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
    steps: [
      {
        title: "Crea l'app",
        body: "LinkedIn Developers → Create app → richiedi i permessi w_member_social.",
        link: { label: "LinkedIn Developers", href: "https://www.linkedin.com/developers/apps" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi LINKEDIN_CLIENT_ID e LINKEDIN_CLIENT_SECRET su Render e completa il login OAuth.",
        env: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
      },
    ],
  },
  {
    id: "facebook-pages",
    name: "Facebook Pages",
    category: "service",
    action: "Pubblica sulla pagina",
    actions: [
      'Pubblica video sulla pagina',
      'Pubblica post sulla pagina',
    ],
    description: "Pubblica video e post sulla pagina Facebook del brand.",
    icon: MessageSquare,
    accent: "bg-blue-600/10 text-blue-500",
    optional: true,
    integration: "guide",
    env: ["META_APP_ID", "META_APP_SECRET", "FACEBOOK_PAGE_ID"],
    steps: [
      {
        title: "Collega la pagina",
        body: "Meta for Developers → app → aggiungi Facebook Login e richiedi pages_manage_posts.",
        link: { label: "Meta for Developers", href: "https://developers.facebook.com/apps" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi META_APP_ID, META_APP_SECRET e FACEBOOK_PAGE_ID su Render.",
        env: ["META_APP_ID", "META_APP_SECRET", "FACEBOOK_PAGE_ID"],
      },
    ],
  },
  {
    id: "buffer",
    name: "Buffer",
    category: "service",
    action: "Programma su più social",
    actions: [
      'Programma su più social',
      'Pubblica subito',
      "Manda in coda a un'ora precisa",
    ],
    description: "Manda i contenuti a Buffer per la programmazione.",
    icon: CalendarClock,
    accent: "bg-blue-500/10 text-blue-400",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["BUFFER_ACCESS_TOKEN"],
    steps: [
      {
        title: "Crea il token",
        body: "Buffer → Publish → Settings → API → Create key. La chiave si vede una volta sola: copiala subito.",
        link: { label: "Buffer API settings", href: "https://publish.buffer.com/settings/api" },
      },
      {
        title: "Salva il token nel nodo",
        body: "Apri il modulo Chiavi di Buffer qui sotto, incolla il token in BUFFER_ACCESS_TOKEN e premi Salva chiavi.",
        env: ["BUFFER_ACCESS_TOKEN"],
      },
      {
        title: "Collega un canale",
        body: "Su Buffer collega Instagram o un altro social. Il nodo legge i canali con il token salvato.",
      },
      {
        title: "Manda il post",
        body: "Scegli il canale, scrivi il testo e premi Manda a Buffer. Il post va in coda, a un'ora precisa o subito.",
      },
    ],
  },
  {
    id: "slack",
    name: "Slack",
    category: "service",
    action: "Avvisi e approvazioni",
    actions: [
      'Avvisa quando un lotto è pronto',
      'Chiede approvazione',
    ],
    description: "Invia un messaggio quando un lotto è pronto o va approvato.",
    icon: Hash,
    accent: "bg-purple-500/10 text-purple-400",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["SLACK_WEBHOOK_URL"],
    steps: [
      {
        title: "Crea il webhook",
        body: "Slack → Apps → Incoming Webhooks → Add New Webhook to Workspace → copia l'URL.",
        link: { label: "Slack API", href: "https://api.slack.com/apps" },
      },
      {
        title: "Salva l'URL su Render",
        body: "Aggiungi SLACK_WEBHOOK_URL. Il nodo invia un messaggio quando il workflow parte.",
        env: ["SLACK_WEBHOOK_URL"],
      },
    ],
  },
  {
    id: "discord",
    name: "Discord",
    category: "service",
    action: "Avvisi nel canale",
    actions: [
      'Avvisa nel canale',
      'Pubblica anteprima nel canale',
    ],
    description: "Manda un messaggio quando il workflow parte o finisce.",
    icon: MessageCircle,
    accent: "bg-indigo-500/10 text-indigo-400",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["DISCORD_WEBHOOK_URL"],
    steps: [
      {
        title: "Crea il webhook",
        body: "Discord → Server Settings → Integrations → Webhooks → New Webhook → Copy Webhook URL.",
        link: { label: "Discord Developers", href: "https://discord.com/developers/applications" },
      },
      {
        title: "Salva l'URL su Render",
        body: "Aggiungi DISCORD_WEBHOOK_URL. Il nodo invia un messaggio quando il workflow parte.",
        env: ["DISCORD_WEBHOOK_URL"],
      },
    ],
  },
  {
    id: "telegram",
    name: "Telegram",
    category: "service",
    action: "Bot e notifiche",
    actions: [
      'Avvisa a fine workflow',
      'Manda il riepilogo',
    ],
    description: "Ricevi un messaggio quando il workflow finisce.",
    icon: Send,
    accent: "bg-sky-500/10 text-sky-500",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"],
    steps: [
      {
        title: "Crea il bot",
        body: "Apri @BotFather su Telegram, crea un bot e copia il token.",
        link: { label: "BotFather", href: "https://t.me/BotFather" },
      },
      {
        title: "Salva token e chat ID",
        body: "Aggiungi TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID su Render. Il nodo invia un messaggio quando il workflow parte.",
        env: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"],
      },
    ],
  },
  {
    id: "whatsapp",
    name: "WhatsApp Business",
    category: "service",
    action: "Messaggi ai clienti",
    actions: [
      'Manda anteprime ai clienti',
      'Invia aggiornamenti',
    ],
    description: "Invia aggiornamenti o anteprime ai contatti.",
    icon: MessageCircle,
    accent: "bg-green-500/10 text-green-500",
    optional: true,
    integration: "guide",
    env: ["WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"],
    steps: [
      {
        title: "Crea l'app WhatsApp",
        body: "Meta for Developers → app → aggiungi WhatsApp → ottieni token e phone number ID.",
        link: { label: "Meta for Developers", href: "https://developers.facebook.com/apps" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi WHATSAPP_TOKEN e WHATSAPP_PHONE_NUMBER_ID su Render e usa la Cloud API.",
        env: ["WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"],
      },
    ],
  },
  {
    id: "make",
    name: "Make",
    category: "service",
    action: "Automazione a scenari",
    actions: [
      'Invia i dati allo scenario',
      'Attiva automazioni esterne',
    ],
    description: "Invia i dati a uno scenario Make con un webhook.",
    icon: WorkflowIcon,
    accent: "bg-purple-500/10 text-purple-400",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["MAKE_WEBHOOK_URL"],
    steps: [
      {
        title: "Crea il webhook",
        body: "Make → scenario → Webhooks → Custom webhook → copia l'URL.",
        link: { label: "Make", href: "https://www.make.com" },
      },
      {
        title: "Salva l'URL su Render",
        body: "Aggiungi MAKE_WEBHOOK_URL. Il nodo invia un POST JSON quando il workflow parte.",
        env: ["MAKE_WEBHOOK_URL"],
      },
    ],
  },
  {
    id: "n8n",
    name: "n8n",
    category: "service",
    action: "Automazione self-hosted",
    actions: [
      'Invia i dati al workflow n8n',
      'Attiva automazioni self-hosted',
    ],
    description: "Collega il workflow al tuo server n8n.",
    icon: GitBranch,
    accent: "bg-red-500/10 text-red-400",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["N8N_WEBHOOK_URL"],
    steps: [
      {
        title: "Crea il webhook",
        body: "n8n → Workflow → Webhook node → copia l'URL di produzione.",
        link: { label: "n8n", href: "https://n8n.io" },
      },
      {
        title: "Salva l'URL su Render",
        body: "Aggiungi N8N_WEBHOOK_URL. Il nodo invia un POST JSON quando il workflow parte.",
        env: ["N8N_WEBHOOK_URL"],
      },
    ],
  },
  {
    id: "zapier",
    name: "Zapier",
    category: "service",
    action: "Collega 7.000 app",
    actions: [
      'Invia i dati allo Zap',
      'Attiva altre app via Zapier',
    ],
    description: "Manda i contenuti a uno Zap con un webhook.",
    icon: Zap,
    accent: "bg-orange-500/10 text-orange-500",
    optional: true,
    integration: "adapter",
    testable: true,
    env: ["ZAPIER_WEBHOOK_URL"],
    steps: [
      {
        title: "Crea lo Zap",
        body: "Zapier → Create Zap → Webhooks by Zapier → Catch Hook → copia l'URL.",
        link: { label: "Zapier Webhooks", href: "https://zapier.com/apps/webhooks/integrations" },
      },
      {
        title: "Salva l'URL su Render",
        body: "Aggiungi ZAPIER_WEBHOOK_URL. Il nodo invia un POST JSON quando il workflow parte.",
        env: ["ZAPIER_WEBHOOK_URL"],
      },
    ],
  },
  {
    id: "vercel",
    name: "Vercel",
    category: "service",
    action: "Hosting alternativo",
    actions: [
      'Deploy del sito',
      'Anteprima a ogni push',
    ],
    description: "Pubblica la webapp o un servizio Node su Vercel.",
    icon: Rocket,
    accent: "bg-zinc-500/10 text-zinc-200",
    optional: true,
    integration: "guide",
    env: ["VERCEL_TOKEN"],
    steps: [
      {
        title: "Crea il token",
        body: "Vercel → Account Settings → Tokens → Create.",
        link: { label: "Vercel Tokens", href: "https://vercel.com/account/tokens" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi VERCEL_TOKEN su Render e collega il nodo alla Deploy API.",
        env: ["VERCEL_TOKEN"],
      },
    ],
  },
  {
    id: "netlify",
    name: "Netlify",
    category: "service",
    action: "Hosting alternativo",
    actions: [
      'Deploy del sito statico',
      'Anteprima a ogni push',
    ],
    description: "Pubblica il sito statico su Netlify.",
    icon: Globe,
    accent: "bg-teal-500/10 text-teal-400",
    optional: true,
    integration: "guide",
    env: ["NETLIFY_AUTH_TOKEN", "NETLIFY_SITE_ID"],
    steps: [
      {
        title: "Crea il token",
        body: "Netlify → User settings → Applications → Personal access tokens.",
        link: { label: "Netlify Tokens", href: "https://app.netlify.com/user/applications" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi NETLIFY_AUTH_TOKEN e NETLIFY_SITE_ID su Render e collega la Deploy API.",
        env: ["NETLIFY_AUTH_TOKEN", "NETLIFY_SITE_ID"],
      },
    ],
  },
  {
    id: "neon",
    name: "Neon Postgres",
    category: "service",
    action: "Database SQL",
    actions: [
      'Salva contenuti e statistiche',
      'Interroga i dati',
    ],
    description: "Un database Postgres gestito per contenuti e statistiche.",
    icon: Database,
    accent: "bg-emerald-500/10 text-emerald-400",
    optional: true,
    integration: "guide",
    env: ["DATABASE_URL"],
    steps: [
      {
        title: "Crea il progetto",
        body: "Neon → New project → copia la connection string.",
        link: { label: "Neon Console", href: "https://console.neon.tech" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi DATABASE_URL su Render e collega il nodo con un client Postgres.",
        env: ["DATABASE_URL"],
      },
    ],
  },
  {
    id: "upstash",
    name: "Upstash Redis",
    category: "service",
    action: "Coda e cache",
    actions: [
      'Coda dei lavori',
      'Cache e rate limit',
    ],
    description: "Una coda leggera per lavori e rate limit.",
    icon: HardDrive,
    accent: "bg-red-500/10 text-red-400",
    optional: true,
    integration: "guide",
    env: ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
    steps: [
      {
        title: "Crea il database",
        body: "Upstash → Redis → Create database → copia REST URL e token.",
        link: { label: "Upstash Console", href: "https://console.upstash.com" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN su Render.",
        env: ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
      },
    ],
  },
  {
    id: "aws-s3",
    name: "AWS S3",
    category: "service",
    action: "Archivio file",
    actions: [
      'Archivia video e immagini',
      'Serve i file',
    ],
    description: "Un bucket S3 per video e immagini.",
    icon: CloudUpload,
    accent: "bg-amber-500/10 text-amber-500",
    optional: true,
    integration: "guide",
    env: ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_REGION", "AWS_BUCKET"],
    steps: [
      {
        title: "Crea l'utente IAM",
        body: "AWS IAM → Users → Create user → programmatic access → policy S3.",
        link: { label: "AWS IAM", href: "https://console.aws.amazon.com/iam" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION e AWS_BUCKET su Render.",
        env: ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_REGION", "AWS_BUCKET"],
      },
    ],
  },
  {
    id: "stripe",
    name: "Stripe",
    category: "service",
    action: "Pagamenti",
    actions: [
      'Crea link di pagamento',
      'Gestisce abbonamenti',
    ],
    description: "Vendi un servizio o un abbonamento.",
    icon: CreditCard,
    accent: "bg-violet-500/10 text-violet-400",
    optional: true,
    integration: "guide",
    env: ["STRIPE_SECRET_KEY"],
    steps: [
      {
        title: "Crea la chiave",
        body: "Stripe Dashboard → Developers → API keys → Secret key.",
        link: { label: "Stripe API keys", href: "https://dashboard.stripe.com/apikeys" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi STRIPE_SECRET_KEY su Render e collega il nodo a Checkout.",
        env: ["STRIPE_SECRET_KEY"],
      },
    ],
  },
  {
    id: "brevo",
    name: "Brevo",
    category: "service",
    action: "Email e newsletter",
    actions: [
      'Invia email',
      'Manda la newsletter',
    ],
    description: "Invia email transazionali o una newsletter.",
    icon: Mail,
    accent: "bg-green-500/10 text-green-500",
    optional: true,
    integration: "guide",
    env: ["BREVO_API_KEY"],
    steps: [
      {
        title: "Crea la chiave",
        body: "Brevo → SMTP & API → API keys → Create a new API key.",
        link: { label: "Brevo API keys", href: "https://app.brevo.com/settings/keys/api" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi BREVO_API_KEY su Render e collega il nodo all'API email.",
        env: ["BREVO_API_KEY"],
      },
    ],
  },
  {
    id: "hubspot",
    name: "HubSpot",
    category: "service",
    action: "CRM e contatti",
    actions: [
      'Salva contatti nel CRM',
      'Crea attività e note',
    ],
    description: "Salva i contatti e le richieste nel CRM.",
    icon: Megaphone,
    accent: "bg-orange-500/10 text-orange-500",
    optional: true,
    integration: "guide",
    env: ["HUBSPOT_ACCESS_TOKEN"],
    steps: [
      {
        title: "Crea il token",
        body: "HubSpot → Settings → Integrations → Private apps → Create private app.",
        link: { label: "HubSpot Private Apps", href: "https://app.hubspot.com/private-apps" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi HUBSPOT_ACCESS_TOKEN su Render e collega il nodo all'API CRM.",
        env: ["HUBSPOT_ACCESS_TOKEN"],
      },
    ],
  },
  {
    id: "shopify",
    name: "Shopify",
    category: "service",
    action: "Prodotti e ordini",
    actions: [
      'Legge prodotti e ordini',
      'Collega contenuti al negozio',
    ],
    description: "Legge prodotti e pubblica contenuti collegati al negozio.",
    icon: ShoppingBag,
    accent: "bg-emerald-500/10 text-emerald-500",
    optional: true,
    integration: "guide",
    env: ["SHOPIFY_STORE_DOMAIN", "SHOPIFY_ADMIN_TOKEN"],
    steps: [
      {
        title: "Crea l'app custom",
        body: "Shopify Admin → Settings → Apps → Develop apps → Create app → Admin API token.",
        link: { label: "Shopify Admin", href: "https://admin.shopify.com" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi SHOPIFY_STORE_DOMAIN e SHOPIFY_ADMIN_TOKEN su Render e collega il nodo alla Admin API.",
        env: ["SHOPIFY_STORE_DOMAIN", "SHOPIFY_ADMIN_TOKEN"],
      },
    ],
  },
  {
    id: "google-analytics",
    name: "Google Analytics",
    category: "service",
    action: "Traffico e conversioni",
    actions: [
      'Legge traffico e conversioni',
    ],
    description: "Legge visite e conversioni del sito o dello shop.",
    icon: LineChart,
    accent: "bg-yellow-500/10 text-yellow-500",
    optional: true,
    integration: "guide",
    env: ["GA4_PROPERTY_ID", "GOOGLE_SERVICE_ACCOUNT_JSON"],
    steps: [
      {
        title: "Trova la proprietà",
        body: "Google Analytics → Admin → Property settings → copia il Property ID.",
        link: { label: "Google Analytics", href: "https://analytics.google.com" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi GA4_PROPERTY_ID e GOOGLE_SERVICE_ACCOUNT_JSON su Render e usa la Data API.",
        env: ["GA4_PROPERTY_ID", "GOOGLE_SERVICE_ACCOUNT_JSON"],
      },
    ],
  },
  {
    id: "meta-ads",
    name: "Meta Ads",
    category: "service",
    action: "Campagne e budget",
    actions: [
      'Lancia campagne',
      'Legge i risultati ads',
    ],
    description: "Legge spesa e risultati delle campagne Facebook e Instagram.",
    icon: Megaphone,
    accent: "bg-blue-600/10 text-blue-500",
    optional: true,
    integration: "guide",
    env: ["META_ADS_TOKEN", "META_AD_ACCOUNT_ID"],
    steps: [
      {
        title: "Crea il token",
        body: "Meta for Developers → app → Marketing API → genera un token con ads_read.",
        link: { label: "Meta for Developers", href: "https://developers.facebook.com/apps" },
      },
      {
        title: "Serve un adattatore",
        body: "Aggiungi META_ADS_TOKEN e META_AD_ACCOUNT_ID su Render e usa la Marketing API.",
        env: ["META_ADS_TOKEN", "META_AD_ACCOUNT_ID"],
      },
    ],
  },

  {
    id: "google-ai-studio",
    name: "Google AI Studio",
    category: "ai",
    action: "Piani editoriali gratuiti",
    actions: [
      'Genera piani editoriali interi',
      'Prompt per le immagini in inglese',
      'Testi slide per slide',
      'Usa i modelli Gemini più potenti',
    ],
    description: "Uso gratuito dal web senza carta per piani editoriali lunghi e prompt in inglese. Nodo guida: tu fai da ponte e incolli qui il materiale.",
    icon: Sparkles,
    accent: "bg-sky-500/10 text-sky-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Google AI Studio gratis",
        body: "Accedi con Google, senza carta. Scegli il modello Gemini più potente del piano gratuito.",
        link: { label: "Google AI Studio", href: "https://aistudio.google.com/" },
      },
      {
        title: "Chiedi il piano completo",
        body: "Esempio: 'Dammi 5 idee per caroselli sulla mia nicchia, testi slide per slide in tabella e prompt in inglese per le immagini'. Copia il risultato in Notion o Sheets.",
      },
      {
        title: "Riusa il prompt",
        body: "Incolla i prompt immagine in Leonardo, Ideogram o Microsoft Designer e i testi nel template Canva.",
      },
    ],
  },
  {
    id: "perplexity",
    name: "Perplexity AI",
    category: "ai",
    action: "Trend e notizie con fonti",
    actions: [
      'Cerca trend della nicchia con fonti',
      'Trova notizie recenti',
      'Controlla fatti e dati',
      'Idee da argomenti caldi',
    ],
    description: "Ricerca web gratuita senza carta: trend, notizie e fonti reali da mettere nel piano.",
    icon: Search,
    accent: "bg-teal-500/10 text-teal-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Perplexity gratis",
        body: "Usa il piano free dal web, senza carta. Interroga in italiano o in inglese.",
        link: { label: "Perplexity", href: "https://www.perplexity.ai/" },
      },
      {
        title: "Chiedi trend con fonti",
        body: "Esempio: 'Trend recenti su [nicchia] con fonti'. Salva link e numeri utili in Notion o Sheets.",
      },
      {
        title: "Passa il materiale all'AI",
        body: "Usa i risultati come fonte per ChatGPT, Claude o Gemini nella fase di copywriting.",
      },
    ],
  },
  {
    id: "copilot",
    name: "Microsoft Copilot",
    category: "trigger",
    action: "Ricerca e idee dal web",
    actions: [
      'Cerca trend con ricerca web',
      'Brainstorming di format',
      'Riassumi argomenti caldi',
      'Genera idee di contenuto',
    ],
    description: "Ingresso gratuito dal web con ricerca Bing integrata, senza carta: ottimo per raccogliere trend e idee da passare al workflow.",
    icon: TrendingUp,
    accent: "bg-blue-500/10 text-blue-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Copilot gratis",
        body: "Usa Copilot dal web con account Microsoft, senza carta.",
        link: { label: "Microsoft Copilot", href: "https://copilot.microsoft.com/" },
      },
      {
        title: "Raccogli trend e idee",
        body: "Chiedi argomenti caldi della nicchia e spunti di format, poi salva i link utili.",
      },
      {
        title: "Porta i dati nel workflow",
        body: "Incolla trend e spunti come testo nel lotto o nel nodo AI successivo.",
      },
    ],
  },
  {
    id: "microsoft-designer",
    name: "Microsoft Designer",
    category: "service",
    action: "Immagini gratis con DALL-E",
    actions: [
      'Genera copertine e immagini',
      'Crea grafiche per caroselli',
      'Scarica immagini pronte',
    ],
    description: "Generazione immagini gratuita con account Microsoft, senza carta. Nodo guida da web.",
    icon: Image,
    accent: "bg-cyan-500/10 text-cyan-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Designer gratis",
        body: "Accedi con account Microsoft e usa Image Creator, senza carta.",
        link: { label: "Microsoft Designer", href: "https://designer.microsoft.com/" },
      },
      {
        title: "Incolla il prompt",
        body: "Usa il prompt in inglese generato da Gemini, Claude o ChatGPT e imposta formato verticale quando serve.",
      },
      {
        title: "Scarica e carica",
        body: "Scarica l'immagine e usala come fonte immagine del lotto o per la copertina.",
      },
    ],
  },
  {
    id: "ideogram",
    name: "Ideogram.ai",
    category: "service",
    action: "Copertine con testo corretto",
    actions: [
      'Genera copertine con testo scritto bene',
      'Genera immagini da prompt',
      'Usa i crediti gratuiti giornalieri',
    ],
    description: "Il migliore per immagini che contengono testo scritto correttamente. Crediti gratuiti senza carta.",
    icon: Image,
    accent: "bg-zinc-500/10 text-zinc-200",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Ideogram gratis",
        body: "Crea l'account free, senza carta, e controlla i crediti del giorno.",
        link: { label: "Ideogram", href: "https://ideogram.ai/" },
      },
      {
        title: "Scrivi il prompt con il testo",
        body: "Indica esattamente il testo da scrivere in immagine: Ideogram lo rende corretto più dei concorrenti.",
      },
      {
        title: "Scarica la copertina",
        body: "Scarica e usala in Canva o come fonte immagine del lotto.",
      },
    ],
  },
  {
    id: "leonardo",
    name: "Leonardo.ai",
    category: "service",
    action: "Immagini con stile coerente",
    actions: [
      'Genera immagini con stile coerente',
      'Usa i token gratuiti giornalieri',
      'Crea serie di immagini',
    ],
    description: "Token gratuiti che si ricaricano ogni giorno, senza carta. Ideale per mantenere uno stile coerente.",
    icon: Palette,
    accent: "bg-violet-500/10 text-violet-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Leonardo gratis",
        body: "Crea l'account free, senza carta, e controlla i token del giorno.",
        link: { label: "Leonardo.ai", href: "https://leonardo.ai/" },
      },
      {
        title: "Genera con stile fisso",
        body: "Riporta sempre gli stessi parametri di stile per una serie coerente. Incolla il prompt inglese preparato dall'AI.",
      },
      {
        title: "Scarica le immagini",
        body: "Scarica e caricale in Canva o come fonte immagine del lotto.",
      },
    ],
  },
  {
    id: "kling",
    name: "Kling AI",
    category: "service",
    action: "Clip video AI gratuite",
    actions: [
      'Genera clip da testo',
      'Anima un\\u2019immagine in video',
      'Crea clip per Reel',
    ],
    description: "Crediti gratuiti giornalieri senza carta per clip video di alta qualità.",
    icon: Clapperboard,
    accent: "bg-indigo-500/10 text-indigo-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Kling gratis",
        body: "Crea l'account free, senza carta, e controlla i crediti del giorno.",
        link: { label: "Kling AI", href: "https://klingai.com/" },
      },
      {
        title: "Genera la clip",
        body: "Importa un'immagine o scrivi il prompt, imposta formato verticale 9:16.",
      },
      {
        title: "Scarica e monta",
        body: "Scarica la clip e assemblala in CapCut o caricala come video sorgente.",
      },
    ],
  },
  {
    id: "haiper",
    name: "Haiper / PixVerse",
    category: "service",
    action: "Video brevi gratuiti",
    actions: [
      'Genera video brevi da testo',
      'Anima immagini in clip',
      'Usa crediti gratuiti giornalieri',
    ],
    description: "Generatori di video brevi da testo o immagine con crediti giornalieri gratuiti, senza carta.",
    icon: Clapperboard,
    accent: "bg-pink-500/10 text-pink-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Haiper o PixVerse gratis",
        body: "Crea l'account free, senza carta, e controlla i crediti del giorno.",
        link: { label: "PixVerse", href: "https://pixverse.ai/" },
      },
      {
        title: "Genera la clip breve",
        body: "Da testo o da immagine, formato verticale per Reel.",
      },
      {
        title: "Scarica e monta",
        body: "Scarica la clip e assemblala in CapCut o caricala come video sorgente.",
      },
    ],
  },
  {
    id: "hedra",
    name: "Hedra / D-ID",
    category: "ai",
    action: "Avatar che parla",
    actions: [
      'Fai parlare una foto',
      'Avatar da caricare con audio',
      'Video presenter per Reel',
    ],
    description: "Fai parlare una foto caricando un audio. Versione free con watermark, senza carta.",
    icon: UserRound,
    accent: "bg-fuchsia-500/10 text-fuchsia-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Hedra o D-ID gratis",
        body: "Prova gratuita senza carta: controlla limiti e watermark della versione free.",
        link: { label: "Hedra", href: "https://www.hedra.com/" },
      },
      {
        title: "Carica foto e audio",
        body: "Carica la foto del volto e l'audio generato da TTSMaker o Clipchamp.",
      },
      {
        title: "Scarica il video",
        body: "Scarica il Reel con avatar e caricalo come video sorgente o montarlo in CapCut.",
      },
    ],
  },
  {
    id: "ttsmaker",
    name: "TTSMaker",
    category: "service",
    action: "Voce sintetica gratuita",
    actions: [
      'Genera voce fuori campo',
      'Scarica audio per Reel',
      'Doppiaggio senza registrazione',
    ],
    description: "Sintesi vocale gratuita dal web, senza registrazione né carta, con limite settimanale generoso.",
    icon: AudioLines,
    accent: "bg-amber-500/10 text-amber-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri TTSMaker gratis",
        body: "Nessuna registrazione e nessuna carta: incolli il testo e scegli la voce.",
        link: { label: "TTSMaker", href: "https://ttsmaker.com/" },
      },
      {
        title: "Genera e scarica",
        body: "Scarica l'MP3 della voce e usalo in CapCut o come traccia da montare.",
      },
    ],
  },
  {
    id: "clipchamp",
    name: "Clipchamp",
    category: "service",
    action: "Montaggio e voce gratis",
    actions: [
      'Voce fuori campo gratuita',
      'Monta Reel e caroselli video',
      'Sottotitoli automatici',
    ],
    description: "Editor Microsoft gratuito con voice-over illimitato e sottotitoli. Nodo guida da web o app.",
    icon: Film,
    accent: "bg-blue-500/10 text-blue-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Clipchamp gratis",
        body: "Account Microsoft gratuito, senza carta.",
        link: { label: "Clipchamp", href: "https://clipchamp.com/" },
      },
      {
        title: "Genera voce e monta",
        body: "Usa il text-to-speech integrato, monta clip e immagini 9:16, aggiungi i sottotitoli.",
      },
      {
        title: "Esporta il Reel",
        body: "Esporta in verticale e caricalo come video sorgente o pubblicalo.",
      },
    ],
  },
  {
    id: "suno",
    name: "Suno.ai",
    category: "service",
    action: "Musica originale gratuita",
    actions: [
      'Crea basi musicali originali',
      'Sottofondi per Reel',
      'Usa i crediti gratuiti giornalieri',
    ],
    description: "Crediti gratuiti giornalieri senza carta per basi musicali originali da usare sotto i Reel.",
    icon: Music2,
    accent: "bg-orange-500/10 text-orange-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Suno gratis",
        body: "Crea l'account free, senza carta, e controlla i crediti del giorno.",
        link: { label: "Suno", href: "https://suno.com/" },
      },
      {
        title: "Descrivi la base",
        body: "Scrivi genere, ritmo e durata: ottieni una base originale in pochi secondi.",
      },
      {
        title: "Scarica e monta",
        body: "Scarica l'audio e mettilo sotto il Reel in CapCut o Clipchamp.",
      },
    ],
  },
  {
    id: "capcut",
    name: "CapCut",
    category: "service",
    action: "Montaggio Reel",
    actions: [
      'Tagli e transizioni',
      'Sottotitoli automatici',
      'Monta clip, audio e testi',
    ],
    description: "Editor desktop e mobile gratuito per Reel: tagli, audio, transizioni e sottotitoli.",
    icon: Film,
    accent: "bg-zinc-500/10 text-zinc-200",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Scarica CapCut gratis",
        body: "Desktop o mobile, piano free senza carta.",
        link: { label: "CapCut", href: "https://www.capcut.com/" },
      },
      {
        title: "Importa e monta",
        body: "Importa clip Kling/Haiper, immagini e audio. Imposta formato 9:16.",
      },
      {
        title: "Sottotitoli ed export",
        body: "Aggiungi i sottotitoli automatici e esporta in verticale per Instagram.",
      },
    ],
  },
  {
    id: "photopea",
    name: "Photopea",
    category: "service",
    action: "Ritocchi nel browser",
    actions: [
      'Ritocchi rapidi di immagini',
      'Adatta copertine a 4:5 e 9:16',
      'Sostituzioni veloci di template',
    ],
    description: "Clone di Photoshop nel browser, gratuito senza installazione né carta.",
    icon: Image,
    accent: "bg-emerald-500/10 text-emerald-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Apri Photopea gratis",
        body: "Nessuna installazione e nessuna carta.",
        link: { label: "Photopea", href: "https://www.photopea.com/" },
      },
      {
        title: "Ritocca o adatta",
        body: "Apri l'immagine generata, correggi e adatta al formato Instagram.",
      },
      {
        title: "Esporta e carica",
        body: "Esporta PNG/JPG e usala in Canva o come fonte immagine del lotto.",
      },
    ],
  },
  {
    id: "ollama",
    name: "Ollama (locale)",
    category: "ai",
    action: "AI sul tuo computer",
    actions: [
      'Testi illimitati in locale',
      'Nessun credito giornaliero',
      'Privacy totale dei testi',
    ],
    description: "Modelli locali sul tuo PC: testi illimitati e gratuiti, senza dipendere dai crediti dei siti. Serve un PC adatto.",
    icon: HardDrive,
    accent: "bg-zinc-500/10 text-zinc-300",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Scarica Ollama gratis",
        body: "Installazione locale gratuita, senza carta.",
        link: { label: "Ollama", href: "https://ollama.com/" },
      },
      {
        title: "Scarica un modello",
        body: "Per esempio llama3.1 o qwen2.5: la dimensione dipende dalla RAM del tuo PC.",
      },
      {
        title: "Usa in locale",
        body: "Genera testi dal terminale e incolla il risultato in Notion, Canva o nel lotto.",
      },
    ],
  },
  {
    id: "comfyui",
    name: "ComfyUI / Automatic1111",
    category: "service",
    action: "Immagini e video locali",
    actions: [
      'Immagini illimitate in locale',
      'Stile coerente con checkpoint fissi',
      'Nessun credito giornaliero',
    ],
    description: "Generazione locale di immagini e video sul tuo PC: illimitato e gratuito con una buona GPU, senza crediti.",
    icon: Wand2,
    accent: "bg-violet-500/10 text-violet-400",
    optional: true,
    integration: "guide",
    steps: [
      {
        title: "Installa in locale",
        body: "ComfyUI o Automatic1111: gratuito, senza carta. Serve una GPU con memoria adeguata.",
        link: { label: "ComfyUI", href: "https://github.com/comfyanonymous/ComfyUI" },
      },
      {
        title: "Genera in locale",
        body: "Usa checkpoint e LoRA per uno stile coerente, poi esporta le immagini.",
      },
      {
        title: "Porta nel workflow",
        body: "Carica le immagini come fonte del lotto o importarle in Canva/Photopea.",
      },
    ],
  },
];

export const providerById: Record<string, ProviderDefinition> = Object.fromEntries(
  providers.map((provider) => [provider.id, provider]),
);

export const categoryIcon: Record<NodeCategory, LucideIcon> = {
  trigger: Film,
  ai: Sparkles,
  service: LinkIcon,
  output: Globe,
};

function node(provider: ProviderId, connected = true, parallel = false): WorkflowNode {
  return { id: randomId("node"), provider, connected, done: false, parallel };
}

export function createDefaultWorkflow(): Workflow {
  return {
    version: 1,
    name: "Workflow Instagram",
    nodes: [node("video"), node("chatgpt"), node("claude"), node("render"), node("instagram"), node("metrics")],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Documento Firestore: solo campi definiti, perché Firestore rifiuta un campo
 * con valore undefined. Un campo rifiutato fa fallire tutto il salvataggio.
 */
function toWorkflowDoc(workflow: Workflow): Record<string, unknown> {
  return {
    version: 1,
    name: workflow.name?.trim() ? workflow.name : "Workflow Instagram",
    updatedAt: workflow.updatedAt?.trim() ? workflow.updatedAt : new Date().toISOString(),
    nodes: workflow.nodes.map((item) => {
      const plain: Record<string, unknown> = {
        id: item.id,
        provider: item.provider,
        connected: item.connected !== false,
        done: item.done === true,
        parallel: item.parallel === true,
      };
      const tasks = (item.tasks ?? []).filter((task) => typeof task === "string" && task.length > 0);
      if (tasks.length > 0) plain.tasks = tasks;
      // Campi definiti anche quando vuoti: con merge sovrascrivono le scelte precedenti.
      const selectedActions = (item.selectedActions ?? []).filter(
        (action): action is string => typeof action === "string" && action.length > 0,
      );
      plain.selectedActions = selectedActions;
      plain.customActionEnabled = item.customActionEnabled === true || item.selectedAction === "__custom__";
      plain.customAction = typeof item.customAction === "string" ? item.customAction : "";
      plain.selectedAction = "";
      return plain;
    }),
  };
}

/** Le scritture partono una dopo l'altra: una modifica non supera quella prima. */
let writeQueue: Promise<void> = Promise.resolve();

/**
 * Salva il workflow nel documento dell'account, solo sul server.
 * Nessuna copia locale: se Firestore rifiuta la scrittura, l'errore arriva alla pagina.
 */
export function saveWorkflow(workflow: Workflow): Promise<void> {
  if (!isFirebaseConfigured) {
    return Promise.reject(new Error("Firebase non è configurato: il workflow non può essere salvato."));
  }
  const uid = currentUid();
  if (!uid) {
    return Promise.reject(new Error("Nessun account collegato: accedi con Google per salvare il workflow."));
  }
  const payload = toWorkflowDoc({ ...workflow, updatedAt: new Date().toISOString() });
  const run = writeQueue.then(async () => {
    await setDoc(doc(getDb(), "workflows", uid), payload, { merge: true });
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

/** uid dell'account Google collegato, oppure null. */
export function currentUid(): string | null {
  if (!isFirebaseConfigured) return null;
  try {
    return getFirebaseAuth().currentUser?.uid ?? null;
  } catch {
    return null;
  }
}

export function makeNode(provider: ProviderId): WorkflowNode {
  return node(provider);
}

/** Parse a Firestore document into a Workflow, or null if invalid. */
function parseWorkflowDoc(data: Record<string, unknown> | undefined): Workflow | null {
  if (!data) return null;
  const nodesRaw = data.nodes;
  if (!Array.isArray(nodesRaw)) return null;
  const nodes = nodesRaw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => {
      const tasks = Array.isArray(item.tasks)
        ? item.tasks.filter((task): task is string => typeof task === "string")
        : [];
      const parsed: WorkflowNode = {
        id: typeof item.id === "string" ? item.id : randomId("node"),
        provider: item.provider as ProviderId,
        connected: item.connected !== false,
        done: item.done === true,
        parallel: item.parallel === true,
      };
      if (tasks.length > 0) parsed.tasks = tasks;
      // Nuovo formato: lista di azioni. Vecchio formato: una sola azione (o "__custom__").
      const actions = Array.isArray(item.selectedActions)
        ? item.selectedActions.filter((action): action is string => typeof action === "string" && action.trim() !== "")
        : [];
      const legacy = typeof item.selectedAction === "string" ? item.selectedAction.trim() : "";
      if (actions.length === 0 && legacy && legacy !== "__custom__") actions.push(legacy);
      if (actions.length > 0) parsed.selectedActions = actions;
      if (item.customActionEnabled === true || legacy === "__custom__") parsed.customActionEnabled = true;
      if (typeof item.customAction === "string" && item.customAction.trim()) parsed.customAction = item.customAction;
      return parsed;
    })
    .filter((node) => Boolean(providerById[node.provider]));
  return {
    version: 1,
    name: typeof data.name === "string" && data.name.trim() ? data.name : "Workflow Instagram",
    nodes,
    updatedAt:
      typeof data.updatedAt === "string" && data.updatedAt.trim()
        ? data.updatedAt
        : new Date().toISOString(),
  };
}

/** Crea il documento del workflow al primo accesso, dal vecchio documento condiviso. */
async function seedWorkflow(ref: DocumentReference): Promise<void> {
  let seed: Workflow = createDefaultWorkflow();
  try {
    const previous = await getDoc(doc(getDb(), "workflows", "main"));
    const parsed = previous.exists()
      ? parseWorkflowDoc(previous.data() as Record<string, unknown>)
      : null;
    if (parsed) seed = parsed;
  } catch {
    // Il vecchio documento non è leggibile: si parte dalla catena iniziale.
  }
  await setDoc(ref, toWorkflowDoc(seed), { merge: true });
}

/**
 * Subscribe to the shared workflow document in Firestore.
 * Returns an unsubscribe function. Falls back to no-op when Firebase is not configured.
 */
export function subscribeWorkflow(
  uid: string,
  onNext: (workflow: Workflow) => void,
  onError?: (error: Error) => void,
): () => void {
  if (!isFirebaseConfigured || !uid) return () => {};
  let unsubscribe: Unsubscribe | null = null;
  try {
    const ref = doc(getDb(), "workflows", uid);
    unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          // Primo accesso di questo account: crea il documento una volta sola.
          // Se la scrittura è rifiutata, la pagina mostra l'errore esatto.
          void seedWorkflow(ref).catch((error) => {
            console.warn("workflow_seed_failed", (error as Error).message);
            onError?.(error as Error);
          });
          return;
        }
        const parsed = parseWorkflowDoc(snap.data() as Record<string, unknown>);
        if (parsed) onNext(parsed);
      },
      (error) => {
        console.warn("workflow_subscribe_failed", (error as Error).message);
        onError?.(error as Error);
      },
    );
  } catch (error) {
    console.warn("workflow_subscribe_failed", (error as Error).message);
    onError?.(error as Error);
  }
  return () => {
    try {
      unsubscribe?.();
    } catch {
      // ignore
    }
  };
}
