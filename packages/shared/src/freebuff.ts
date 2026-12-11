/**
 * Compiti che il nodo Freebuff può eseguire.
 * Il browser mostra questa lista; il backend usa gli stessi id per costruire il prompt.
 */
export interface FreebuffTask {
  id: string;
  label: string;
  description: string;
  /** Serve un testo di partenza (titolo, trascrizione, CSV, numeri). */
  needsInput: boolean;
  placeholder: string;
}

export const FREE_BUFF_TASKS: FreebuffTask[] = [
  {
    id: "brief",
    label: "Brief creativo",
    description: "Taglio, pubblico e messaggio principale del contenuto.",
    needsInput: true,
    placeholder: "Titolo o tema del contenuto. Esempio: tre errori nella cura del sonno.",
  },
  {
    id: "captions",
    label: "Didascalie pronte",
    description: "Cinque didascalie Instagram distinte, sotto i 180 caratteri.",
    needsInput: true,
    placeholder: "Titolo o tema del contenuto.",
  },
  {
    id: "hashtags",
    label: "Hashtag mirati",
    description: "Dodici hashtag pertinenti in italiano, pronti da incollare.",
    needsInput: true,
    placeholder: "Titolo o tema del contenuto.",
  },
  {
    id: "hooks",
    label: "Hook per i primi 3 secondi",
    description: "Cinque aperture brevi per fermare lo scroll.",
    needsInput: true,
    placeholder: "Titolo o tema del contenuto.",
  },
  {
    id: "calendar",
    label: "Calendario editoriale 7 giorni",
    description: "Una settimana di idee con formato e invito all'azione.",
    needsInput: true,
    placeholder: "Argomento del profilo o prodotti da promuovere.",
  },
  {
    id: "repurpose",
    label: "Riadatta un contenuto",
    description: "Da un testo o una trascrizione ricava Reel, carosello e storia.",
    needsInput: true,
    placeholder: "Incolla la trascrizione o il testo da riadattare.",
  },
  {
    id: "clean-data",
    label: "Pulisci e normalizza i dati",
    description: "Da CSV, JSON o testo disordinato ricava una tabella ordinata.",
    needsInput: true,
    placeholder: "Incolla righe CSV, JSON o testo con i dati.",
  },
  {
    id: "analyze-metrics",
    label: "Analizza le metriche",
    description: "Legge i numeri, trova i punti deboli e propone tre azioni.",
    needsInput: true,
    placeholder: "Incolla reach, like, commenti, salvataggi, condivisioni per post.",
  },
  {
    id: "comments",
    label: "Riassumi i commenti",
    description: "Temi, sentiment, domande frequenti e idee per nuovi contenuti.",
    needsInput: true,
    placeholder: "Incolla i commenti, uno per riga.",
  },
  {
    id: "quality",
    label: "Controlla qualità e conformità",
    description: "Errori, claim rischiosi, CTA debole e hashtag da correggere.",
    needsInput: true,
    placeholder: "Incolla la didascalia o il testo da controllare.",
  },
];

export function isFreebuffTaskId(value: string): boolean {
  return FREE_BUFF_TASKS.some((task) => task.id === value);
}
