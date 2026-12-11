import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  CircleAlert,
  Database,
  ExternalLink,
  Flame,
  Instagram,
  KeyRound,
  Play,
  Plug,
  RefreshCw,
  Save,
  Server,
  Timer,
  Workflow as WorkflowIcon,
} from "lucide-react";
import {
  clearBrowserFirebaseConfig,
  firebaseConfig,
  getApiBaseUrl,
  getApiBaseUrlSource,
  hasBrowserFirebaseConfig,
  isFirebaseConfigured,
  saveBrowserFirebaseConfig,
  setApiBaseUrl,
  useApiBaseUrl,
} from "../lib/config";
import { api, checkBackend, type SetupStatus } from "../lib/api";
import { useAuth } from "../lib/auth";
import { getFirebaseAuth } from "../lib/firebase";
import { adminApi } from "../lib/admin-api";
import { errorMessage } from "../lib/utils";
import { setupSections } from "../lib/setup-fields";
import { createDefaultWorkflow, saveWorkflow } from "../lib/workflow";
import { SetupKeyForm } from "../components/setup-key-form";
import { Alert, Badge, Button, Card, Field, Input, Label, buttonClasses } from "../components/ui";

const sourceLabels = {
  browser: "salvato in questo browser",
  "runtime-config": "letto da runtime-config.json",
  build: "letto dalla variabile di build VITE_API_BASE_URL",
  none: "nessun URL impostato",
} as const;

const emptyFirebaseForm = { apiKey: "", authDomain: "", projectId: "", appId: "" };

export function SetupPage() {
  const { user } = useAuth();
  const currentApiBaseUrl = useApiBaseUrl();
  const [url, setUrl] = useState(currentApiBaseUrl);
  const [urlBusy, setUrlBusy] = useState<"save" | "check" | null>(null);
  const [urlFeedback, setUrlFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [firebaseForm, setFirebaseForm] = useState(emptyFirebaseForm);
  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const [workflowNote, setWorkflowNote] = useState<string | null>(null);
  const [booting, setBooting] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    if (!getApiBaseUrl()) {
      setStatus(null);
      setStatusError(null);
      return;
    }
    if (!user) {
      // Wait for anonymous sign-in to finish before calling the backend.
      return;
    }
    setStatusBusy(true);
    try {
      setStatus(await api.getSetupStatus());
      setStatusError(null);
    } catch (caught) {
      setStatus(null);
      setStatusError(errorMessage(caught));
    } finally {
      setStatusBusy(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadStatus();
  }, [currentApiBaseUrl, loadStatus, user]);

  const configured = (key: string) => Boolean(status?.keys.find((item) => item.key === key)?.configured);

  const saveBackendUrl = (event: FormEvent) => {
    event.preventDefault();
    const saved = setApiBaseUrl(url);
    setUrl(saved);
    setUrlFeedback({
      ok: Boolean(saved),
      text: saved
        ? `URL salvato: ${saved}. Vale subito, senza ricaricare la pagina.`
        : "URL rimosso. L'app usa apiBaseUrl di runtime-config.json o VITE_API_BASE_URL.",
    });
  };

  const verifyBackend = async () => {
    if (!getApiBaseUrl()) {
      setUrlFeedback({ ok: false, text: "Prima salva l'URL del backend, poi verifica la connessione." });
      return;
    }
    setUrlBusy("check");
    setUrlFeedback(null);
    try {
      const health = await checkBackend();
      setUrlFeedback({
        ok: health.ok,
        text: `${health.message} URL: ${health.url || "non impostato"}${
          health.body ? ` · Risposta: ${health.body.slice(0, 300)}` : ""
        }`,
      });
      if (health.ok) await loadStatus();
    } catch (caught) {
      setUrlFeedback({ ok: false, text: errorMessage(caught) });
    } finally {
      setUrlBusy(null);
    }
  };

  const saveFirebase = (event: FormEvent) => {
    event.preventDefault();
    const missing = Object.entries(firebaseForm)
      .filter(([, value]) => !value.trim())
      .map(([key]) => key);
    if (missing.length > 0) {
      setFirebaseError(`Servono tutti e quattro i valori: mancano ${missing.join(", ")}.`);
      return;
    }
    saveBrowserFirebaseConfig(firebaseForm);
    setFirebaseError(null);
    window.location.reload();
  };

  const prepareWorkflow = () => {
    const activeAi = new Set<string>();
    if (configured("OPENAI_API_KEY")) activeAi.add("chatgpt");
    if (configured("ANTHROPIC_API_KEY")) activeAi.add("claude");
    if (configured("GEMINI_API_KEY")) activeAi.add("gemini");
    if (configured("MISTRAL_API_KEY")) activeAi.add("mistral");
    if (configured("GROQ_API_KEY")) activeAi.add("groq");
    if (configured("OPENROUTER_API_KEY")) activeAi.add("openrouter");
    if (configured("NVIDIA_API_KEY")) activeAi.add("nvidia");
    const next = createDefaultWorkflow();
    next.nodes = next.nodes.map((node) => ({ ...node, connected: true, done: activeAi.has(node.provider) }));
    const note =
      activeAi.size > 0
        ? `Workflow creato con ${next.nodes.length} passi. Attivi in Esegui: ${Array.from(activeAi).join(", ")}.`
        : "Workflow creato, ma nessuna chiave AI è impostata: i nodi AI restano in Solo test.";
    void saveWorkflow(next).then(
      () => setWorkflowNote(note),
      (error: unknown) =>
        setWorkflowNote(
          `Workflow non salvato sul server: ${error instanceof Error ? error.message : String(error)}`,
        ),
    );
  };

  const bootstrap = async () => {
    setBooting(true);
    setBootError(null);
    try {
      await adminApi.bootstrap();
      await getFirebaseAuth().currentUser?.getIdToken(true);
      window.location.assign("/admin");
    } catch (caught) {
      setBootError(errorMessage(caught));
    } finally {
      setBooting(false);
    }
  };

  return (
    <div className="container-page py-12 lg:py-16">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <p className="eyebrow">Configurazione</p>
          <h1 className="mt-2 text-3xl font-semibold">Configurazione del motore</h1>
          <p className="mt-3 text-sm text-muted">
            Inserisci i valori nei form: l'app li salva nel tuo database e il backend li usa subito. Restano fuori dal
            repository. Lo stack usa Firebase Spark, un server Node su Render (funzioni e FFmpeg) e Supabase Storage
            (video). Nessun servizio chiede una carta.
          </p>
        </div>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <KeyRound className="h-4 w-4" /> Stato del motore
            </h2>
            <Button variant="outline" size="sm" loading={statusBusy} onClick={() => void loadStatus()}>
              <RefreshCw className="h-3.5 w-3.5" /> Aggiorna stato
            </Button>
          </div>
          {!currentApiBaseUrl ? (
            <p className="mt-2 text-xs text-muted">
              Salva l'URL del backend qui sotto. Dopo, questa scheda mostra quali valori ci sono e quali mancano.
            </p>
          ) : null}
          {status ? (
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {setupSections.map((section) => {
                const keys = section.fields.filter((field) => !field.optional).map((field) => field.key);
                const present = keys.filter((key) => configured(key)).length;
                return (
                  <Badge key={section.id} tone={present === keys.length ? "success" : present > 0 ? "warn" : "neutral"}>
                    {section.title}: {present}/{keys.length}
                  </Badge>
                );
              })}
              <span className="text-muted">
                letto alle{" "}
                {new Date(status.checkedAt).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          ) : null}
          {statusError ? (
            <Alert tone="danger" title="Stato non leggibile">
              <span className="break-words">{statusError}</span>
              <p className="mt-1 text-[11px]">
                Controlla che il backend risponda e che FIREBASE_SERVICE_ACCOUNT_JSON sia impostato su Render.
              </p>
            </Alert>
          ) : null}
          <p className="mt-3 text-[11px] text-muted">
            I valori salvati dall'app finiscono in <code>engineSecrets/config</code> nel tuo Firestore. Le regole
            Firestore bloccano la lettura dal browser: li legge solo il backend con le credenziali di servizio.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Plug className="h-4 w-4" /> Backend: inserisci qui l'URL
          </h2>
          <p className="mt-1 text-xs text-muted">
            È lo stesso valore di <code>VITE_API_BASE_URL</code> o di <code>apiBaseUrl</code> in{" "}
            <code>runtime-config.json</code>. Lo salvi in questo browser e vale subito, senza rifare la build.
          </p>
          <form className="mt-3 space-y-2" onSubmit={saveBackendUrl}>
            <Label htmlFor="api-base-url">URL del backend Render</Label>
            <Input
              id="api-base-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://reel-trial-api.onrender.com"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
            />
            <p className="text-[11px] text-muted">
              Lo trovi su Render → servizio <code>reel-trial-api</code> → in alto, sotto il nome. Non è un segreto.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm">
                <Save className="h-3.5 w-3.5" /> Salva URL
              </Button>
              <Button type="button" variant="outline" size="sm" loading={urlBusy === "check"} onClick={() => void verifyBackend()}>
                Verifica connessione
              </Button>
              {getApiBaseUrlSource() === "browser" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setApiBaseUrl("");
                    setUrl(getApiBaseUrl());
                    setUrlFeedback({ ok: true, text: "URL salvato rimosso da questo browser." });
                  }}
                >
                  Rimuovi URL salvato
                </Button>
              ) : null}
            </div>
          </form>
          <p className="mt-3 text-[11px] text-muted">
            URL attivo: <code>{currentApiBaseUrl || "nessuno"}</code> ({sourceLabels[getApiBaseUrlSource()]}).
          </p>
          <p className="mt-1 text-[11px] text-muted">
            Se non salvi l'URL in questo browser, l'app usa quello in <code>runtime-config.json</code>, condiviso tra
            tutti i dispositivi (telefono compreso).
          </p>
          <p className="mt-1 text-[11px] text-muted">
            Il servizio gratuito di Render dorme dopo 15 minuti senza traffico. La prima verifica può durare fino a un
            minuto: la pagina aspetta da sola e riprova una volta.
          </p>
          {urlFeedback ? (
            <Alert tone={urlFeedback.ok ? "success" : "danger"} title={urlFeedback.ok ? "Backend" : "Connessione non riuscita"}>
              <span className="break-words">{urlFeedback.text}</span>
            </Alert>
          ) : null}
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Flame className="h-4 w-4" /> Firebase per il browser (login e lettura dati)
          </h2>
          <p className="mt-1 text-xs text-muted">
            Firebase Console → Impostazioni progetto → Le tue app → Config. Incolla i quattro valori: l'app li salva in
            questo browser, senza build. Sono valori pubblici, non segreti.
          </p>
          {isFirebaseConfigured ? (
            <p className="mt-2 text-xs font-medium text-ok">Firebase risulta configurato e la sessione può partire.</p>
          ) : (
            <p className="mt-2 text-xs font-medium text-danger">
              Firebase non è configurato: la sessione non parte. Compila il form e ricarica.
            </p>
          )}
          <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={saveFirebase}>
            <Field label="API key" htmlFor="fb-api-key" hint="Inizia con AIza.">
              <Input
                id="fb-api-key"
                value={firebaseForm.apiKey}
                onChange={(event) => setFirebaseForm({ ...firebaseForm, apiKey: event.target.value })}
                placeholder={firebaseConfig.apiKey ? "•••••• già impostata" : "AIza…"}
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <Field label="Auth domain" htmlFor="fb-auth-domain" hint="Di solito <progetto>.firebaseapp.com.">
              <Input
                id="fb-auth-domain"
                value={firebaseForm.authDomain}
                onChange={(event) => setFirebaseForm({ ...firebaseForm, authDomain: event.target.value })}
                placeholder="ai-engine-b31c0.firebaseapp.com"
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <Field label="Project ID" htmlFor="fb-project-id" hint="Il nome tecnico del progetto.">
              <Input
                id="fb-project-id"
                value={firebaseForm.projectId}
                onChange={(event) => setFirebaseForm({ ...firebaseForm, projectId: event.target.value })}
                placeholder="ai-engine-b31c0"
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <Field label="App ID" htmlFor="fb-app-id" hint="Formato 1:1234567890:web:abcdef.">
              <Input
                id="fb-app-id"
                value={firebaseForm.appId}
                onChange={(event) => setFirebaseForm({ ...firebaseForm, appId: event.target.value })}
                placeholder="1:1234567890:web:abcdef"
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="submit" size="sm">
                <Save className="h-3.5 w-3.5" /> Salva e ricarica
              </Button>
              {hasBrowserFirebaseConfig() ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearBrowserFirebaseConfig();
                    window.location.reload();
                  }}
                >
                  Rimuovi config salvata
                </Button>
              ) : null}
              <a
                href="https://console.firebase.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses("ghost", "sm")}
              >
                Apri Firebase <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </form>
          {firebaseError ? <p className="mt-2 text-xs font-medium text-danger">{firebaseError}</p> : null}
                      <p className="mt-3 text-[11px] text-muted">
            I valori si salvano in <code>ai-engine.firebase.v1</code> in questo browser e sovrascrivono quelli di{" "}
            <code>runtime-config.json</code>. I valori già presenti in <code>runtime-config.json</code> (come quelli
            attuali) sono condivisi tra tutti i dispositivi: sul telefono non serve reinserirli.
          </p>
        </Card>

        {setupSections.map((section) => (
          <Card className="p-5" key={section.id}>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              {section.id === "ai" ? (
                <KeyRound className="h-4 w-4" />
              ) : section.id === "instagram" ? (
                <Instagram className="h-4 w-4" />
              ) : section.id === "storage" ? (
                <Database className="h-4 w-4" />
              ) : section.id === "engine" ? (
                <Timer className="h-4 w-4" />
              ) : (
                <WorkflowIcon className="h-4 w-4" />
              )}
              {section.title}
            </h2>
            <p className="mt-1 text-xs text-muted">{section.description}</p>
            <SetupKeyForm section={section} status={status} backendUrl={currentApiBaseUrl} onSaved={() => void loadStatus()} />
          </Card>
        ))}

        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Play className="h-4 w-4" /> Workflow in automatico
          </h2>
          <p className="mt-1 text-xs text-muted">
            Crea la catena completa video → AI → Render → Instagram → metriche, collega tutti i passi e attiva in Esegui
            i provider AI che hanno una chiave.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="accent" onClick={prepareWorkflow}>
              <WorkflowIcon className="h-3.5 w-3.5" /> Prepara il workflow
            </Button>
            <Link to="/" className={buttonClasses("outline", "sm")}>
              Apri la mappa
            </Link>
          </div>
          {workflowNote ? <p className="mt-2 text-xs font-medium text-ok">{workflowNote}</p> : null}
        </Card>

        <Alert tone="neutral" title="Gratis, con limiti">
          Render spegne il servizio dopo 15 minuti senza richieste. Un cron esterno chiama <code>/internal/tick</code>{" "}
          ogni minuto per tenerlo sveglio ed eseguire la coda. Supabase Free dà 1 GB di spazio e file fino a 50 MB.
          L'analisi Instagram richiede l'approvazione di Meta: la verifica con documento la gestisci tu.
        </Alert>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Server className="h-4 w-4" /> 1. Render: crea il servizio (una volta sola)
          </h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-muted">
            <li>
              Apri{" "}
              <a href="https://dashboard.render.com" target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-2">
                Render
              </a>{" "}
              → New → Web Service → collega il repository <code>centrogestionebologna/AI-engine</code>.
            </li>
            <li>Runtime Docker, piano Free, regione Frankfurt. Render legge <code>render.yaml</code> e il Dockerfile alla radice.</li>
            <li>
              In Environment metti <code>FIREBASE_SERVICE_ACCOUNT_JSON</code>: è l'unico valore che deve restare su
              Render, perché il backend lo usa per leggere il database.
            </li>
            <li>Attendi il deploy, copia l'URL pubblico e incollalo nella scheda Backend qui sopra.</li>
            <li>Tutti gli altri valori (AI, Instagram, storage, tick, notifiche) li gestisci dai form di questa pagina.</li>
          </ol>
          <p className="mt-2 text-[11px] text-muted">
            Per la chiave di servizio: Firebase Console → Impostazioni progetto → Account di servizio → Genera nuova
            chiave privata. Incolla il JSON su una riga. Non condividerlo e non salvarlo nel repository.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">2. Firebase: progetto, login e database</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-muted">
            <li>Crea un progetto su console.firebase.google.com. Piano Spark: nessuna carta.</li>
            <li>Authentication → Sign-in method → attiva <strong>Anonimo</strong>. La sessione parte da sola.</li>
            <li>Firestore Database → Create database → modalità produzione. Pubblica le regole del repository.</li>
            <li>Impostazioni progetto → Le tue app → Config: copia i quattro valori nel form Firebase qui sopra.</li>
            <li>Account di servizio → Genera chiave privata: incolla il JSON in FIREBASE_SERVICE_ACCOUNT_JSON su Render.</li>
          </ol>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">3. Supabase: bucket e chiavi S3</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-muted">
            <li>Crea un progetto Supabase Free. Nessuna carta.</li>
            <li>Storage → New bucket → nome <code>media</code>, privato.</li>
            <li>Storage → S3 access keys → Create key. Incolla ID e secret nel form Supabase qui sopra.</li>
            <li>Copia endpoint S3 e regione: sono in Project Settings → Storage.</li>
            <li>Se l'upload dal browser fallisce, abilita CORS del bucket per il dominio della webapp.</li>
          </ol>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">4. Cron: tieni sveglio il backend</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-muted">
            <li>
              Apri{" "}
              <a href="https://cron-job.org" target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-2">
                cron-job.org
              </a>{" "}
              → Create cronjob → ogni minuto.
            </li>
            <li>
              URL: <code>{currentApiBaseUrl ? `${currentApiBaseUrl}/internal/tick` : "https://<servizio>.onrender.com/internal/tick"}</code>{" "}
              con metodo POST.
            </li>
            <li>Header <code>x-tick-secret</code> con il valore di TICK_SECRET (il campo si genera nel form Motore).</li>
            <li>La risposta deve essere <code>{`{"ok":true}`}</code>. Se è 401, il segreto non coincide.</li>
          </ol>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">5. Instagram e primo admin</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-muted">
            <li>Account Instagram Business o Creator: un account personale non può pubblicare con l'API.</li>
            <li>
              Meta for Developers → Create app → prodotto Instagram. Nel campo redirect incolla il valore di{" "}
              <code>IG_REDIRECT_URI</code> generato nel form Instagram.
            </li>
            <li>Imposta IG_APP_ID e IG_APP_SECRET nel form. Completa App Review e verifica con documento.</li>
            <li>Collega l'account da Impostazioni → Collega Instagram.</li>
            <li>Scrivi la tua email in BOOTSTRAP_ADMIN_EMAIL e premi il pulsante qui sotto, poi esci e rientra.</li>
          </ol>
          {user ? (
            <div className="mt-3 rounded-xl border border-line bg-elevated/40 p-3">
              <p className="text-xs text-muted">
                Sei collegato come {user.email ?? "utente anonimo"}. Il pulsante funziona solo se l'email coincide con
                BOOTSTRAP_ADMIN_EMAIL.
              </p>
              <Button variant="outline" size="sm" className="mt-2" loading={booting} onClick={() => void bootstrap()}>
                Attiva il ruolo admin su questo account
              </Button>
              {bootError ? <p className="mt-2 text-xs font-medium text-danger">{bootError}</p> : null}
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted">Accedi con l'email configurata per attivare il ruolo.</p>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 className="h-4 w-4" /> 6. Controlli finali
          </h2>
          <ul className="mt-3 space-y-1.5 text-xs text-muted">
            <li className="flex gap-1.5">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Aggiungi il dominio web alle origini CORS e ai
              domini autorizzati Firebase.
            </li>
            <li className="flex gap-1.5">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Verifica che il bucket Supabase sia privato e che
              gli URL firmati scadano.
            </li>
            <li className="flex gap-1.5">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Premi Verifica sulla mappa: backend, Instagram e
              chiavi AI devono risultare pronti.
            </li>
            <li className="flex gap-1.5">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Tieni la retention a 14 giorni: lo spazio
              gratuito è 1 GB.
            </li>
          </ul>
        </Card>

        <div className="flex flex-wrap gap-2">
          <Link to="/" className={buttonClasses("primary", "md")}>
            Torna alla mappa
          </Link>
          <Link to="/app" className={buttonClasses("outline", "md")}>
            I tuoi lotti
          </Link>
          <a
            href="https://render.com/docs/docker"
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses("ghost", "md")}
          >
            Documentazione Render <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
