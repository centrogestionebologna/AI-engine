import { LIMITS } from "@app/shared";
import { FaqList } from "../components/faq-list";
import { appName } from "../lib/config";

const items = [
  {
    question: "Che cos'è un Reel di prova su Instagram?",
    answer: (
      <>
        <p>
          È un Reel che Instagram mostra solo a persone che non ti seguono. Ti permette di testare ganci, formati e
          ritmi senza esporre il test ai tuoi follower.
        </p>
        <p>
          Un Reel di prova non diventa un Reel normale in automatico: la decisione resta manuale, nell'app Instagram.
          {appName} non converte mai un Reel di prova.
        </p>
      </>
    ),
  },
  {
    question: "Quante varianti posso creare da un video?",
    answer: (
      <p>
        Fino a 10 per lotto in questa versione. Il selettore mostra anche 3, 5 e 20: 3, 5 e 10 sono attivi, 20 è
        previsto per una versione futura e per ora viene limitato a {LIMITS.maxVariantsPerBatch}. Il video deve durare
        al massimo {LIMITS.maxDurationSeconds} secondi e pesare meno di 200 MB.
      </p>
    ),
  },
  {
    question: "Le varianti sono davvero diverse?",
    answer: (
      <p>
        Dipende dal livello scelto. Leggero cambia poco (zoom 1–2%, colore ±3%, velocità 1.00–1.02). Medio rende le
        differenze visibili. Forte cambia inquadratura, colore, ritmo e taglio iniziale. Ogni variante salva i suoi
        parametri, quindi il risultato è riproducibile.
      </p>
    ),
  },
  {
    question: "Posso scaricare le varianti?",
    answer: <p>Sì. Dalla pagina del lotto ogni variante pronta si scarica in MP4. Il download resta disponibile finché il file non viene rimosso dalla retention.</p>,
  },
  {
    question: "Quanto costa e c'è un piano gratuito?",
    answer: (
      <p>
        Non c'è un piano gratuito né una prova gratuita. L'abbonamento mensile parte dal piano base. La registrazione
        da sola non dà accesso a generazione o pubblicazione: serve un abbonamento attivo. Il rinnovo si gestisce dal
        portale clienti.
      </p>
    ),
  },
  {
    question: "Pubblicate i Reel senza il mio ok?",
    answer: (
      <p>
        No. Prima di ogni programmazione vedi varianti scelte, slot orari e didascalie. Dopo la tua conferma esplicita
        i post entrano in coda. Senza quella conferma non parte nessun invio.
      </p>
    ),
  },
  {
    question: "Come funzionano gli slot orari?",
    answer: (
      <p>
        Il sistema propone uno slot ogni ora, a partire dall'orario che scegli. Non può superare 1 pubblicazione
        all'ora né 10 pubblicazioni in 24 ore per account. Puoi modificare gli orari dentro questi limiti. Se
        Instagram è in rate limit o il token è scaduto, il post resta in coda.
      </p>
    ),
  },
  {
    question: "Cosa succede se il token Instagram scade?",
    answer: (
      <p>
        Il token di lunga durata vale circa 60 giorni e viene rinnovato in automatico prima della scadenza. Se scade
        davvero, ricevi un avviso nella app e nelle impostazioni, i post restano in coda e niente viene perso: dopo il
        ricollegamento riparte la coda.
      </p>
    ),
  },
  {
    question: "Che tipo di account Instagram serve?",
    answer: (
      <p>
        Un account Business o Creator, collegato con Instagram Login. Servono i permessi base, di pubblicazione e di
        letture insights. Gli account personali non possono usare la pubblicazione via API.
      </p>
    ),
  },
  {
    question: "Garantite più visualizzazioni o più follower?",
    answer: (
      <p>
        No. Nessun servizio può garantirlo. {appName} non promette audience, non promette che Instagram accetti ogni
        video e non aggira sistemi di rilevamento o limiti della piattaforma. I risultati dipendono dal contenuto,
        dall'account e dalle regole di Instagram.
      </p>
    ),
  },
  {
    question: "Per quanto tempo conservate i file?",
    answer: (
      <p>
        L'originale e le varianti non selezionate vengono rimossi dopo {LIMITS.retentionDays} giorni. Le varianti
        pubblicate servono per le metriche e per il download. Puoi esportare i tuoi dati o cancellare l'account in
        qualsiasi momento dalle impostazioni.
      </p>
    ),
  },
  {
    question: "Posso usare video scaricati da altre piattaforme?",
    answer: (
      <p>
        No. Il servizio accetta solo file caricati da te, MP4 o MOV. Non c'è nessun campo per incollare un link e non
        scarichiamo contenuti da piattaforme terze.
      </p>
    ),
  },
];

export function FaqPage() {
  return (
    <div className="container-page py-12 lg:py-16">
      <div className="max-w-2xl">
        <p className="eyebrow">FAQ</p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Domande frequenti</h1>
        <p className="mt-3 text-sm text-muted sm:text-base">
          Risposte brevi su Reel di prova, limiti, prezzi e dati. Se manca qualcosa, scrivi a [EMAIL_SUPPORTO].
        </p>
      </div>
      <div className="mt-8 max-w-3xl">
        <FaqList items={items} />
      </div>
      <div className="mt-8 max-w-3xl rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
        <p className="font-medium text-fg">Disclaimer</p>
        <p className="mt-2">
          {appName} è uno strumento indipendente e non è affiliato a Instagram o Meta. I nomi dei prodotti citati
          appartengono ai rispettivi titolari. L'uso dell'API di Instagram richiede il rispetto delle condizioni di
          Meta, comprese le regole su contenuti e frequenza di pubblicazione.
        </p>
      </div>
    </div>
  );
}
