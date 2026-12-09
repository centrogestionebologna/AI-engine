import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LEGAL_ADDRESS,
  LEGAL_ENTITY,
  LEGAL_VERSION,
  LIMITS,
  PRIVACY_CONTACT,
  SUPPORT_EMAIL,
  VAT_NUMBER,
} from "@app/shared";
import { appName } from "../lib/config";

const updated = new Intl.DateTimeFormat("it-IT", { day: "2-digit", month: "long", year: "numeric" }).format(
  new Date(LEGAL_VERSION),
);

function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  const location = useLocation();
  const links = [
    { to: "/legal/termini", label: "Termini" },
    { to: "/legal/privacy", label: "Privacy" },
    { to: "/legal/data-deletion", label: "Cancellazione dati" },
  ];

  return (
    <div className="container-page py-12 lg:py-16">
      <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow">Legale</p>
          <h1 className="mt-2 text-2xl font-semibold">{title}</h1>
          <p className="mt-2 text-xs text-muted">Ultimo aggiornamento: {updated}</p>
          <nav className="mt-5 flex gap-2 lg:flex-col" aria-label="Pagine legali">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`rounded-lg px-3 py-2 text-sm ${
                  location.pathname === link.to ? "bg-surface text-fg" : "text-muted hover:bg-elevated hover:text-fg"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </aside>
        <article className="prose-sm max-w-none space-y-5 text-sm leading-relaxed text-muted [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-fg [&_h3]:mt-5 [&_h3]:font-semibold [&_h3]:text-fg [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-fg">
          {children}
        </article>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <LegalShell title="Termini di servizio">
      <p>
        Questi termini regolano l'uso di {appName}, servizio che genera varianti video da un file caricato
        dall'utente e le pubblica su Instagram come Reel di prova tramite API ufficiale. Il fornitore è{" "}
        <strong>{LEGAL_ENTITY}</strong>, {LEGAL_ADDRESS}, P.IVA {VAT_NUMBER}. Contatto: {SUPPORT_EMAIL}.
      </p>

      <h2>1. Oggetto e limiti del servizio</h2>
      <p>
        Il servizio accetta esclusivamente file video caricati direttamente dall'utente (MP4 o MOV, durata massima{" "}
        {LIMITS.maxDurationSeconds} secondi, dimensione massima {Math.round(LIMITS.maxVideoBytes / (1024 * 1024))} MB).
        Non è previsto alcun download da piattaforme
        terze e non esiste una funzione per incollare link.
      </p>
      <p>
        Le varianti vengono pubblicate solo su Instagram, solo come Reel di prova, con un massimo di 10 varianti per
        lotto in questa versione. Il limite di invio è di 1 pubblicazione all'ora e 10 ogni 24 ore per account.
      </p>

      <h2>2. Nessuna pubblicazione senza conferma</h2>
      <p>
        Nessun contenuto viene inviato a Instagram senza una conferma esplicita dell'utente, data nella schermata di
        riepilogo dopo aver visto varianti, slot e didascalie. La conferma autorizza gli invii programmati e può
        essere revocata annullando i post ancora in coda.
      </p>
      <p>
        <strong>Un Reel di prova non viene mai convertito automaticamente in un Reel per i follower.</strong> La
        strategia di graduazione è impostata su manuale e la decisione resta nell'app Instagram.
      </p>

      <h2>3. Nessuna garanzia di risultato</h2>
      <p>
        Non promettiamo visualizzazioni, copertura, follower, engagement o l'accettazione di un video da parte di
        Instagram. Non aggiriamo sistemi di rilevamento, limiti o controlli della piattaforma. I risultati dipendono
        dal contenuto, dall'account e dalle regole di Instagram.
      </p>

      <h2>4. Servizio gratuito</h2>
      <p>
        L'uso dell'app è gratuito. Non ci sono abbonamenti, pagamenti, carte o prove a pagamento. Restano i limiti
        tecnici indicati sopra e i limiti delle API di Instagram.
      </p>
      <p>
        Il servizio dipende da risorse con quota gratuita. Possiamo sospendere nuove elaborazioni se la quota viene
        esaurita, senza addebiti per l'utente.
      </p>

      <h2>5. Obblighi dell'utente</h2>
      <ul>
        <li>Caricare solo video di cui hai i diritti, con il consenso delle persone riprese.</li>
        <li>Usare un account Instagram Business o Creator di tua proprietà.</li>
        <li>Non usare il servizio per contenuti illegali, ingannevoli o che violano le regole di Meta.</li>
        <li>Non tentare di superare i limiti di invio o di automatizzare la conferma.</li>
      </ul>

      <h2>6. Sospensione</h2>
      <p>
        Possiamo sospendere l'accesso in caso di abuso, richieste di piattaforme o obblighi di legge. Non ci sono
        importi da rimborsare perché il servizio è gratuito.
      </p>

      <h2>7. Disponibilità e manutenzione</h2>
      <p>
        Il servizio dipende da fornitori terzi (Google Cloud, Cloudflare, Meta). Non garantiamo un tempo di
        attività del 100%. Le modifiche alle API di Instagram possono richiedere aggiornamenti e pause brevi.
      </p>

      <h2>8. Responsabilità</h2>
      <p>
        Nei limiti di legge, non rispondiamo di blocchi o penalizzazioni decise da Instagram o da altre piattaforme.
        Il servizio è gratuito e non prevede rimborsi.
      </p>

      <h2>9. Recesso e cancellazione</h2>
      <p>
        Puoi cancellare l'account dalle impostazioni in qualsiasi momento. La cancellazione rimuove dati Firestore,
        file su Supabase Storage e token Instagram. Vedi la pagina{" "}
        <Link to="/legal/data-deletion" className="underline underline-offset-2">Cancellazione dati</Link>.
      </p>

      <h2>10. Legge applicabile</h2>
      <p>
        Si applica la legge italiana. Per i consumatori resta competente il foro del luogo di residenza. Questa
        versione dei termini è la {LEGAL_VERSION}.
      </p>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell title="Privacy policy">
      <p>
        Questa informativa spiega quali dati trattiamo con {appName}, perché li trattiamo e come esercitare i tuoi
        diritti. Titolare del trattamento: <strong>{LEGAL_ENTITY}</strong>, {LEGAL_ADDRESS}. Contatto privacy:{" "}
        {PRIVACY_CONTACT}.
      </p>

      <h2>1. Dati trattati</h2>
      <ul>
        <li><strong>Account:</strong> email, nome, ID utente Firebase, data di creazione.</li>
        <li><strong>Video:</strong> file originale, varianti generate, miniature e metadati tecnici (durata, risoluzione, dimensione).</li>
        <li><strong>Instagram:</strong> ID account, username, URL immagine profilo, permessi concessi, token di accesso cifrato e data di scadenza.</li>
        <li><strong>Uso:</strong> numero di varianti generate, log tecnici, azioni sensibili (conferma programmazione, cancellazione).</li>
      </ul>

      <h2>2. Finalità e basi giuridiche</h2>
      <p>
        Trattiamo i dati per erogare il servizio (generazione, pubblicazione, assistenza) e per legittimo interesse
        alla sicurezza del servizio (log, prevenzione abusi). Non usiamo i video per addestrare modelli e non li
        cediamo a terzi per marketing.
      </p>

      <h2>3. Fornitori</h2>
      <p>
        Firebase / Google Cloud (autenticazione, database), Render (server), Supabase (archivio video), Cloudflare
        (hosting, DNS, protezione) e Meta (pubblicazione su Instagram). I dati possono essere trattati anche fuori dall'UE,
        con le garanzie previste dai contratti dei fornitori (SCC).
      </p>

      <h2>4. Conservazione</h2>
      <p>
        Originali e varianti non selezionate: {LIMITS.retentionDays} giorni. Varianti pubblicate: fino alla
        cancellazione dell'account o del lotto, per consentire analisi e download. Token Instagram: fino alla
        disconnessione o alla cancellazione dell'account.
      </p>

      <h2>5. Sicurezza</h2>
      <p>
        Bucket privati, URL firmati a scadenza, token Instagram cifrati con AES-256-GCM lato backend, regole Firestore
        che limitano ogni documento al proprietario e validazione degli input.
      </p>

      <h2>6. Diritti</h2>
      <p>
        Hai diritto di accesso, rettifica, cancellazione, limitazione, portabilità e opposizione. Dalle impostazioni
        puoi esportare i tuoi dati in JSON e cancellare l'account. Puoi anche scrivere a {PRIVACY_CONTACT}. Hai
        diritto di reclamo al Garante per la protezione dei dati personali.
      </p>

      <h2>7. Cookie</h2>
      <p>
        Usiamo solo cookie e storage tecnici: sessione di accesso, preferenza di tema e token anti-bot (Cloudflare
        Turnstile). Non usiamo cookie di profilazione. Se in futuro aggiungeremo strumenti di analisi non tecnici,
        chiederemo il consenso con un banner.
      </p>

      <h2>8. Minori</h2>
      <p>Il servizio è riservato a persone di almeno 18 anni. Non raccogliamo dati di minori in modo consapevole.</p>
    </LegalShell>
  );
}

export function DataDeletionPage() {
  return (
    <LegalShell title="Cancellazione dei dati">
      <p>
        Puoi chiedere la cancellazione dei dati di {appName} in due modi: dalle impostazioni dell'account, subito, o
        via email. Questa pagina esiste anche per le richieste di cancellazione previste dalle piattaforme collegate.
      </p>

      <h2>1. Dalle impostazioni (immediato)</h2>
      <ol>
        <li>Accedi e apri <strong>Impostazioni</strong>.</li>
        <li>Nella sezione "Account e dati" premi <strong>Cancella account</strong>.</li>
        <li>Scrivi <strong>ELIMINA</strong> per confermare.</li>
      </ol>
      <p>
        L'operazione elimina i documenti Firestore, rimuove i file video da Supabase Storage, cancella il token
        Instagram e l'utente Firebase.
      </p>

      <h2>2. Via email</h2>
      <p>
        Scrivi a {PRIVACY_CONTACT} dall'indirizzo email del tuo account con oggetto "Cancellazione dati". Rispondiamo
        entro 30 giorni. Possiamo chiedere una verifica per evitare cancellazioni non autorizzate.
      </p>

      <h2>3. Cosa viene eliminato</h2>
      <ul>
        <li>Profilo e credenziali di accesso.</li>
        <li>Video originali, varianti, miniature e metadati dei lotti.</li>
        <li>Programmazioni, code di pubblicazione e snapshot delle metriche.</li>
        <li>Collegamento Instagram e token cifrato associato.</li>
      </ul>

      <h2>4. Cosa può restare</h2>
      <p>
        I Reel già pubblicati su Instagram restano sul tuo account: puoi rimuoverli dall'app Instagram. I registri
        tecnici aggregati, senza identificativi, possono restare fino a 90 giorni per sicurezza.
      </p>

      <h2>5. Se hai collegato l'app da Instagram</h2>
      <p>
        Puoi rimuovere l'accesso dell'app anche da Instagram: Impostazioni → App e siti web → {appName} → Rimuovi.
        Questa azione revoca i permessi. Per cancellare i dati già trattati, usa una delle due procedure sopra.
      </p>

      <h2>6. Stato della richiesta</h2>
      <p>
        Le richieste via email ricevono una conferma entro 3 giorni lavorativi e l'esito entro 30 giorni. Per
        informazioni: {SUPPORT_EMAIL}.
      </p>
    </LegalShell>
  );
}
