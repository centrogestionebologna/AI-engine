/**
 * Etichette e aiuti per le chiavi dei servizi.
 * I moduli dentro i nodi del workflow usano questi testi, così ogni servizio
 * ha un form leggibile invece del solo nome della variabile.
 */
export interface KeyMeta {
  label: string;
  hint: string;
  secret: boolean;
  placeholder?: string;
  link?: { label: string; href: string };
}

const SECRET = /TOKEN|KEY|SECRET|PASSWORD|JSON|DATABASE_URL|WEBHOOK/;

export const keyMeta: Record<string, Omit<KeyMeta, "secret"> & { secret?: boolean }> = {
  BUFFER_ACCESS_TOKEN: {
    label: "Buffer access token",
    hint: "Buffer → Publish → Settings → API → Create key. La chiave si vede una volta sola.",
    secret: true,
    placeholder: "1/abcdef…",
    link: { label: "Buffer API settings", href: "https://publish.buffer.com/settings/api" },
  },
  ELEVENLABS_API_KEY: {
    label: "ElevenLabs API key",
    hint: "ElevenLabs → Settings → API keys → Create key.",
    secret: true,
    link: { label: "ElevenLabs API keys", href: "https://elevenlabs.io/app/settings/api-keys" },
  },
  HEYGEN_API_KEY: {
    label: "HeyGen API key",
    hint: "HeyGen → Settings → API → Create token.",
    secret: true,
    link: { label: "HeyGen API", href: "https://app.heygen.com/settings?nav=API" },
  },
  RUNWAY_API_SECRET: {
    label: "Runway API key",
    hint: "Runway Developer → API keys → Create key.",
    secret: true,
    link: { label: "Runway Developer", href: "https://dev.runwayml.com" },
  },
  ASSEMBLYAI_API_KEY: {
    label: "AssemblyAI API key",
    hint: "AssemblyAI → Account → API key.",
    secret: true,
    link: { label: "AssemblyAI", href: "https://www.assemblyai.com/app/account" },
  },
  GOOGLE_CLIENT_ID: {
    label: "Google client ID",
    hint: "Google Cloud Console → Credentials → OAuth client ID.",
    secret: false,
    link: { label: "Google Cloud Credentials", href: "https://console.cloud.google.com/apis/credentials" },
  },
  GOOGLE_CLIENT_SECRET: {
    label: "Google client secret",
    hint: "Stessa pagina del client ID: campo Client secret.",
    secret: true,
  },
  GOOGLE_REFRESH_TOKEN: {
    label: "Google refresh token",
    hint: "Il token che ottieni con il consenso OAuth. Resta valido finché non lo revochi.",
    secret: true,
  },
  GOOGLE_SERVICE_ACCOUNT_JSON: {
    label: "Google service account JSON",
    hint: "Incolla tutto il JSON della chiave del service account.",
    secret: true,
  },
  GOOGLE_SHEETS_ID: {
    label: "ID del foglio Google Sheets",
    hint: "Dall'URL del foglio: docs.google.com/spreadsheets/d/<ID>/edit.",
    secret: false,
  },
  DROPBOX_ACCESS_TOKEN: {
    label: "Dropbox access token",
    hint: "Dropbox App Console → la tua app → Generated access token.",
    secret: true,
    link: { label: "Dropbox App Console", href: "https://www.dropbox.com/developers/apps" },
  },
  NOTION_TOKEN: {
    label: "Notion token",
    hint: "Notion → Settings → Integrations → New integration → Internal Integration Secret.",
    secret: true,
    link: { label: "Notion Integrations", href: "https://www.notion.so/my-integrations" },
  },
  NOTION_DATABASE_ID: {
    label: "ID del database Notion",
    hint: "Apri il database nel browser: è la parte dopo il nome e prima del ?v=.",
    secret: false,
  },
  AIRTABLE_TOKEN: {
    label: "Airtable token",
    hint: "Airtable → Developer hub → Personal access tokens → Create token.",
    secret: true,
    link: { label: "Airtable tokens", href: "https://airtable.com/create/tokens" },
  },
  AIRTABLE_BASE_ID: {
    label: "ID della base Airtable",
    hint: "Inizia con app… e sta nell'URL della base.",
    secret: false,
  },
  CANVA_CLIENT_ID: {
    label: "Canva client ID",
    hint: "Canva Developers → la tua integrazione → Client ID.",
    secret: false,
    link: { label: "Canva Developers", href: "https://www.canva.com/developers" },
  },
  CANVA_CLIENT_SECRET: {
    label: "Canva client secret",
    hint: "Stessa pagina del client ID.",
    secret: true,
  },
  CLOUDINARY_CLOUD_NAME: {
    label: "Cloudinary cloud name",
    hint: "Cloudinary Console → Dashboard → Cloud name.",
    secret: false,
    link: { label: "Cloudinary Console", href: "https://console.cloudinary.com" },
  },
  CLOUDINARY_API_KEY: {
    label: "Cloudinary API key",
    hint: "Dashboard → API key.",
    secret: false,
  },
  CLOUDINARY_API_SECRET: {
    label: "Cloudinary API secret",
    hint: "Dashboard → API secret.",
    secret: true,
  },
  YOUTUBE_CLIENT_ID: {
    label: "YouTube client ID",
    hint: "Google Cloud Console → OAuth client per YouTube Data API v3.",
    secret: false,
    link: { label: "Google Cloud Credentials", href: "https://console.cloud.google.com/apis/credentials" },
  },
  YOUTUBE_CLIENT_SECRET: {
    label: "YouTube client secret",
    hint: "Stessa pagina del client ID.",
    secret: true,
  },
  YOUTUBE_REFRESH_TOKEN: {
    label: "YouTube refresh token",
    hint: "Token del consenso OAuth con scope youtube.upload.",
    secret: true,
  },
  TIKTOK_CLIENT_KEY: {
    label: "TikTok client key",
    hint: "TikTok for Developers → Manage apps → la tua app.",
    secret: false,
    link: { label: "TikTok for Developers", href: "https://developers.tiktok.com" },
  },
  TIKTOK_CLIENT_SECRET: {
    label: "TikTok client secret",
    hint: "Stessa pagina del client key.",
    secret: true,
  },
  LINKEDIN_CLIENT_ID: {
    label: "LinkedIn client ID",
    hint: "LinkedIn Developers → la tua app → Auth.",
    secret: false,
  },
  LINKEDIN_CLIENT_SECRET: {
    label: "LinkedIn client secret",
    hint: "Stessa pagina del client ID.",
    secret: true,
  },
  META_APP_ID: {
    label: "Meta App ID",
    hint: "Meta for Developers → la tua app → Impostazioni di base.",
    secret: false,
    link: { label: "Meta for Developers", href: "https://developers.facebook.com/apps" },
  },
  META_APP_SECRET: {
    label: "Meta App secret",
    hint: "Stessa pagina, campo Chiave segreta.",
    secret: true,
  },
  FACEBOOK_PAGE_ID: {
    label: "Facebook Page ID",
    hint: "Dalla pagina Facebook → Informazioni → ID pagina.",
    secret: false,
  },
  WHATSAPP_TOKEN: {
    label: "WhatsApp token",
    hint: "Meta for Developers → WhatsApp → API setup → Temporary access token.",
    secret: true,
  },
  WHATSAPP_PHONE_NUMBER_ID: {
    label: "WhatsApp phone number ID",
    hint: "Stessa pagina, campo Phone number ID.",
    secret: false,
  },
  VERCEL_TOKEN: {
    label: "Vercel token",
    hint: "Vercel → Account settings → Tokens → Create.",
    secret: true,
    link: { label: "Vercel Tokens", href: "https://vercel.com/account/tokens" },
  },
  NETLIFY_AUTH_TOKEN: {
    label: "Netlify token",
    hint: "Netlify → User settings → Applications → Personal access tokens.",
    secret: true,
    link: { label: "Netlify tokens", href: "https://app.netlify.com/user/applications" },
  },
  NETLIFY_SITE_ID: {
    label: "Netlify site ID",
    hint: "Site settings → General → Site ID.",
    secret: false,
  },
  DATABASE_URL: {
    label: "Database URL",
    hint: "Stringa di connessione Postgres completa, con password.",
    secret: true,
  },
  UPSTASH_REDIS_REST_URL: {
    label: "Upstash REST URL",
    hint: "Upstash Console → il tuo database → REST API.",
    secret: false,
    link: { label: "Upstash Console", href: "https://console.upstash.com" },
  },
  UPSTASH_REDIS_REST_TOKEN: {
    label: "Upstash REST token",
    hint: "Stessa pagina del REST URL.",
    secret: true,
  },
  AWS_ACCESS_KEY_ID: {
    label: "AWS access key ID",
    hint: "IAM → Users → Security credentials → Create access key.",
    secret: false,
  },
  AWS_SECRET_ACCESS_KEY: {
    label: "AWS secret access key",
    hint: "Compare una sola volta quando crei la chiave.",
    secret: true,
  },
  AWS_REGION: {
    label: "Regione AWS",
    hint: "Per esempio eu-south-1 o us-east-1.",
    secret: false,
    placeholder: "eu-south-1",
  },
  AWS_BUCKET: {
    label: "Bucket S3",
    hint: "Nome del bucket.",
    secret: false,
  },
  STRIPE_SECRET_KEY: {
    label: "Stripe secret key",
    hint: "Stripe Dashboard → Developers → API keys. Inizia con sk_.",
    secret: true,
    link: { label: "Stripe API keys", href: "https://dashboard.stripe.com/apikeys" },
  },
  BREVO_API_KEY: {
    label: "Brevo API key",
    hint: "Brevo → SMTP & API → API keys.",
    secret: true,
    link: { label: "Brevo API keys", href: "https://app.brevo.com/settings/keys/api" },
  },
  HUBSPOT_ACCESS_TOKEN: {
    label: "HubSpot access token",
    hint: "HubSpot → Settings → Integrations → Private apps.",
    secret: true,
  },
  SHOPIFY_STORE_DOMAIN: {
    label: "Dominio Shopify",
    hint: "Per esempio il-mio-negozio.myshopify.com.",
    secret: false,
  },
  SHOPIFY_ADMIN_TOKEN: {
    label: "Shopify Admin API token",
    hint: "Shopify → Apps → Develop apps → Admin API access token.",
    secret: true,
  },
  GA4_PROPERTY_ID: {
    label: "GA4 property ID",
    hint: "Google Analytics → Amministrazione → Proprietà → ID proprietà.",
    secret: false,
  },
  META_ADS_TOKEN: {
    label: "Meta Ads token",
    hint: "Meta for Developers → Marketing API → access token.",
    secret: true,
  },
  META_AD_ACCOUNT_ID: {
    label: "Meta ad account ID",
    hint: "Inizia con act_ e sta in Ads Manager.",
    secret: false,
  },
};

export function metaFor(key: string): KeyMeta {
  const found = keyMeta[key];
  const secret = found?.secret ?? SECRET.test(key);
  return {
    label: found?.label ?? key,
    hint: found?.hint ?? `Incolla qui il valore di ${key}.`,
    secret,
    placeholder: found?.placeholder ?? (secret ? "••••••••" : key),
    link: found?.link,
  };
}
