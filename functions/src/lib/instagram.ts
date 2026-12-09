import { createCipheriv, createDecipheriv, createHash, randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { env, IG_APP_SECRET, IG_TOKEN_ENC_KEY, requiredEnv } from "./env.js";

export const IG_SCOPES = [
  "instagram_business_basic",
  "instagram_business_content_publish",
  "instagram_business_manage_insights",
] as const;

const GRAPH = () => `https://graph.instagram.com/${env("IG_API_VERSION", "v27.0")}`;
const AUTH_BASE = "https://www.instagram.com/oauth/authorize";

export class InstagramError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly metaCode?: number,
    readonly subcode?: number,
  ) {
    super(message);
  }
}

export function redirectUri(): string {
  return requiredEnv("IG_REDIRECT_URI");
}

export function buildAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: requiredEnv("IG_APP_ID"),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: IG_SCOPES.join(","),
    state,
  });
  return `${AUTH_BASE}?${params.toString()}`;
}

export function signState(uid: string): string {
  const payload = `${uid}.${Date.now()}`;
  const sig = createHmac("sha256", IG_APP_SECRET.value()).update(payload).digest("base64url");
  return `${Buffer.from(payload).toString("base64url")}.${sig}`;
}

export function verifyState(state: string): { uid: string } {
  const [encoded, sig] = state.split(".");
  if (!encoded || !sig) throw new InstagramError("State non valido.", 400);
  const payload = Buffer.from(encoded, "base64url").toString("utf8");
  const expected = createHmac("sha256", IG_APP_SECRET.value()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new InstagramError("Firma dello state non valida.", 400);
  }
  const [uid, issuedAt] = payload.split(".");
  if (!uid || Date.now() - Number(issuedAt) > 10 * 60_000) {
    throw new InstagramError("State scaduto. Riprova il collegamento.", 400);
  }
  return { uid };
}

/** AES-256-GCM. Tokens never leave the backend in clear text. */
function encryptionKey(): Buffer {
  return createHash("sha256").update(IG_TOKEN_ENC_KEY.value()).digest();
}

export function encryptToken(token: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${enc.toString("base64")}.${tag.toString("base64")}`;
}

export function decryptToken(payload: string): string {
  const [ivB64, dataB64, tagB64] = payload.split(".");
  if (!ivB64 || !dataB64 || !tagB64) throw new InstagramError("Token cifrato non valido.", 500);
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}

interface TokenResponse {
  access_token: string;
  expires_in?: number;
  user_id?: string | number;
}

async function postForm<T>(url: string, body: Record<string, string>): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  });
  const json = (await response.json()) as T & { error_message?: string; error?: { message?: string } };
  if (!response.ok) {
    throw new InstagramError(json.error?.message ?? json.error_message ?? "Richiesta Instagram fallita.", response.status);
  }
  return json;
}

export async function exchangeCode(code: string): Promise<{ token: string; igUserId: string }> {
  const short = await postForm<TokenResponse>("https://api.instagram.com/oauth/access_token", {
    client_id: requiredEnv("IG_APP_ID"),
    client_secret: IG_APP_SECRET.value(),
    grant_type: "authorization_code",
    redirect_uri: redirectUri(),
    code,
  });

  const longUrl = new URL("https://graph.instagram.com/access_token");
  longUrl.searchParams.set("grant_type", "ig_exchange_token");
  longUrl.searchParams.set("client_secret", IG_APP_SECRET.value());
  longUrl.searchParams.set("access_token", short.access_token);
  const longRes = await fetch(longUrl);
  if (!longRes.ok) throw new InstagramError("Scambio del token di lunga durata fallito.", longRes.status);
  const long = (await longRes.json()) as TokenResponse;

  return {
    token: long.access_token,
    igUserId: String(short.user_id ?? ""),
  };
}

export async function refreshLongLivedToken(token: string): Promise<{ token: string; expiresAt: string }> {
  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", token);
  const res = await fetch(url);
  if (!res.ok) throw new InstagramError("Refresh del token fallito: ricollega l'account.", res.status);
  const json = (await res.json()) as TokenResponse;
  const expiresIn = json.expires_in ?? 60 * 24 * 3600;
  return {
    token: json.access_token,
    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
  };
}

async function graph<T>(path: string, token: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${GRAPH()}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const json = (await res.json()) as T & { error?: { message?: string; code?: number; error_subcode?: number } };
  if (!res.ok || json.error) {
    throw new InstagramError(
      json.error?.message ?? "Errore Instagram.",
      res.status,
      json.error?.code,
      json.error?.error_subcode,
    );
  }
  return json;
}

export interface IgProfile {
  igUserId: string;
  username: string;
  avatarUrl: string | null;
  accountType: string;
}

export async function getProfile(token: string, igUserId: string): Promise<IgProfile> {
  const data = await graph<{
    user_id?: string | number;
    username?: string;
    account_type?: string;
    profile_picture_url?: string;
  }>("/me", token, { fields: "user_id,username,account_type,profile_picture_url" });
  return {
    igUserId: String(data.user_id ?? igUserId),
    username: data.username ?? "account",
    avatarUrl: data.profile_picture_url ?? null,
    accountType: data.account_type ?? "BUSINESS",
  };
}

/**
 * Trial Reel container. `graduation_strategy` is always MANUAL:
 * a trial reel must never be converted to a follower reel automatically.
 */
export async function createTrialReelContainer(
  igUserId: string,
  token: string,
  videoUrl: string,
  caption: string,
): Promise<string> {
  const res = await fetch(`${GRAPH()}/${igUserId}/media`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      media_type: "REELS",
      video_url: videoUrl,
      caption,
      share_to_feed: true,
      trial_params: { graduation_strategy: "MANUAL" },
    }),
  });
  const json = (await res.json()) as {
    id?: string;
    error?: { message?: string; code?: number; error_subcode?: number };
  };
  if (!res.ok || !json.id) {
    throw new InstagramError(json.error?.message ?? "Creazione del container fallita.", res.status);
  }
  return json.id;
}

export type ContainerState = "EXPIRED" | "ERROR" | "FINISHED" | "IN_PROGRESS" | "PUBLISHED";

export async function getContainerState(creationId: string, token: string): Promise<ContainerState> {
  const data = await graph<{ status_code?: ContainerState; status?: string }>(`/${creationId}`, token, {
    fields: "status_code,status",
  });
  return data.status_code ?? "IN_PROGRESS";
}

export async function publishContainer(igUserId: string, token: string, creationId: string): Promise<string> {
  const res = await fetch(`${GRAPH()}/${igUserId}/media_publish`, {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ creation_id: creationId }),
  });
  const json = (await res.json()) as { id?: string; error?: { message?: string; code?: number } };
  if (!res.ok || !json.id) {
    throw new InstagramError(json.error?.message ?? "Pubblicazione fallita.", res.status);
  }
  return json.id;
}

export interface IgInsights {
  views: number;
  reach: number;
  likes: number;
  comments: number;
  saves: number;
  shares: number;
}

export async function fetchMediaInsights(mediaId: string, token: string): Promise<IgInsights> {
  const metrics = "views,reach,likes,comments,saved,shares";
  const data = await graph<{
    data?: Array<{ name: string; values?: Array<{ value: number }>; total_value?: { value: number } }>;
  }>(`/${mediaId}/insights`, token, { metric: metrics });

  const map = new Map<string, number>();
  for (const item of data.data ?? []) {
    const value = item.total_value?.value ?? item.values?.[0]?.value ?? 0;
    map.set(item.name, value);
  }
  return {
    views: map.get("views") ?? 0,
    reach: map.get("reach") ?? 0,
    likes: map.get("likes") ?? 0,
    comments: map.get("comments") ?? 0,
    saves: map.get("saved") ?? map.get("saves") ?? 0,
    shares: map.get("shares") ?? 0,
  };
}

export function isTokenExpired(expiresAt: string, marginHours = 48): boolean {
  return new Date(expiresAt).getTime() - marginHours * 3600_000 < Date.now();
}

export function errorCode(error: unknown): number | undefined {
  return error instanceof InstagramError ? error.metaCode : undefined;
}
