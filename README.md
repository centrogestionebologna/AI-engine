# [NOME_APP] — Un video girato, 10 Reel da testare

App gratuita in italiano: carichi **un video già girato**, ricevi **fino a 10 varianti**, le pubblichi su Instagram
come **Reel di prova** (`trial_params.graduation_strategy = MANUAL`) con **una sola conferma** e vedi la classifica.
Non ci sono abbonamenti, pagamenti, carte o quote mensili.

> Il nome è un segnaposto. Cambialo in `packages/shared/src/config.ts` o con `VITE_APP_NAME`.

---

## 1. Stack senza carta

| Parte | Servizio | Piano | Carta |
| --- | --- | --- | --- |
| Webapp | Cloudflare Pages | Free | No |
| Login e database | Firebase Authentication + Firestore | Spark | No |
| Backend, scheduler, FFmpeg | Render Web Service (Docker) | Free | No |
| Video e miniature | Supabase Storage (S3) | Free | No |
| Pubblicazione | Instagram API (Meta) | App Review | No |

Perché non Firebase Functions o Cloud Storage: dal 2026 richiedono il piano **Blaze** con carta. Per questo il backend
gira su un server Node su Render e i file stanno su Supabase Storage.

**Limiti del piano gratuito**
- Render: 512 MB di RAM, 0,1 CPU e spegnimento dopo 15 minuti senza richieste. Un cron esterno chiama
  `/internal/tick` ogni minuto per tenerlo sveglio.
- Supabase: 1 GB di spazio e file fino a 50 MB. Il progetto Free va in pausa dopo una settimana di inattività.
- Firebase Spark: quote gratuite giornaliere di Firestore e Authentication.
- Video: massimo 50 MB, 90 secondi, 10 varianti per lotto, 1 invio all'ora e 10 ogni 24 ore.
- Il server gratuito non è pensato per carichi di produzione. Se un render si interrompe, il lotto va riavviato.

---

## 2. Stato delle fasi

| Fase | Cosa c'è | Stato |
| --- | --- | --- |
| 1 — Fondamenta | Monorepo, React + Vite + TS, Auth, regole Firestore, landing, legale | fatto |
| 2 — Upload e generazione | Upload firmato, lotto, FFmpeg, varianti, progress | fatto (codice) |
| 3 — Accesso libero | Nessun piano o pagamento; Stripe rimosso | fatto |
| 4 — Instagram | OAuth, selezione, slot, conferma unica, scheduler, metriche | fatto (codice); richiede App Review |
| 5 — Analisi | Insights, snapshot 1/6/24/72 h, classifica | fatto (codice) |
| M2-A — Motore v2 | `engineVersion`, `engineSettings`, admin, `/admin`, audit | fatto |
| M3-A — Studio | `pageProfiles`, onboarding, voce, brand kit, playbook | fatto |
| M2-B…H, M3-B…H | Concorrenti, trend, pianificatore, copy, render v2, apprendimento | da fare |

---

## 3. Struttura

```
/apps/web              React 18 + Vite + Tailwind + React Router + TanStack Query
/functions             Logica backend (Node 20), FFmpeg, Instagram, scheduler
/functions/src/server.ts  Server Express per Render (chiamate REST + cron interno)
/packages/shared       Tipi zod, costanti, parametri varianti, slot, scoring
/infra                 firestore.rules, indici, CORS, WAF
/docs                  materiale App Review Meta
Dockerfile             Immagine backend per Render (Node + FFmpeg)
render.yaml            Definizione del servizio gratuito
```

Comandi:

```bash
npm install
npm run dev          # shared + web su http://localhost:3000
npm run build        # shared + web
npm run typecheck    # shared + web + functions
npm run lint
npm test             # test di @app/shared
npm run build:server -w @app/functions
node functions/lib/server.js   # backend locale
```

---

## 4. Variabili d'ambiente

### Web (`apps/web/.env`, vedi `apps/web/.env.example`)

| Variabile | Uso |
| --- | --- |
| `VITE_APP_NAME` | Nome mostrato |
| `VITE_FIREBASE_*` | Configurazione web Firebase (apiKey, authDomain, projectId, appId, senderId, storageBucket) |
| `VITE_API_BASE_URL` | URL del backend Render, es. `https://reel-trial-api.onrender.com` |
| `VITE_FIREBASE_REGION` | Regione delle functions (solo fallback Firebase) |
| `VITE_TURNSTILE_SITE_KEY` | Widget Cloudflare Turnstile |
| `VITE_USE_EMULATORS` | `1` per usare gli emulatori in locale |

Se `VITE_API_BASE_URL` è vuoto, la webapp usa le Cloud Functions Firebase. Per lo stack gratuito va impostato.

L'URL del backend si può anche incollare direttamente nell'app: **Configurazione → Backend: inserisci qui l'URL**.
Il valore resta in `localStorage` di quel browser (chiave `ai-engine.backend.v1`) e non richiede una nuova build.
Lo stesso vale per la config web Firebase (chiave `ai-engine.firebase.v1`).

Anche le chiavi di AI, Instagram, storage, tick e notifiche si inseriscono dai form in **Configurazione**.
Il backend le salva in `engineSecrets/config` su Firestore e le copia in `process.env` all'avvio: nessuna build e
nessun passaggio dal pannello Render. Le regole Firestore negano ogni lettura dal browser.
Su Render resta obbligatoria solo `FIREBASE_SERVICE_ACCOUNT_JSON`, perché serve al backend per aprire il database.

### Backend (Render, vedi `.env.example`)

| Variabile | Uso |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Chiave JSON del service account, su una riga |
| `APP_URL` | URL pubblico della webapp |
| `PORT` | Porta del server (Render la imposta) |
| `SERVER_RUNTIME=1` | Attiva il render in background e il tick |
| `TICK_SECRET` | Password per `/internal/tick` |
| `TASKS_SHARED_SECRET` | Firma di `/internal/render` (facoltativa) |
| `STORAGE_ENDPOINT` | `https://<ref>.supabase.co/storage/v1/s3` |
| `STORAGE_REGION`, `STORAGE_BUCKET` | Regione e bucket Supabase |
| `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` | Chiavi S3 di Supabase |
| `IG_APP_ID`, `IG_APP_SECRET`, `IG_REDIRECT_URI` | Instagram Login |
| `IG_TOKEN_ENC_KEY` | Chiave per cifrare i token IG |
| `BOOTSTRAP_ADMIN_EMAIL` | Email del primo admin |
| `RENDER_WIDTH=720`, `RENDER_PRESET=veryfast` | Impostazioni FFmpeg per 512 MB |
| `LLM_MODEL`, `LLM_API_KEY` | Solo per le fasi M2-D/M3-B |

I valori sensibili vanno nelle Environment Variables di Render. Non committarli.

### Dove incollare le chiavi (senza file nel repository)

Non creare un file con le chiavi nel repository. Anche un repository privato può essere copiato o condiviso,
e GitHub cancella le chiavi che trova in chiaro. Usa i pannelli di ogni servizio:

| Chiave | Dove va |
| --- | --- |
| `VITE_FIREBASE_*`, `VITE_API_BASE_URL`, `VITE_TURNSTILE_SITE_KEY` | GitHub → Settings → Secrets and variables → Actions (Variables). La GitHub Action le passa alla build. Oppure Cloudflare Pages → Settings → Environment variables |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub → Secrets and variables → Actions (Secrets) |
| `FIREBASE_SERVICE_ACCOUNT_JSON`, `STORAGE_*`, `IG_*`, `TICK_SECRET`, `APP_URL` | Render → il tuo servizio → Environment |

Il file `apps/web/.env` serve solo in locale: è escluso da Git.

---

## 5. Setup gratuito

1. **Firebase Spark**: crea il progetto, abilita Email/Password e Google, crea Firestore, pubblica
   `infra/firestore.rules` e gli indici. Genera una chiave del service account.
2. **Supabase Free**: crea un progetto, un bucket privato `media`, una chiave S3 e prendi l'endpoint.
3. **Render**: crea un Web Service dal repository con runtime Docker. Render legge `render.yaml` o il `Dockerfile`.
   Inserisci le variabili backend. Copia l'URL pubblico.
4. **Web**: imposta `VITE_FIREBASE_*` e `VITE_API_BASE_URL` su Cloudflare Pages (o in `apps/web/.env`).
5. **Cron**: crea un job gratuito ogni minuto verso `POST /internal/tick` con header `x-tick-secret`.
6. **Instagram**: nell'app Meta imposta `IG_REDIRECT_URI` a `https://<servizio>.onrender.com/instagram/callback`.
   Completa verifica e App Review.
7. **Admin**: chiama `bootstrapAdmin` dalla pagina `/setup`, esci e rientra, apri `/admin` e carica il playbook.

La pagina `/setup` della webapp ripete questi passi.

---

## 6. API del server

Le callable Firebase sono esposte anche come REST:

```
POST /api/call/<nome>
Authorization: Bearer <Firebase ID token>
{ "data": { ... } }
```

Risposta `{ "result": ... }` oppure `{ "error": { "code", "message" } }`.

Endpoint speciali:
- `GET /instagram/callback` — ritorno OAuth.
- `POST /internal/render` — render firmato con `x-tasks-secret`.
- `POST /internal/tick` — coda e keep-alive con `x-tick-secret`.
- `GET /health` — stato del servizio.

Scheduler interno: pubblicazione ogni minuto, metriche ogni 15 minuti, refresh token e retention una volta al giorno.
Se il servizio dorme, il tick esterno lo risveglia.

---

## 7. Dati

- `users/{uid}` — email, nome, data di creazione. Nessun dato di pagamento.
- `igAccounts/{uid}` — vista sicura dell'account collegato.
- `igTokenSecrets/{uid}` — token cifrato, solo backend.
- `batches/{id}` e `batches/{id}/variants/{vid}` — lotto, parametri, genoma, stato.
- `scheduledPosts/{id}` — coda di pubblicazione.
- `metrics/{postId}/snapshots` — insights 1/6/24/72 h.
- `engineSettings/main`, `playbookRules`, `pageProfiles`, `auditLogs`.

I file stanno in Supabase: `originals/{uid}/{batchId}/source.*` e `variants/{uid}/{batchId}/v{n}.*`.
Gli URL sono firmati e scadono. Il bucket è privato.

---

## 8. Instagram e FFmpeg

- OAuth con Instagram Login; token cifrati AES-256-GCM.
- Container `media_type=REELS`, `video_url` firmato, `trial_params.graduation_strategy=MANUAL`.
- Rate limit: 1 invio/ora e 10/24 h per account.
- Render: 9:16, H.264/AAC, `+faststart`; su Render il frame è 720×1280 e il preset `veryfast`.
- `RENDER_CONCURRENCY=1` sul piano gratuito.
- Se `trial_params` non è disponibile, il post torna in coda con errore leggibile; nessuna conversione automatica.

---

## 9. Sicurezza

- Regole Firestore deny-by-default; token IG vietati al client.
- Upload con URL firmati; bucket privato.
- Validazione zod lato client e server; controllo MIME, dimensione, durata.
- Rate limit per utente sulle callable costose.
- Service account Firebase solo nelle variabili di Render.
- GDPR: export JSON e cancellazione di Firestore, Supabase, token e utente Auth.

### Limiti noti

1. Render Free spegne il servizio e può riavviarlo. I job in corso possono interrompersi.
2. Supabase Free ha 1 GB e file fino a 50 MB; i video più grandi vengono rifiutati.
3. Turnstile non ha ancora la verifica server-side.
4. App Check non è forzato sul server gratuito.
5. Le fasi M2-B…H e M3-B…H non sono implementate.
6. La verifica Meta e l'App Review richiedono documenti e tempi tuoi.

---

## 10. Test

```bash
npm run build
npm run typecheck
npm test
npx eslint .
npm run test:rules   # richiede Java e firebase-tools
```

Controlli manuali con lo stack reale:
1. Registrati con email o Google.
2. Carica un MP4 verticale sotto 50 MB.
3. Controlla le varianti, modifica le didascalie, collega Instagram e conferma gli slot.
4. Verifica che il tick esterno risvegli il server e che la coda rispetti 1/ora e 10/24 h.
5. Controlla gli insights a 1/6/24/72 h.
6. Apri `/app/studio`, salva il profilo e controlla la scheda di voce.
7. Attiva l'admin da `/setup` e carica il playbook.

## 11. Licenza e marchi

Codice del progetto: uso interno/privato. Instagram e Meta sono marchi dei rispettivi titolari. Il servizio non è
affiliato a Meta.
