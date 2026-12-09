import type { PlaybookRule } from "@app/shared";

/**
 * Starting knowledge base for the Studio playbook.
 * Statements are our own summaries, never long quotes. Every rule has a source,
 * an evidence level and a review date. Admin must re-check them before trust.
 * Collected: December 2026. Default review: 90 days.
 */
const REVIEWED = "2026-12-09";
const DUE = "2027-03-09";

export const PLAYBOOK_SEED: PlaybookRule[] = [
  {
    id: "A1",
    title: "I tre segnali principali dei Reel",
    statement:
      "Secondo quanto dichiarato dal responsabile di Instagram a gennaio 2025, i segnali principali per i Reel sono tempo di visione, like e invii in messaggio diretto. I like contano un poco di più per chi già ti segue, gli invii un poco di più per chi non ti segue. Ne seguono tre misure utili: tempo medio di visione, like per raggiungimento, invii per raggiungimento.",
    scope: "reels",
    evidence: "A",
    sources: [
      { title: "Buffer, guida all'algoritmo di Instagram", url: "https://buffer.com/resources/instagram-algorithms", date: "2025" },
      { title: "Sintesi dell'algoritmo Instagram 2026", url: "https://blckalpaca.at/en/knowledge-base/social-media/social-media-algorithms-distribution/instagram-algorithm-2026", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.9,
  },
  {
    id: "A2",
    title: "Gli invii a un amico contano molto",
    statement:
      "A ottobre 2026 diverse fonti di settore riportano che Instagram dà molto più peso ai contenuti inviati a un amico rispetto ai commenti. È una fonte singola: trattala come ipotesi da testare, non come misura ufficiale.",
    scope: "reels",
    evidence: "C",
    sources: [
      { title: "ZoomSphere, algoritmo Instagram 2026", url: "https://zoomsphere.com/blog/instagram-algorithm-2026-what-actually-gets-reach", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.35,
  },
  {
    id: "A3",
    title: "Non esiste un solo algoritmo",
    statement:
      "Feed, Reels, Storie ed Esplora usano sistemi di ranking separati. Un contenuto può andare bene in un formato e male in un altro: misura per superficie, non in assoluto.",
    scope: "tutti",
    evidence: "B",
    sources: [
      { title: "Buffer, guida all'algoritmo di Instagram", url: "https://buffer.com/resources/instagram-algorithms", date: "2026" },
      { title: "Eclincher, come funziona l'algoritmo nel 2026", url: "https://eclincher.com/articles/how-the-instagram-algorithm-works-in-2026", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.6,
  },
  {
    id: "A4",
    title: "Nuovi insights: condivisioni, salto iniziale, andamento",
    statement:
      "Ad aprile 2026 gli Insights mostrano il tasso di condivisione, il tasso di salto nei primi tre secondi e l'andamento delle visualizzazioni. Il nuovo layout non copre Reel di prova, post in collaborazione e contenuti sponsorizzati: per quei casi servono letture API dedicate.",
    scope: "reels",
    evidence: "B",
    sources: [
      { title: "Inro, aggiornamento Instagram Insights", url: "https://inro.social/blog/instagram-insights-update", date: "2026" },
      { title: "Fanpage Karma, Instagram Insights update", url: "https://www.fanpagekarma.com/insights/instagram-insights-update", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.55,
  },
  {
    id: "A5",
    title: "L'originalità decide le raccomandazioni",
    statement:
      "Instagram esclude dalle raccomandazioni gli account che pubblicano soprattutto contenuti non originali, incluse foto e carousel. La valutazione guarda gli ultimi 30 giorni e una modifica conta come originale solo se aggiunge valore reale. Copiare non è una scorciatoia: riduce la portata.",
    scope: "tutti",
    evidence: "A",
    sources: [
      { title: "Instagram for Creators, rewarding original creators", url: "https://creators.instagram.com/blog/rewarding-original-creators-on-instagram", date: "2025" },
      { title: "Instagram, linee guida sui contenuti originali", url: "https://creators.instagram.com/original-content-guidelines", date: "2025" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 1,
  },
  {
    id: "A6",
    title: "Più contenuti generati con AI, più peso all'originalità",
    statement:
      "A fine 2025 Instagram ha dichiarato che l'autenticità sta diventando riproducibile con l'AI, che etichetterà meglio i contenuti sintetici e che darà più peso all'originalità. Le fonti sono dichiarazioni pubbliche e stampa: verifica la policy corrente prima di usare media sintetici.",
    scope: "AI",
    evidence: "C",
    sources: [
      { title: "The Hans India, contenuti AI e autenticità", url: "https://www.thehansindia.com/technology/tech-news/as-ai-floods-feeds-instagram-to-label-and-rank-authenticity-1027217", date: "2025" },
      { title: "OM, chi decide cosa è reale", url: "https://om.co/2026/01/07/who-decides-whats-real-in-the-age-of-ai-instagram-does", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.3,
  },
  {
    id: "A7",
    title: "Hashtag: pochi, e keyword nel testo",
    statement:
      "Da dicembre 2025 il limite riportato è di 5 hashtag per post o Reel, con 3 consigliati da alcune fonti. Le parole chiave naturali nella didascalia e nel parlato contano più dei blocchi di tag. I post pubblici possono comparire nei motori di ricerca. Verifica sempre il limite attuale nell'app.",
    scope: "ricerca",
    evidence: "B",
    sources: [
      { title: "Later, guida agli hashtag", url: "https://later.com/blog/hashtags-instagram", date: "2026" },
      { title: "ContentStudio, hashtag Instagram", url: "https://contentstudio.io/blog/instagram-hashtags", date: "2026" },
      { title: "Metricool, quanti hashtag usare", url: "https://metricool.com/how-many-hashtags-to-use", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.6,
  },
  {
    id: "A8",
    title: "Formati diversi, obiettivi diversi",
    statement:
      "Nei dati Buffer i Reel hanno portata maggiore dei carousel e molta più delle immagini singole, e raggiungono più non follower. I carousel hanno engagement per persona più alto e alcuni benchmark li vedono avanti su engagement medio. La conclusione è un mix di formati, non un formato unico.",
    scope: "tutti",
    evidence: "B",
    sources: [
      { title: "Buffer, analisi portata ed engagement", url: "https://buffer.com/resources/instagram-reach-engagement-analysis", date: "2026" },
      { title: "Socialinsider, benchmark social", url: "https://www.socialinsider.io/social-media-benchmarks/instagram", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.7,
  },
  {
    id: "A9",
    title: "Frequenza: 3–5 post a settimana è un buon punto di partenza",
    statement:
      "Nell'analisi Buffer su 2,1 milioni di post, pubblicare 3–5 volte a settimana si associa a più del doppio del tasso di crescita dei follower rispetto a 1–2 volte. Oltre i rendimenti diminuiscono. È una correlazione, non una prova di causa: usa la tua capacità reale.",
    scope: "tempi",
    evidence: "B",
    sources: [
      { title: "Buffer, ogni quanto pubblicare", url: "https://buffer.com/resources/how-often-to-post-on-instagram", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.65,
  },
  {
    id: "A10",
    title: "Orari: prior debole, poi contano i tuoi dati",
    statement:
      "Nel campione Buffer di 9,6 milioni di post il mercoledì rende meglio e venerdì e sabato peggio, con picchi citati a metà mattina, pranzo e sera. Vale come prior debole: quando hai dati del tuo pubblico, sostituiscono il prior.",
    scope: "tempi",
    evidence: "B",
    sources: [
      { title: "Buffer, migliori orari per pubblicare", url: "https://buffer.com/resources/when-is-the-best-time-to-post-on-instagram", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.5,
  },
  {
    id: "A11",
    title: "Carousel: 7–10 slide, copertina decisiva",
    statement:
      "Molte analisi indicano 7–10 slide come intervallo migliore. La copertina decide lo swipe. Se l'utente non interagisce, Instagram può riproporre il carousel da una slide successiva: la seconda slide è una seconda copertina. Il formato consigliato è 4:5 (1080×1350).",
    scope: "carousel",
    evidence: "C",
    sources: [
      { title: "PostEverywhere, best practice carousel", url: "https://posteverywhere.ai/blog/instagram-carousel-best-practices", date: "2026" },
      { title: "Search Engine Journal, consigli carousel", url: "https://www.searchenginejournal.com/instagram-carousel-tips/429880", date: "2025" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.45,
  },
  {
    id: "A12",
    title: "Reel: primi secondi, audio spento, cambi visivi",
    statement:
      "I primi 1,5–3 secondi decidono molto. Molti guardano senza audio, quindi serve testo a schermo leggibile. Un cambio visivo ogni 2–4 secondi aiuta a mantenere l'attenzione. Durata in base allo scopo: breve per scoperta, più lunga per spiegare. Sono euristiche di pratica da validare sui tuoi dati.",
    scope: "reels",
    evidence: "C",
    sources: [
      { title: "Opus, durata dei Reel", url: "https://www.opus.pro/blog/ideal-instagram-reels-length", date: "2026" },
      { title: "Renderforest, quanto deve durare un Reel", url: "https://www.renderforest.com/blog/how-long-should-instagram-reel-be", date: "2026" },
      { title: "SocialBu, durata dei Reel", url: "https://socialbu.com/blog/instagram-reels-length", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.55,
  },
  {
    id: "A13",
    title: "Reel di prova: scoperta, non conversione",
    statement:
      "I Reel di prova sono mostrati solo ai non follower. Le metriche arrivano dopo circa un giorno e i risultati tendono a essere inferiori a un Reel normale. Le prove indipendenti sono limitate e di piccola scala: testa sul tuo account e usa i Reel di prova per scoperta, non per conversione.",
    scope: "reels",
    evidence: "A",
    sources: [
      { title: "Instagram for Creators, trial reels", url: "https://creators.instagram.com/blog/instagram-trial-reels", date: "2025" },
      { title: "Kapwing, studio sui Reel di prova", url: "https://www.kapwing.com/resources/instagram-trial-reels-study-what-we-learned-after-a-trial-reel-hit-1-million-views", date: "2026" },
      { title: "Planoly, ricerca sui Reel di prova", url: "https://planoly.com/blog/do-trial-reels-work-research", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.75,
  },
  {
    id: "A14",
    title: "I Collab aumentano portata e interazioni",
    statement:
      "Un'analisi su oltre 1,1 milioni di post indica che i post in collaborazione ottengono più del doppio delle impression e delle interazioni dei post non collaborativi. I Reel guadagnano più delle immagini e i profili piccoli ottengono l'incremento relativo maggiore. Fino a 5 co-autori, nessun minimo di follower; di norma la portata aumenta se il post parte dall'account più grande.",
    scope: "collab",
    evidence: "B",
    sources: [
      { title: "Shopify, come funzionano i Collab", url: "https://www.shopify.com/ca/blog/how-to-collab-post-on-instagram", date: "2026" },
      { title: "Emplifi, impatto delle collaborazioni", url: "https://emplifi.io/resources/instagram-collaborations-boost-organic-engagement", date: "2026" },
      { title: "Buffer, guida ai Collab", url: "https://buffer.com/resources/instagram-collab-post", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.6,
  },
  {
    id: "A15",
    title: "Rispondere ai commenti si associa a più engagement",
    statement:
      "Nell'analisi Buffer, rispondere ai commenti si associa a un engagement più alto dei post: circa il 63% degli account mostra un effetto positivo. È una correlazione, non una causa. Rispondi in modo specifico, mai con testi identici in serie.",
    scope: "profilo",
    evidence: "B",
    sources: [
      { title: "Buffer, commenti ed engagement", url: "https://buffer.com/resources/instagram-comments-engagement", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.5,
  },
  {
    id: "A16",
    title: "Il profilo è la superficie di conversione",
    statement:
      "Bio chiara, tre post fissati con ruoli diversi, griglia ordinabile (giugno 2026) e highlights in una scheda dedicata. I benchmark visita-profilo → follow variano molto per definizione e fonte: misura sul tuo account invece di usare una media esterna.",
    scope: "profilo",
    evidence: "C",
    sources: [
      { title: "CreatorFlow, ottimizzazione del profilo", url: "https://creatorflow.so/blog/instagram-profile-optimization", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.4,
  },
  {
    id: "A17",
    title: "La condivisibilità nasce dal valore per chi riceve",
    statement:
      "I contenuti che le persone inviano ad altri tendono ad avere valore pratico, emozione, storia o capitale sociale. La domanda guida prima di pubblicare è semplice: qualcuno lo manderebbe a un amico? L'uso degli invii come segnale è supportato, i pesi numerici no.",
    scope: "idee",
    evidence: "C",
    sources: [
      { title: "Wyzowl, contenuti condivisibili", url: "https://www.wyzowl.com/video-content-shareable", date: "2025" },
      { title: "Influencer Marketing Hub, invii per raggiungimento", url: "https://influencermarketinghub.com/instagram-sends-per-reach-playbook", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.4,
  },
  {
    id: "A18",
    title: "Segnali non verificabili: non usarli come regola",
    statement:
      "Non usare pesi numerici dei segnali (per esempio 'gli invii valgono 3–5 volte i like') e dettagli attribuiti a un solo blog senza conferma ufficiale. Trattali come ipotesi da testare, mai come verità, né nel codice né nell'interfaccia.",
    scope: "tutti",
    evidence: "C",
    sources: [
      { title: "Dataslayer, guida all'algoritmo", url: "https://www.dataslayer.ai/blog/instagram-algorithm-2025-complete-guide-for-marketers", date: "2026" },
      { title: "CreatorFlow, algoritmo Instagram", url: "https://creatorflow.so/blog/instagram-algorithm", date: "2026" },
    ],
    lastReviewed: REVIEWED,
    reviewDue: DUE,
    status: "attiva",
    weight: 0.2,
  },
];
