# Meta App Review — materiale pronto

## Stato

- Tipo di app: **Instagram API with Instagram Login** (Business/Creator).
- Permessi richiesti:
  - `instagram_business_basic`
  - `instagram_business_content_publish`
  - `instagram_business_manage_insights`
- Flusso OAuth: `startInstagramAuth` → `https://www.instagram.com/oauth/authorize` → callback `instagramCallback`.
- Pubblicazione: container `POST /{ig-user-id}/media` con `media_type=REELS`, `video_url`, `caption` e
  `trial_params: { "graduation_strategy": "MANUAL" }`, poi polling `status_code` e `POST /media_publish`.

## Verifica fatta sulla documentazione Meta (dicembre 2026)

La documentazione "Content Publishing" e il riferimento "IG User Media" riportano `trial_params` come parametro
opzionale del container Reel, con campo obbligatorio `graduation_strategy` e valori `MANUAL` oppure
`SS_PERFORMANCE`.

Scelta del prodotto: **sempre `MANUAL`**. `SS_PERFORMANCE` convertirebbe automaticamente il Reel di prova in Reel
per i follower, cosa che i Termini del servizio escludono.

Fonti:
- https://developers.facebook.com/documentation/instagram-platform/content-publishing
- https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media/
- https://developers.facebook.com/docs/instagram-api/changelog (supporto Trial Reels nel Content Publishing)

> Nota: le API cambiano. Prima della submission, rileggere le fonti e provare il flusso con un account di test.

## URL da indicare nella submission

Sostituire `[DOMINIO]` con il dominio di produzione.

| Campo Meta | Valore |
| --- | --- |
| Privacy Policy URL | `https://[DOMINIO]/legal/privacy` |
| Terms of Service URL | `https://[DOMINIO]/legal/termini` |
| Data Deletion Instructions URL | `https://[DOMINIO]/legal/data-deletion` |
| Deauthorize / Data deletion callback | non implementato: la cancellazione avviene dalle impostazioni o via email |

La pagina `/legal/data-deletion` descrive la cancellazione self-service (Impostazioni → Cancella account) e la
richiesta via email. Non serve un webhook se la piattaforma accetta le istruzioni come URL.

## Video dimostrativo (TODO)

Registrare uno schermo di 2–4 minuti che mostri, in quest'ordine:

1. Login e collegamento di un account Instagram di test.
2. Caricamento di un video verticale di 20–30 secondi.
3. Generazione delle varianti con avanzamento.
4. Modifica di una didascalia e selezione di 2 varianti.
5. Riepilogo slot e conferma unica.
6. Pubblicazione del primo Reel di prova e verifica nell'app Instagram che il Reel è "di prova".
7. Lettura della classifica dopo il primo snapshot delle metriche.

Caricare il video su YouTube non elencato e inserire il link nella submission.

## Screenshot utili

- Landing con la dropzone.
- Griglia varianti con parametri.
- Modale di conferma con slot e didascalie.
- Impostazioni con account collegato.
- Pagina analisi con classifica.

## Checklist prima della submission

- [ ] Dominio HTTPS pubblico, senza login per le pagine legali.
- [ ] App Check e Turnstile attivi.
- [ ] Verifica server-side del token Turnstile (`/siteverify`) abilitata.
- [ ] Nessun pagamento richiesto: l'app è gratuita e non usa Stripe.
- [ ] `PUBLIC_MEDIA_BASE_URL` raggiungibile da Meta (URL firmati a breve scadenza).
- [ ] Prova completa su account Instagram Business di test.
- [ ] Termini con disclaimer su nessuna garanzia di audience e nessuna conversione automatica.
- [ ] Video dimostrativo caricato.
- [ ] Email di supporto reale al posto di `[EMAIL_SUPPORTO]`.
