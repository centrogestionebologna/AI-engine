# [NOME_APP] — Un video girato, 10 Reel da testare

SaaS in italiano: l'utente carica **un video già girato**, il servizio genera **fino a 10 varianti**, le pubblica su
Instagram come **Reel di prova** (`trial_params.graduation_strategy = MANUAL`) con **una sola conferma** e mostra la
classifica per performance.

> Il nome è un segnaposto. Cambialo in un solo punto: `packages/shared/src/config.ts` (`APP_NAME_PLACEHOLDER`) oppure
> con la variabile `VITE_APP_NAME`. Non ci sono loghi, testi o grafiche di altri servizi.

---

## 1. Stato delle fasi

| Fase | Cosa c'è | Stato |
| --- | --- | --- |
| 1 — Fondamenta | Monorepo, CI/CD, React+Vite+TS+Tailwind, Auth email/Google, regole Firestore, landing, pagine legali, README | fatto |
| 2 — Upload e generazione | Presigned upload R2, lotto, FFmpeg, griglia varianti, progress, quote | fatto (codice); richiede credenziali R2/Firebase per l'esecuzione reale |
| 3 — Stripe | Piani, checkout, portale, webhook idempotente, gating | fatto (codice); richiede chiavi Stripe |
| 4 — Instagram | OAuth, selezione, didascalie, slot, conferma unica, scheduler, rate limit, errori | fatto (codice); richiede app Meta approvata |
| 5 — Analisi | Insights, snapshot 1/6/24/72 h, classifica, pagina analisi | fatto (codice) |
| 6 — Rifinitura | Export/cancellazione GDPR, materiale App Review, accessibilità | parziale: mancano test E2E Playwright, monitoraggio errori (Sentry) e verifica server-side Turnstile |
| 3 (opzionale) — MCP | Server MCP remoto per Claude | **non incluso**, per scelta: prima le fasi 1–5 stabili |

**Modalità demo.** Se mancano le variabili Firebase, la webapp parte in demo locale: dati in `localStorage`, rendering
simulato, pagamenti e invii finti. Serve a provare il flusso completo senza account cloud. Il video non lascia il
browser e le anteprime usano il file originale con i filtri CSS dei parametri. In demo gli invii sono accelerati
(uno ogni ~12 s) per vedere pubblicazione e classifica in pochi minuti.

---

## 2. Struttura del repository

```
/apps/web              React 18 + Vite + TS, React Router, TanStack Query, Tailwind, Radix Dialog
/functions             Cloud Functions 2ª gen (Node 20), FFmpeg, Stripe, Instagram, scheduler
/packages/shared       Tipi zod, costanti, generazione parametri, slot, scoring, validazioni
/infra                 firestore.rules, indici, wrangler.toml, CORS R2, WAF
/docs                  materiale per la App Review Meta
/.github/workflows     ci.yml, deploy-web.yml, deploy-functions.yml
```

Comandi:

```bash
npm install
npm run dev        # build di @app/shared + Vite su http://localhost:3000
npm run build      # build shared + web
npm run typecheck  # shared + web + functions
npm run lint
npm test           # unit test di @app/shared (vitest)
```

Node 20 richiesto.

---

## 3. Configurazione ambiente

### Web (`apps/web/.env`, vedi `.env.example`)

| Variabile | Uso |
| --- | --- |
| `VITE_APP_NAME` | Nome mostrato. Default `[NOME_APP]` |
| `VITE_DEMO_MODE` | `1` forza la demo anche con Firebase configurato |
| `VITE_FIREBASE_*` | Configurazione web Firebase (apiKey, authDomain, projectId, appId, senderId, storageBucket) |
| `VITE_FIREBASE_REGION` | Regione delle functions (default `europe-west1`) |
| `VITE_TURNSTILE_SITE_KEY` | Widget Cloudflare Turnstile sul form di registrazione |
| `VITE_FIREBASE_APP_CHECK_SITE_KEY` | App Check (reCAPTCHA Enterprise) |
| `VITE_USE_EMULATORS` | `1` collega Auth/Firestore/Functions agli emulatori |

Senza `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_AUTH_DOMAIN` e `VITE_FIREBASE_APP_ID` la app
resta in modalità demo.

### Functions (variabili d'ambiente del progetto Firebase)

| Variabile | Uso |
| --- | --- |
| `APP_URL` | URL pubblico della webapp (redirect OAuth, link email) |
| `FUNCTIONS_PUBLIC_BASE_URL` | Base URL delle functions, usata da Cloud Tasks |
| `PUBLIC_MEDIA_BASE_URL` | Base per URL media firmati (opzionale, proxy Worker R2) |
| `R2_ACCOUNT_ID`, `R2_BUCKET` | Cloudflare R2 |
| `IG_APP_ID`, `IG_REDIRECT_URI`, `IG_API_VERSION` | Meta / Instagram Login |
| `IG_TOKEN_ENC_KEY` | segreto (Secret Manager): chiave per AES-256-GCM dei token IG |
| `IG_APP_SECRET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | secret (Secret Manager) |
| `STRIPE_PRICE_CREATOR`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_STUDIO` | ID prezzo mensile |
| `TASKS_PROJECT`, `TASKS_LOCATION`, `TASKS_QUEUE`, `TASKS_SHARED_SECRET` | Cloud Tasks (opzionale) |
| `FFMPEG_PATH` | Percorso di ffmpeg se non si usa `ffmpeg-static` |
| `ENFORCE_APP_CHECK` | `true` per richiedere App Check sulle callable |

Imposta i secret con:

```bash
firebase functions:secrets:set STRIPE_SECRET_KEY
firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
firebase functions:secrets:set R2_ACCESS_KEY_ID
firebase functions:secrets:set R2_SECRET_ACCESS_KEY
firebase functions:secrets:set IG_APP_SECRET
firebase functions:secrets:set IG_TOKEN_ENC_KEY
firebase functions:secrets:set TASKS_SHARED_SECRET
```

Variabili non sensibili: `firebase functions:config` non serve più nella 2ª gen: usa le Environment Variables del
progetto o `--set-env-vars` al deploy.

---

## 4. Setup Firebase (staging e produzione)

1. Crea due progetti, es. `reel-trial-staging` e `reel-trial-prod`, sul piano **Blaze**.
2. Abilita Authentication: provider **Email/Password** e **Google**.
3. Abilita Firestore in modalità produzione (regione europea).
4. Copia `.firebaserc.example` in `.firebaserc` e inserisci i project id.
5. Deploy di regole e indici: `firebase deploy --only firestore:rules,firestore:indexes --project <id>`.
6. Abilita App Check (reCAPTCHA Enterprise per web) e registra il dominio Pages.
7. In produzione imposta `ENFORCE_APP_CHECK=true` e verifica il token Turnstile lato server (vedi TODO).

### Regole Firestore

`infra/firestore.rules` è deny-by-default. Il client può:

- leggere solo i propri documenti (`ownerUid` o uid nel path);
- aggiornare solo `displayName` e `marketingOptIn` del profilo;
- aggiornare solo `caption` e `selected` nelle varianti.

Tutto il resto (stato, quota, abbonamento, token IG, coda, metriche) è scrivibile solo dal backend con Admin SDK.

Test delle regole (richiede Java e firebase-tools; il job `rules` di CI li esegue con l'emulatore):

```bash
npm run test:rules
```

I test in `infra/rules.test.ts` coprono: profilo proprio, campi vietati (`subscription`, `usage`), lotti e varianti
altrui, scritture sulla coda, metriche, audit log e token Instagram.

---

## 5. Cloudflare R2

1. Crea il bucket privato `reel-trial-media`.
2. Crea un token API con permesso Object Read & Write su quel bucket.
3. Salva le chiavi nei secret `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY`, e `R2_ACCOUNT_ID`, `R2_BUCKET` come env.
4. Applica il CORS di `infra/r2-cors.json` (sostituisci `APP_DOMAIN_PLACEHOLDER`).
5. Le anteprime usano URL firmati (1 h). Al momento dell'invio a Meta viene generato un URL firmato di 30 minuti,
   solo per quel file, poi il container viene creato: nessun bucket pubblico.

Struttura chiavi: `originals/{uid}/{batchId}/source.mp4`, `variants/{uid}/{batchId}/v{n}.mp4`,
`variants/{uid}/{batchId}/v{n}.jpg`, `exports/{uid}/...`.

Proxy Worker con cache (opzionale) non incluso: se ti serve, monta un Worker su `PUBLIC_MEDIA_BASE_URL` che valida
la firma e mette in cache solo le miniature.

---

## 6. Stripe

1. Crea tre prezzi mensili ricorrenti (Creator, Pro, Studio) e copia gli ID in `STRIPE_PRICE_*`.
2. Webhook endpoint: `https://europe-west1-<project>.cloudfunctions.net/stripeWebhook`.
3. Eventi: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `invoice.paid`.
4. Copia il signing secret in `STRIPE_WEBHOOK_SECRET`.

Il webhook verifica la firma e usa `stripeEvents/{eventId}` per l'idempotenza. Il rinnovo azzera
`usage.variantsGenerated` e riallinea `variantsLimit` al piano.

Senza abbonamento attivo (`active`/`trialing`) le callable `createBatch`, `beginGeneration`, `confirmSchedule` e
`startInstagramAuth` rispondono `permission-denied`.

---

## 7. Instagram / Meta

1. Crea una app Meta con prodotto **Instagram API with Instagram Login**.
2. Aggiungi il redirect URI: `https://europe-west1-<project>.cloudfunctions.net/instagramCallback`.
3. Permessi: `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights`.
4. Imposta `IG_APP_ID`, `IG_APP_SECRET`, `IG_REDIRECT_URI`.
5. Prepara la submission con `docs/meta-app-review.md` (URL legali, video dimostrativo, screenshot).

Pubblicazione: container con `media_type=REELS`, `video_url` firmato, `caption`, `share_to_feed=true` e
`trial_params.graduation_strategy=MANUAL`; polling `status_code` fino a `FINISHED`; poi `media_publish`.
`SS_PERFORMANCE` non viene mai usato: un Reel di prova non deve convertirsi da solo.

Rate limit applicati in codice: **1 invio/ora** e **10 invii/24 h per account**. Il post che supera il limite resta
`scheduled` e viene ripreso al tick successivo. Token scaduto o revocato: il post resta in coda, l'account passa a
`expired` e la UI chiede di ricollegare.

Fallback dichiarato: se per l'app o per l'account `trial_params` non è disponibile, la creazione del container
fallisce con l'errore Meta. In quel caso il post torna in coda con `lastError` leggibile e il file resta scaricabile
dalla pagina del lotto, così l'utente può pubblicare a mano come Reel di prova. Non esiste una conversione
"silenziosa" a Reel normale.

---

## 8. Rendering (FFmpeg)

- Function `renderBatch`: 4 GiB, 2 CPU, timeout 30 min, `ffmpeg-static` (o `FFMPEG_PATH`).
- Se Cloud Tasks è configurato, `beginGeneration` accoda il job e risponde subito. Altrimenti esegue il render
  inline (fallback dichiarato).
- Ogni variante: crop/scale a 1080×1920, rotazione minima, `eq` (luminosità/contrasto/saturazione),
  `colortemperature`, velocità (`setpts` + `atempo`), trim iniziale, H.264 high, AAC 128k, `+faststart`.
- I parametri sono deterministici: `generateVariantParams(seed, level, index)` in `packages/shared/src/variants.ts`
  è usato sia dal browser (anteprima CSS) sia dalla function (render reale).
- Concorrenza 2, miniatura JPG per variante, stato su Firestore (`pending|rendering|ready|failed`).
- La quota è riservata in transazione prima del render e restituita se nessuna variante viene prodotta.

> Nota tecnica: `ffprobe` non è incluso in `ffmpeg-static`; la durata e le dimensioni sono lette dal banner di
> `ffmpeg -i`. Per produzione ad alto volume conviene un'immagine Cloud Run con `ffprobe` e Cloud Tasks.

---

## 9. Scheduler

| Funzione | Cadenza | Cosa fa |
| --- | --- | --- |
| `publishScheduler` | ogni minuto | prende i post dovuti, claim transazionale, pubblica come Reel di prova, aggiorna stato lotto |
| `pollMetrics` | ogni 15 min | insights ai checkpoint 1/6/24/72 h, snapshot in `metrics/{postId}/snapshots` |
| `refreshInstagramTokens` | ogni giorno 03:00 | refresh dei token in scadenza a 10 giorni |
| `cleanupRetention` | ogni giorno 04:00 | elimina originali/varianti dopo 14 giorni |

Metriche: `views`, `reach`, `likes`, `comments`, `saved`, `shares`. Punteggio: visualizzazioni, poi engagement rate
(`packages/shared/src/scoring.ts`, pesi configurabili).

---

## 10. Deploy

Frontend: Cloudflare Pages collegato al repo (build `npm run build`, output `apps/web/dist`) oppure
`deploy-web.yml` con `wrangler pages deploy`. Branch `main` = produzione, `develop` = staging.

Backend: `deploy-functions.yml` esegue
`firebase deploy --only functions,firestore:rules,firestore:indexes` sul progetto scelto dal branch.

Segreti GitHub necessari: `FIREBASE_SERVICE_ACCOUNT`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, più le
variabili `VITE_*`. I segreti applicativi (Stripe, R2, Meta) stanno in Secret Manager, non in GitHub.

Passaggio manuale residuo: associare il dominio personalizzato a Pages e creare la zona DNS + regole WAF
(`infra/waf-rate-limit.json`).

---

## 11. Modello dati

- `users/{uid}` — profilo; `subscription` e `usage` solo backend.
- `igAccounts/{uid}` — vista leggibile dal proprietario: `username`, `avatarUrl`, `expiresAt`, `scopes`, `status`.
- `igTokenSecrets/{uid}` — solo backend: `accessTokenEnc` (AES-256-GCM) e scadenza. Le regole negano lettura e scrittura a chiunque dal client.
- `batches/{batchId}` — stato, livello, `sourceVideo`, `variantCount`, `error`.
- `batches/{batchId}/variants/{variantId}` — `params`, `r2Key`, `thumbKey`, `status`, `caption`, `selected`.
- `scheduledPosts/{postId}` — `scheduledAt`, `status`, `igCreationId`, `igMediaId`, `attempts`, `lastError`, `confirmedAt`.
- `metrics/{postId}/snapshots/{checkpoint}h` — metriche per checkpoint.
- `auditLogs/{id}` — conferme, collegamenti IG, cancellazioni.
- `stripeEvents/{eventId}` — idempotenza webhook.
- `_rateLimits/{doc}` — contatori backend.

Indici in `infra/firestore.indexes.json`: lotti per utente/data, coda per stato/data, post per lotto, post per
utente/data, pubblicati per utente/data.

---

## 12. Sicurezza e privacy

- Regole Firestore deny-by-default + test.
- Token IG cifrati in `igTokenSecrets`, vietati anche al proprietario dalle regole, mai nei log.
- Upload diretto con URL presigned; bucket privato; URL firmati a scadenza breve per Meta.
- Firma webhook Stripe + idempotenza.
- Validazione zod lato client e server, controlli su MIME, estensione, dimensione, durata e magic bytes (`ftyp`).
- Rate limit per utente sulle callable costose (`createBatch`, `confirmSchedule`).
- GDPR: export JSON (URL 1 h) e cancellazione completa (Firestore, R2, token, Stripe, utente Auth).

### Limiti noti (da chiudere prima della produzione)

1. **Turnstile**: il widget è presente, ma la verifica server-side (`/siteverify`) non è implementata.
2. **App Check**: il codice non forza `enforceAppCheck`; va attivato con la variabile dedicata e testato.
3. **Email transazionali**: nessun provider collegato. Gli avvisi (token scaduto, invio fallito) sono visibili nella
   UI e nei log, non via email.
4. **Test E2E Playwright** e monitoraggio errori non inclusi.
5. **MCP** (fase 3 opzionale) non incluso.
6. In demo, il download restituisce il file originale con il nome della variante: il rendering reale richiede
   Firebase + R2 + FFmpeg.

---

## 13. Cosa testare a mano

1. `npm install && npm run dev` → si apre in demo.
2. Registrati, attiva il piano demo da `/prezzi`.
3. `/app/lotti/nuovo`: carica un MP4 verticale di 20–30 s, scegli 10 varianti, avvia.
4. Guarda il progresso, poi seleziona 2–3 varianti e modifica le didascalie.
5. Collega Instagram demo da Impostazioni, torna al lotto, rivedi slot e conferma.
6. Attendi ~30 s: i post passano a "pubblicato" e compare la classifica.
7. Verifica che senza abbonamento (disdici dal portale demo) generazione e conferma siano bloccate.
8. Verifica la cancellazione account e l'export dalle impostazioni.

## 14. Licenza e marchi

Codice del progetto: uso interno/privato. Instagram e Meta sono marchi dei rispettivi titolari. Il servizio non è
affiliato a Meta.
