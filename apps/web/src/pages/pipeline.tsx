import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, Film, GitBranch, ShieldCheck } from "lucide-react";
import { LIMITS } from "@app/shared";
import { appName, isFirebaseConfigured, useApiBaseUrl } from "../lib/config";
import { Badge, Card, buttonClasses } from "../components/ui";

/**
 * Mappa del motore: tutti i pezzi del processo di produzione, in ordine.
 * Ogni nodo dice che cosa fa, dove vive e quali sono i suoi limiti reali.
 */

type Kind = "interfaccia" | "servizio" | "adattatore" | "motore" | "controllo" | "dato";

interface Node {
  name: string;
  kind: Kind;
  text: string;
  where: string;
}

interface Stage {
  id: string;
  title: string;
  summary: string;
  nodes: Node[];
}

const kindTone: Record<Kind, "neutral" | "brand" | "accent" | "success" | "warn"> = {
  interfaccia: "neutral",
  servizio: "brand",
  adattatore: "accent",
  motore: "success",
  controllo: "warn",
  dato: "neutral",
};

const stages: Stage[] = [
  {
    id: "ingresso",
    title: "Ingresso",
    summary: "Il video che scegli tu, con i controlli fatti nel browser.",
    nodes: [
      {
        name: "VideoDropzone",
        kind: "interfaccia",
        text: `Trascini un file MP4 o MOV. Il browser legge durata e risoluzione prima di caricare qualsiasi cosa.`,
        where: "apps/web/src/components/video-dropzone.tsx",
      },
      {
        name: "Regole di validazione",
        kind: "controllo",
        text: `Massimo ${LIMITS.maxDurationSeconds} secondi, ${Math.round(LIMITS.maxVideoBytes / (1024 * 1024))} MB, solo MP4/MOV. Un file fuori regola viene rifiutato subito.`,
        where: "packages/shared/src/validation.ts",
      },
      {
        name: "Parametri del lotto",
        kind: "interfaccia",
        text: `Titolo, livello di trasformazione (leggero, medio, forte) e numero di varianti, fino a ${LIMITS.maxVariantsPerBatch}.`,
        where: "/app/lotti/nuovo",
      },
      {
        name: "Fonte social (automatica)",
        kind: "adattatore",
        text: "Post, metriche e commenti raccolti dai social entrano nel motore in parallelo al video sorgente. Serve un adattatore nel backend.",
        where: "social-input (workflow)",
      },
      {
        name: "Generatore di varianti",
        kind: "motore",
        text: "Da livello e seme ricava zoom, rotazione, colore, temperatura, velocità, taglio e codifica. Stessi valori, stesso risultato.",
        where: "packages/shared/src/variants.ts",
      },
    ],
  },
  {
    id: "api",
    title: "Ingresso nel backend",
    summary: "Il browser parla con un solo client; il server decide che cosa è permesso.",
    nodes: [
      {
        name: "Client REST",
        kind: "adattatore",
        text: "Ogni azione passa da /api/call/:nome. L'URL del backend si imposta in Configurazione: se il backend non risponde, l'errore torna all'interfaccia.",
        where: "apps/web/src/lib/api.ts",
      },
      {
        name: "Server Express",
        kind: "servizio",
        text: "Un endpoint per ogni funzione: lotti, anteprime, conferma, metriche, account, admin. Health check su /health.",
        where: "functions/src/server.ts",
      },
      {
        name: "Firebase Auth",
        kind: "servizio",
        text: "Il server valida il token a ogni chiamata. La sessione parte da sola, senza schermata di accesso.",
        where: "firebase/auth · functions/src/server.ts",
      },
      {
        name: "Firestore",
        kind: "dato",
        text: "Collezioni: users, batches, variants, scheduledPosts, metrics, igAccounts, pageProfiles, playbookRules, engineSettings, auditLogs.",
        where: "Firestore (progetto Firebase)",
      },
    ],
  },
  {
    id: "storage",
    title: "Archivio dei file",
    summary: "Upload diretto allo spazio privato, senza far passare i video dal server.",
    nodes: [
      {
        name: "Supabase Storage (S3)",
        kind: "servizio",
        text: "Bucket privato per originali, varianti e miniature. Piano Free: 1 GB, file fino a 50 MB. Nessuna carta.",
        where: "STORAGE_ENDPOINT · STORAGE_BUCKET",
      },
      {
        name: "URL firmati",
        kind: "adattatore",
        text: "Il server firma un PUT per l'upload e un GET a scadenza per l'anteprima e il download. Nessun file è pubblico.",
        where: "functions/src/lib/storage.ts",
      },
      {
        name: "Retention",
        kind: "controllo",
        text: `Originali e varianti non scelte si eliminano dopo ${LIMITS.retentionDays} giorni. Il job gira una volta al giorno.`,
        where: "cleanupRetention · 03:00 UTC",
      },
    ],
  },
  {
    id: "render",
    title: "Render",
    summary: "FFmpeg trasforma i parametri in MP4 pronti per Instagram.",
    nodes: [
      {
        name: "Lettura del file",
        kind: "adattatore",
        text: "Legge durata, risoluzione, codec e presenza dell'audio dal banner di FFmpeg, poi prepara il lavoro.",
        where: "probeVideo · functions/src/lib/render.ts",
      },
      {
        name: "Catena di filtri",
        kind: "motore",
        text: "Ritaglio 9:16, zoom, rotazione, colore, temperatura, velocità, audio a 48 kHz, formato yuv420p.",
        where: "buildFilter · buildRenderArgs",
      },
      {
        name: "Codifica",
        kind: "motore",
        text: "H.264, 30 fps, AAC 128 kb/s, faststart. Massimo 90 secondi per variante.",
        where: "renderVariant",
      },
      {
        name: "Coda dei lavori",
        kind: "servizio",
        text: "Con Cloud Tasks il render gira fuori dalla chiamata. Senza coda, il render parte dentro il server.",
        where: "functions/src/lib/tasks.ts",
      },
      {
        name: "Miniatura",
        kind: "adattatore",
        text: "Un fotogramma a 480 px di larghezza per la griglia di anteprima.",
        where: "renderThumbnail",
      },
      {
        name: "Controllo qualità",
        kind: "controllo",
        text: "Nitidezza minima, quota di frame neri e loudness in LUFS. Una variante fuori soglia non va avanti.",
        where: "EngineSettings.qualityGate",
      },
    ],
  },
  {
    id: "scelta",
    title: "Scelta",
    summary: "Guardi, confronti e confermi: niente parte da solo.",
    nodes: [
      {
        name: "Anteprime",
        kind: "interfaccia",
        text: "Griglia di varianti con miniatura, player e download MP4, lette con URL firmati.",
        where: "/app/lotti/:id",
      },
      {
        name: "Didascalie",
        kind: "motore",
        text: "Testo suggerito per ogni variante, con hashtag entro il limite; resta modificabile a mano.",
        where: "packages/shared/src/captions.ts",
      },
      {
        name: "Slot orari",
        kind: "controllo",
        text: "Proposta di orari entro 1 invio all'ora e 10 ogni 24 ore, con arrotondamento allo slot libero.",
        where: "packages/shared/src/scheduling.ts",
      },
      {
        name: "Conferma esplicita",
        kind: "controllo",
        text: "Una sola conferma trasforma la selezione in post in coda. Senza conferma non parte nessun invio.",
        where: "confirmSchedule",
      },
    ],
  },
  {
    id: "pubblicazione",
    title: "Pubblicazione",
    summary: "La coda parla con Instagram, un post alla volta.",
    nodes: [
      {
        name: "Tick della coda",
        kind: "servizio",
        text: "Il server controlla i post dovuti ogni minuto. Un cron esterno chiama /internal/tick e tiene sveglio Render Free.",
        where: "publishScheduler · /internal/tick",
      },
      {
        name: "OAuth Instagram",
        kind: "adattatore",
        text: "Login con state firmato HMAC e scadenza di 10 minuti. Il token di lunga durata vive 60 giorni e si rinnova da solo.",
        where: "buildAuthUrl · signState · refreshLongLivedToken",
      },
      {
        name: "Token cifrati",
        kind: "controllo",
        text: "AES-256-GCM lato server. Il token in chiaro non arriva mai al browser e non finisce nei log.",
        where: "encryptToken · IG_TOKEN_ENC_KEY",
      },
      {
        name: "Reel di prova",
        kind: "adattatore",
        text: "Container REELS con trial_params.graduation_strategy=MANUAL, attesa dello stato FINISHED, poi media_publish.",
        where: "Instagram Graph API v27",
      },
      {
        name: "Errori e riprese",
        kind: "controllo",
        text: "Rate limit e token scaduto non perdono il post: resta in coda e riparte dopo il ricollegamento.",
        where: "instagramHandlers.ts",
      },
    ],
  },
  {
    id: "misura",
    title: "Misura e apprendimento",
    summary: "I numeri tornano indietro e cambiano il piano successivo.",
    nodes: [
      {
        name: "Insights",
        kind: "adattatore",
        text: "Visualizzazioni, copertura, like, commenti, salvataggi e condivisioni per ogni Reel pubblicato.",
        where: "fetchMediaInsights",
      },
      {
        name: "Checkpoint metriche",
        kind: "servizio",
        text: "Una lettura ogni 15 minuti, salvata per fascia oraria. I grafici della pagina Analisi leggono questi dati.",
        where: "pollMetrics · /app/analisi",
      },
      {
        name: "Motore di valutazione",
        kind: "motore",
        text: "Pesi per viste, engagement e ritenzione, emivita dei dati, quota di esplorazione minima e intervalli credibili.",
        where: "packages/shared/src/scoring.ts · /admin/motore",
      },
      {
        name: "Playbook",
        kind: "dato",
        text: "Regole con fonte, livello di evidenza A/B/C e data di revisione. Entrano nel motore solo come priors deboli.",
        where: "/admin/playbook",
      },
      {
        name: "Profilo della pagina",
        kind: "dato",
        text: "Nicchia, pilastri, voce, capacità settimanale e brand kit. Guidano i titoli e le didascalie.",
        where: "/app/studio",
      },
    ],
  },
  {
    id: "piattaforma",
    title: "Piattaforma",
    summary: "Dove gira tutto, con piani gratuiti e senza carte.",
    nodes: [
      {
        name: "Cloudflare Worker",
        kind: "servizio",
        text: "Serve la webapp compilata come sito statico, con le rotte dell'app. Nome del Worker: ai-engine.",
        where: "wrangler.jsonc · apps/web/dist",
      },
      {
        name: "Render Free",
        kind: "servizio",
        text: "Backend Node in Docker con FFmpeg. 512 MB di RAM, si spegne dopo 15 minuti di inattività.",
        where: "Dockerfile · render.yaml",
      },
      {
        name: "Firebase Spark",
        kind: "servizio",
        text: "Auth e Firestore senza carta. Le regole Firestore limitano ogni documento al suo proprietario.",
        where: "firestore.rules",
      },
      {
        name: "Meta / Instagram",
        kind: "servizio",
        text: "App Meta con permessi basic, content_publish e insights. La verifica e l'App Review sono a tuo carico.",
        where: "docs/meta-app-review.md",
      },
      {
        name: "Configurazione",
        kind: "interfaccia",
        text: "Le variabili d'ambiente della webapp e del backend, con i controlli da fare prima di usare l'app.",
        where: "/app/configurazione",
      },
    ],
  },
];

const integrations = [
  "Firebase Auth",
  "Firestore",
  "Supabase Storage (S3)",
  "FFmpeg",
  "Instagram Graph API",
  "Cloud Tasks",
  "Cloudflare Workers",
  "Render",
  "cron esterno",
];

export function PipelineMapPage() {
  const apiBaseUrl = useApiBaseUrl();
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Motore</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl lg:text-4xl">Mappa del processo di produzione</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Come uno Zap: connette più AI e servizi in sequenza per trasformare un video sorgente in un prodotto finale.
            Strumento personale: nessun accesso richiesto, nessuna pagina pubblica.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Trigger", title: "Video sorgente", detail: "File caricato, metadati, durata", icon: "▶" },
              { label: "AI", title: "Analisi e varianti", detail: "LLM + render FFmpeg", icon: "✦" },
              { label: "Servizi", title: "Archivio e coda", detail: "Storage, database, scheduler", icon: "⚙" },
              { label: "Output", title: "Reel + metriche", detail: "Instagram e analisi", icon: "↗" },
            ].map((step, index) => (
              <div key={step.label} className="relative">
                <div className="card p-4">
                  <p className="eyebrow">{step.label}</p>
                  <p className="mt-1 text-lg font-semibold">{step.icon} {step.title}</p>
                  <p className="mt-1 text-xs text-muted">{step.detail}</p>
                </div>
                {index < 3 ? (
                  <div className="hidden items-center justify-center lg:absolute lg:-right-3 lg:top-1/2 lg:flex lg:-translate-y-1/2">
                    <span className="text-xl text-muted">→</span>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
        <Link to="/app/lotti/nuovo" className={buttonClasses("accent", "md")}>
          <Film className="h-4 w-4" /> Nuovo lotto
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-xs text-muted">
        {stages.map((stage, index) => (
          <span key={stage.id} className="inline-flex items-center gap-2">
            <a href={`#${stage.id}`} className="rounded-lg px-1.5 py-1 hover:bg-elevated hover:text-fg">
              {index + 1}. {stage.title}
            </a>
            {index < stages.length - 1 ? <ArrowRight className="h-3 w-3" aria-hidden="true" /> : null}
          </span>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-muted">Stato della sessione</p>
          <p className="mt-1 text-sm font-semibold">
            {isFirebaseConfigured ? "Automatica" : "Firebase non configurato"}
          </p>
          <p className="mt-1 text-xs text-muted">
            {isFirebaseConfigured
              ? "Nessun login: la sessione tecnica parte da sola."
              : "Apri la configurazione e imposta le variabili VITE_FIREBASE_*."}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted">Backend</p>
          <p className="mt-1 truncate text-sm font-semibold">{apiBaseUrl ? "Render collegato" : "Non impostato"}</p>
          <p className="mt-1 truncate text-xs text-muted">{apiBaseUrl || "URL mancante: inseriscilo in Configurazione"}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted">Limiti tecnici</p>
          <p className="mt-1 text-sm font-semibold">
            {LIMITS.maxVariantsPerBatch} varianti · {LIMITS.maxDurationSeconds} s
          </p>
          <p className="mt-1 text-xs text-muted">1 invio all'ora, 10 ogni 24 ore.</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted">Integrazioni attive</p>
          <p className="mt-1 text-sm font-semibold">{integrations.length}</p>
          <p className="mt-1 text-xs text-muted">Servizi, adattatori e controlli elencati sotto.</p>
        </Card>
      </div>

      <div className="space-y-3">
        {stages.map((stage, index) => (
          <div key={stage.id}>
            <section id={stage.id} className="scroll-mt-24">
              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-elevated/40 px-5 py-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-fg text-xs font-semibold text-bg">
                      {index + 1}
                    </span>
                    <div>
                      <h2 className="text-base font-semibold">{stage.title}</h2>
                      <p className="mt-0.5 max-w-xl text-xs text-muted">{stage.summary}</p>
                    </div>
                  </div>
                  <Badge tone="neutral">
                    {stage.nodes.length} {stage.nodes.length === 1 ? "elemento" : "elementi"}
                  </Badge>
                </div>
                <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {stage.nodes.map((node) => (
                    <article key={node.name} className="rounded-xl border border-line bg-bg p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold leading-snug">{node.name}</h3>
                        <Badge tone={kindTone[node.kind]}>{node.kind}</Badge>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-muted">{node.text}</p>
                      <p className="mt-2 break-words font-mono text-[11px] leading-relaxed text-muted/80">{node.where}</p>
                    </article>
                  ))}
                </div>
              </Card>
            </section>
            {index < stages.length - 1 ? (
              <div className="flex justify-center py-1.5" aria-hidden="true">
                <ArrowDown className="h-4 w-4 text-muted" />
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-muted" />
          <h2 className="text-sm font-semibold">Catena completa in una riga</h2>
        </div>
        <p className="mt-3 font-mono text-[11px] leading-relaxed text-muted">
          file → validazione → URL firmato → Supabase → probe → parametri → FFmpeg → qualità → anteprime → didascalie →
          slot → conferma → coda → Instagram → insights → punteggi → prossimo lotto
        </p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {integrations.map((item) => (
            <Badge key={item} tone="neutral">
              {item}
            </Badge>
          ))}
        </div>
      </Card>

      <div className="flex flex-wrap gap-2 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1">
          <ShieldCheck className="h-3.5 w-3.5" /> {appName}: uso personale
        </span>
        <Link to="/app/configurazione" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 hover:text-fg">
          Variabili e controlli
        </Link>
        <Link to="/admin/motore" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 hover:text-fg">
          Pesi e soglie
        </Link>
      </div>
    </div>
  );
}
