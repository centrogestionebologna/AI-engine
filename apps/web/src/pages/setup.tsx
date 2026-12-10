import { useState } from "react";
import { Link } from "react-router-dom";
import { CircleAlert, ExternalLink } from "lucide-react";
import { isFirebaseConfigured, firebaseConfig } from "../lib/config";
import { useAuth } from "../lib/auth";
import { getFirebaseAuth } from "../lib/firebase";
import { adminApi } from "../lib/admin-api";
import { errorMessage } from "../lib/utils";
import { Alert, Button, Card, buttonClasses } from "../components/ui";

const webVars = [
  ["VITE_FIREBASE_API_KEY", "API key del progetto Firebase (web app)."],
  ["VITE_FIREBASE_AUTH_DOMAIN", "Dominio di autenticazione, es. progetto.firebaseapp.com."],
  ["VITE_FIREBASE_PROJECT_ID", "ID del progetto."],
  ["VITE_FIREBASE_APP_ID", "App ID della web app."],
  ["VITE_API_BASE_URL", "URL del backend su Render, es. https://reel-trial-api.onrender.com."],
  ["VITE_FIREBASE_REGION", "Regione delle functions, default europe-west1."],
  ["VITE_TURNSTILE_SITE_KEY", "Site key Cloudflare Turnstile (consigliata)."],
];

const backendVars = [
  ["FIREBASE_SERVICE_ACCOUNT_JSON", "Chiave JSON del service account Firebase, su una riga."],
  ["APP_URL", "URL pubblico della webapp."],
  ["STORAGE_ENDPOINT", "Endpoint S3 di Supabase Storage."],
  ["STORAGE_BUCKET", "Nome del bucket, es. media."],
  ["STORAGE_ACCESS_KEY_ID / SECRET", "Chiavi S3 generate in Supabase."],
  ["IG_APP_ID / IG_REDIRECT_URI", "Instagram Login; il redirect punta a /instagram/callback."],
  ["TICK_SECRET", "Password per il tick esterno che tiene sveglio il server."],
  ["TASKS_SHARED_SECRET", "Firma il render interno (facoltativa)."],
  ["BOOTSTRAP_ADMIN_EMAIL", "Email del primo amministratore."],
];

export function SetupPage() {
  const { user } = useAuth();
  const [booting, setBooting] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);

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
            Lo stack usa Firebase Spark (sessione automatica e database), un server Node su Render (funzioni e FFmpeg)
            e Supabase Storage (video). Nessun servizio chiede una carta.
          </p>
        </div>

        <Alert tone="neutral" title="Gratis, con limiti">
          Render spegne il servizio dopo 15 minuti senza richieste. Un cron esterno chiama <code>/internal/tick</code>{" "}
          ogni minuto per tenerlo sveglio ed eseguire la coda. Supabase Free dà 1 GB di spazio e file fino a 50 MB.
          L'analisi Instagram richiede l'approvazione di Meta: la verifica con documento la gestisci tu.
        </Alert>

        {isFirebaseConfigured ? (
          <Alert tone="success" title="Firebase è configurato">
            La webapp può accedere. Se il backend non risponde, controlla i log del servizio Render.
          </Alert>
        ) : (
          <Alert tone="warn" title="Firebase non è configurato">
            Imposta le variabili VITE_FIREBASE_* e ricostruisci la webapp, oppure scrivi la config in{" "}
            <code>apps/web/public/runtime-config.json</code>. Finché mancano, i dati non si possono leggere né scrivere.
            <p className="mt-2 text-[11px]">
              Mancano: {[!firebaseConfig.apiKey && "VITE_FIREBASE_API_KEY", !firebaseConfig.authDomain && "VITE_FIREBASE_AUTH_DOMAIN", !firebaseConfig.projectId && "VITE_FIREBASE_PROJECT_ID", !firebaseConfig.appId && "VITE_FIREBASE_APP_ID"].filter(Boolean).join(", ") || "nessuna (controlla il build)"}.
            </p>
          </Alert>
        )}

        <Card className="p-5">
          <h2 className="text-sm font-semibold">1. Firebase Spark (login e database)</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-muted">
            <li>Crea un progetto su console.firebase.google.com. Tieni il piano Spark: non serve una carta.</li>
            <li>Abilita Authentication e attiva il metodo <strong>Anonimo</strong>: la sessione parte da sola, senza login.</li>
            <li>Crea Firestore in modalità produzione e pubblica le regole del repository.</li>
            <li>Genera una chiave del service account e incollala in FIREBASE_SERVICE_ACCOUNT_JSON su Render.</li>
          </ol>
          <ul className="mt-3 space-y-2 text-xs">
            {webVars.map(([name, description]) => (
              <li key={name} className="rounded-lg border border-line bg-elevated/40 px-3 py-2">
                <code className="text-fg">{name}</code>
                <p className="text-muted">{description}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">2. Backend su Render (gratis, senza carta)</h2>
          <p className="mt-1 text-xs text-muted">
            Crea un Web Service dal repository con runtime Docker. Render legge il Dockerfile alla radice. Imposta le
            variabili qui sotto e copia l'URL pubblico in VITE_API_BASE_URL.
          </p>
          <ul className="mt-3 space-y-2 text-xs">
            {backendVars.map(([name, description]) => (
              <li key={name} className="rounded-lg border border-line bg-elevated/40 px-3 py-2">
                <code className="text-fg">{name}</code>
                <p className="text-muted">{description}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">3. Supabase Storage (video)</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-muted">
            <li>Crea un progetto Supabase Free. Non serve una carta.</li>
            <li>Crea un bucket privato <code>media</code>.</li>
            <li>Genera una chiave S3 (Storage → S3 access keys) e incolla ID e secret su Render.</li>
            <li>Imposta STORAGE_ENDPOINT con l'endpoint S3 del progetto e STORAGE_REGION con la sua regione.</li>
            <li>Se l'upload dal browser fallisce, abilita le origini CORS del bucket per il dominio web.</li>
          </ol>
          <p className="mt-2 text-xs text-muted">
            Il piano Free accetta file fino a 50 MB. La webapp rifiuta i video più grandi.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">4. Coda e tick esterno</h2>
          <p className="mt-1 text-xs text-muted">
            Crea un cron gratuito (per esempio cron-job.org) che ogni minuto invia un POST a{" "}
            <code>https://&lt;servizio&gt;.onrender.com/internal/tick</code> con header{" "}
            <code>x-tick-secret</code>. Il tick tiene sveglio il server e pubblica i post dovuti.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">5. Instagram e primo admin</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-muted">
            <li>Nell'app Meta imposta il redirect <code>https://&lt;servizio&gt;.onrender.com/instagram/callback</code>.</li>
            <li>Completa la verifica e l'App Review con il tuo account, come hai indicato.</li>
            <li>Imposta BOOTSTRAP_ADMIN_EMAIL e attiva il ruolo admin qui sotto.</li>
            <li>Esci e rientra, poi apri /admin e carica il playbook.</li>
          </ol>

          {user ? (
            <div className="mt-3 rounded-xl border border-line bg-elevated/40 p-3">
              <p className="text-xs text-muted">
                Sei collegato come {user.email}. Il pulsante funziona solo se l'email coincide con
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
          <p className="mt-3 text-xs text-muted">
            L'account admin resta utile solo per le impostazioni del motore e del playbook.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">6. Controlli finali</h2>
          <ul className="mt-3 space-y-1.5 text-xs text-muted">
            <li className="flex gap-1.5"><CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Aggiungi il dominio web alle origini CORS e ai domini autorizzati Firebase.</li>
            <li className="flex gap-1.5"><CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Verifica che il bucket Supabase sia privato e che gli URL firmati scadano.</li>
            <li className="flex gap-1.5"><CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Prova il tick e controlla i log Render per errori FFmpeg.</li>
            <li className="flex gap-1.5"><CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Tieni la retention a 14 giorni: lo spazio gratuito è 1 GB.</li>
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
