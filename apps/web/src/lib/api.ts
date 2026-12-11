import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  type Batch,
  type IgAccountView,
  type Level,
  type MetricSnapshot,
  type PageProfileInput,
  type ScheduledPost,
  type UserProfile,
  type Variant,
} from "@app/shared";
import { getDb, getFirebaseAuth, getFns } from "./firebase";
import { apiBaseUrl } from "./config";

export interface NewBatchInput {
  file?: File | null;
  meta?: { duration: number; width: number; height: number };
  sourceKind?: "video" | "image" | "text" | "link";
  sourceText?: string;
  sourceUrl?: string;
  title: string;
  level: Level;
  variantCount: number;
  ai?: {
    brief?: string;
    captions?: string[];
    providers?: string[];
  };
}

export interface AiDraftResult {
  brief: string;
  captions: string[];
  hashtags: string;
  providers: string[];
  warnings: string[];
}

export interface FreebuffTaskResult {
  id: string;
  label: string;
  ok: boolean;
  provider?: string;
  output?: string;
  error?: string;
}

export interface FreebuffTasksResult {
  results: FreebuffTaskResult[];
  checkedAt: string;
}

export interface PreviewUrls {
  [variantId: string]: { videoUrl: string | null; thumbUrl: string | null };
}

export interface ConfirmPostInput {
  variantId: string;
  caption: string;
  scheduledAt: string;
}

export interface IntegrationProviderStatus {
  label: string;
  configured: boolean;
  missing: string[];
  adapter: boolean;
  note: string;
}

export interface IntegrationStatus {
  backend: boolean;
  checkedAt: string;
  providers: Record<string, IntegrationProviderStatus>;
}

export interface IntegrationTestResult {
  ok: boolean;
  code: string;
  status?: number;
  message: string;
}

export interface BackendHealth {
  ok: boolean;
  url: string;
  status: number | null;
  message: string;
  body: string;
}

export interface SetupKeyStatus {
  key: string;
  configured: boolean;
  source: "app" | "environment" | "none";
}

export interface SetupStatus {
  keys: SetupKeyStatus[];
  checkedAt: string;
}

export interface SetupSaveResult {
  saved: string[];
  removed: string[];
  checkedAt: string;
}

export interface AccountRecord {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string | null;
  provider: string;
  createdAt: string;
  lastSeenAt: string;
  signIns: number;
}

export interface BufferChannel {
  id: string;
  name: string;
  service: string;
}

export interface BufferChannelsResult {
  ok: boolean;
  code: string;
  message: string;
  channels: BufferChannel[];
}

export interface BufferScheduleResult {
  ok: boolean;
  code: string;
  message: string;
  postId?: string;
  dueAt?: string;
}

export interface ApiClient {
  getProfile(): Promise<UserProfile | null>;
  listBatches(): Promise<Batch[]>;
  getBatch(batchId: string): Promise<{ batch: Batch; variants: Variant[] }>;
  createBatch(input: NewBatchInput, onProgress: (percent: number) => void): Promise<string>;
  startGeneration(batchId: string): Promise<void>;
  getPreviewUrls(batchId: string): Promise<PreviewUrls>;
  updateVariant(batchId: string, variantId: string, patch: { caption?: string; selected?: boolean }): Promise<void>;
  listPosts(batchId: string): Promise<ScheduledPost[]>;
  listAllPosts(): Promise<ScheduledPost[]>;
  getSnapshots(postIds: string[]): Promise<Record<string, MetricSnapshot[]>>;
  confirmSchedule(batchId: string, posts: ConfirmPostInput[]): Promise<void>;
  cancelSchedule(batchId: string): Promise<void>;
  refreshMetrics(batchId: string): Promise<void>;
  getIgAccount(): Promise<IgAccountView | null>;
  startInstagramAuth(): Promise<void>;
  disconnectInstagram(): Promise<void>;
  deleteAccount(): Promise<void>;
  exportData(): Promise<void>;
  downloadVariant(batchId: string, variantId: string, index: number): Promise<void>;
  savePageProfile(profile: PageProfileInput): Promise<void>;
  getIntegrationStatus(): Promise<IntegrationStatus>;
  testIntegration(provider: string): Promise<IntegrationTestResult>;
  notifyIntegration(provider: string, message: string): Promise<IntegrationTestResult>;
  aiDraft(input: {
    title: string;
    level: Level;
    variantCount: number;
    providers: string[];
    sourceKind?: "video" | "image" | "text" | "link";
    sourceText?: string;
    sourceUrl?: string;
  }): Promise<AiDraftResult>;
  freebuffTasks(input: {
    tasks: string[];
    title?: string;
    input?: string;
  }): Promise<FreebuffTasksResult>;
  getSetupStatus(): Promise<SetupStatus>;
  saveSetupSecrets(values: Record<string, string>): Promise<SetupSaveResult>;
  recordSignIn(): Promise<AccountRecord>;
  getMyAccount(): Promise<AccountRecord | null>;
  bufferChannels(): Promise<BufferChannelsResult>;
  bufferSchedule(input: {
    text: string;
    channelId: string;
    mode: "addToQueue" | "shareNow" | "customScheduled";
    dueAt?: string;
  }): Promise<BufferScheduleResult>;
}

async function callable<T>(name: string, data?: unknown): Promise<T> {
  if (apiBaseUrl) {
    const current = getFirebaseAuth().currentUser;
    const token = current ? await current.getIdToken() : "";
    const endpoint = `${apiBaseUrl}/api/call/${name}`;
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ data: data ?? {} }),
      });
    } catch (caught) {
      const failure = caught as { name?: string; message?: string };
      const error = new Error(
        `${failure.name ?? "Error"}: ${failure.message ?? "richiesta fallita"} URL: ${endpoint}`,
      );
      (error as Error & { code?: string }).code = "network_error";
      throw error;
    }
    const payload = (await response.json().catch(() => ({}))) as {
      result?: T;
      error?: { code?: string; message?: string };
    };
    if (!response.ok) {
      const code = payload.error?.code ?? `http_${response.status}`;
      const message = payload.error?.message ?? response.statusText ?? "Risposta senza messaggio.";
      const error = new Error(`${code}: ${message}`);
      (error as Error & { code?: string }).code = code;
      throw error;
    }
    return payload.result as T;
  }

  const fn = httpsCallable(getFns(), name);
  const result = await fn(data ?? {});
  return result.data as T;
}

function requireOnline(): string {
  const uid = getFirebaseAuth().currentUser?.uid;
  if (!uid) throw new Error("Accedi per continuare.");
  return uid;
}

/** Read a stored date as milliseconds. Accepts ISO strings, numbers and Firestore timestamps. */
function timeValue(value: unknown): number {
  if (typeof value === "string") return Date.parse(value) || 0;
  if (typeof value === "number") return value;
  const stamp = value as { toDate?: () => Date } | null;
  if (stamp && typeof stamp.toDate === "function") return stamp.toDate().getTime();
  return 0;
}

export const api: ApiClient = {
  async getProfile() {
    const uid = requireOnline();
    const snap = await getDoc(doc(getDb(), "users", uid));
    if (!snap.exists()) return null;
    return { uid, ...(snap.data() as Omit<UserProfile, "uid">) };
  },

  async listBatches() {
    const uid = requireOnline();
    // Equality filter only, then sort here: Firestore needs no composite index for this.
    const snap = await getDocs(query(collection(getDb(), "batches"), where("ownerUid", "==", uid)));
    return snap.docs
      .map((item) => ({ id: item.id, ...item.data() }) as Batch)
      .sort((a, b) => timeValue(b.createdAt) - timeValue(a.createdAt))
      .slice(0, 50);
  },

  async getBatch(batchId) {
    requireOnline();
    const batchSnap = await getDoc(doc(getDb(), "batches", batchId));
    if (!batchSnap.exists()) throw new Error("Lotto non trovato.");
    const variantsSnap = await getDocs(
      query(collection(getDb(), `batches/${batchId}/variants`), orderBy("index", "asc")),
    );
    return {
      batch: { id: batchSnap.id, ...batchSnap.data() } as Batch,
      variants: variantsSnap.docs.map((item) => ({ id: item.id, ...item.data() }) as Variant),
    };
  },

  async createBatch(input, onProgress) {
    requireOnline();
    const kind = input.sourceKind ?? (input.sourceText?.trim() ? "text" : input.sourceUrl?.trim() ? "link" : input.file ? "video" : "text");
    const created = await callable<{ batchId: string; uploadUrl: string; r2Key: string }>("createBatch", {
      title: input.title,
      level: input.level,
      variantCount: input.variantCount,
      sourceKind: kind,
      ...(input.sourceText?.trim() ? { sourceText: input.sourceText.trim() } : {}),
      ...(input.sourceUrl?.trim() ? { sourceUrl: input.sourceUrl.trim() } : {}),
      ...(input.ai ? { ai: input.ai } : {}),
      ...(input.file && input.meta
        ? {
            sourceVideo: {
              fileName: input.file.name,
              duration: input.meta.duration,
              width: input.meta.width,
              height: input.meta.height,
              size: input.file.size,
              mime: input.file.type,
            },
          }
        : {}),
    });

    if (input.file && created.uploadUrl) {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", created.uploadUrl, true);
        xhr.setRequestHeader("Content-Type", input.file!.type || "video/mp4");
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
        };
        xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload non riuscito.")));
        xhr.onerror = () => reject(new Error("Upload non riuscito: controlla la connessione."));
        xhr.send(input.file);
      });
    }
    onProgress(100);

    await callable("beginGeneration", { batchId: created.batchId });
    return created.batchId;
  },

  async startGeneration(batchId) {
    await callable("beginGeneration", { batchId });
  },

  async getPreviewUrls(batchId) {
    const result = await callable<{ urls: PreviewUrls }>("getPreviewUrls", { batchId });
    return result.urls;
  },

  async updateVariant(batchId, variantId, patch) {
    requireOnline();
    await updateDoc(doc(getDb(), `batches/${batchId}/variants/${variantId}`), patch);
  },

  async listPosts(batchId) {
    requireOnline();
    // Equality filter only, then sort here: Firestore needs no composite index for this.
    const snap = await getDocs(query(collection(getDb(), "scheduledPosts"), where("batchId", "==", batchId)));
    return snap.docs
      .map((item) => ({ id: item.id, ...item.data() }) as ScheduledPost)
      .sort((a, b) => timeValue(a.scheduledAt) - timeValue(b.scheduledAt));
  },

  async listAllPosts() {
    const uid = requireOnline();
    // Equality filter only, then sort here: Firestore needs no composite index for this.
    const snap = await getDocs(query(collection(getDb(), "scheduledPosts"), where("ownerUid", "==", uid)));
    return snap.docs
      .map((item) => ({ id: item.id, ...item.data() }) as ScheduledPost)
      .sort((a, b) => timeValue(b.scheduledAt) - timeValue(a.scheduledAt))
      .slice(0, 100);
  },

  async getSnapshots(postIds) {
    requireOnline();
    const entries = await Promise.all(
      postIds.map(async (postId) => {
        const snap = await getDocs(collection(getDb(), `metrics/${postId}/snapshots`));
        const rows = snap.docs.map((item) => item.data() as MetricSnapshot);
        return [postId, rows.sort((a, b) => a.checkpointHours - b.checkpointHours)] as const;
      }),
    );
    return Object.fromEntries(entries);
  },

  async confirmSchedule(batchId, posts) {
    await callable("confirmSchedule", { batchId, posts, igAccountConfirmed: true });
  },

  async cancelSchedule(batchId) {
    await callable("cancelBatchSchedule", { batchId });
  },

  async refreshMetrics(batchId) {
    await callable("refreshBatchMetrics", { batchId });
  },

  async getIgAccount() {
    const uid = requireOnline();
    const snap = await getDoc(doc(getDb(), "igAccounts", uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const view: IgAccountView = {
      igUserId: String(data.igUserId ?? ""),
      username: String(data.username ?? "account"),
      avatarUrl: (data.avatarUrl as string | null) ?? null,
      expiresAt: String(data.expiresAt ?? ""),
      scopes: (data.scopes as string[]) ?? [],
      connectedAt: String(data.connectedAt ?? ""),
      status: (data.status as IgAccountView["status"]) ?? "connected",
    };
    return view;
  },

  async startInstagramAuth() {
    const result = await callable<{ authUrl: string }>("startInstagramAuth");
    window.location.assign(result.authUrl);
  },

  async disconnectInstagram() {
    await callable("disconnectInstagram");
  },

  async deleteAccount() {
    await callable("deleteAccount", { confirm: "ELIMINA" });
    await getFirebaseAuth().signOut();
  },

  async exportData() {
    const result = await callable<{ url: string }>("exportAccountData");
    window.open(result.url, "_blank", "noopener,noreferrer");
  },

  async downloadVariant(batchId, variantId) {
    const urls = await this.getPreviewUrls(batchId);
    const url = urls[variantId]?.videoUrl;
    if (!url) throw new Error("Il file non è disponibile: potrebbe essere stato eliminato dalla retention.");
    window.open(url, "_blank", "noopener,noreferrer");
  },

  async savePageProfile(profile) {
    await callable("savePageProfile", { profile });
  },

  async getIntegrationStatus() {
    return callable<IntegrationStatus>("integrationStatus");
  },

  async testIntegration(provider) {
    return callable<IntegrationTestResult>("testIntegration", { provider });
  },

  async notifyIntegration(provider, message) {
    return callable<IntegrationTestResult>("notifyIntegration", { provider, message });
  },

  async aiDraft(input) {
    return callable<AiDraftResult>("aiDraft", input);
  },

  async freebuffTasks(input) {
    return callable<FreebuffTasksResult>("freebuffTasks", input);
  },

  async getSetupStatus() {
    return callable<SetupStatus>("setupStatus");
  },

  async saveSetupSecrets(values) {
    return callable<SetupSaveResult>("saveSetupSecrets", { values });
  },

  async recordSignIn() {
    return callable<AccountRecord>("recordSignIn");
  },

  async getMyAccount() {
    return callable<AccountRecord | null>("getMyAccount");
  },

  async bufferChannels() {
    return callable<BufferChannelsResult>("bufferChannels");
  },

  async bufferSchedule(input) {
    return callable<BufferScheduleResult>("bufferSchedule", input);
  },
};

/**
 * A free Render service sleeps after 15 minutes without traffic, and the first
 * request can take up to about one minute while it starts again. A short
 * timeout turned that wait into "Failed to fetch", so we wait and try twice.
 */
const HEALTH_TIMEOUT_MS = 45_000;
const HEALTH_ATTEMPTS = 2;

export async function checkBackend(): Promise<BackendHealth> {
  if (!apiBaseUrl) {
    return {
      ok: false,
      url: "",
      status: null,
      message: "L'URL del backend non è impostato. Apri Configurazione e incollalo (oppure imposta VITE_API_BASE_URL).",
      body: "",
    };
  }
  const url = `${apiBaseUrl}/health`;
  let last: { name: string; message: string } = { name: "Error", message: "richiesta fallita" };

  for (let attempt = 1; attempt <= HEALTH_ATTEMPTS; attempt += 1) {
    const started = Date.now();
    try {
      const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
      });
      const body = await response.text();
      const seconds = Math.max(1, Math.round((Date.now() - started) / 1000));
      return {
        ok: response.ok,
        url,
        status: response.status,
        message: response.ok
          ? `Il backend risponde in ${seconds} s.`
          : `HTTP ${response.status} ${response.statusText}`,
        body: body.slice(0, 1_000),
      };
    } catch (error) {
      const caught = error as { name?: string; message?: string };
      last = { name: caught.name ?? "Error", message: caught.message ?? "richiesta fallita" };
      if (attempt < HEALTH_ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, 2_000));
    }
  }

  return {
    ok: false,
    url,
    status: null,
    message:
      `${last.name}: ${last.message}. Il servizio gratuito Render si spegne dopo 15 minuti senza traffico: ` +
      "la prima richiesta lo sveglia e può servire fino a 1 minuto. Premi di nuovo Verifica connessione. " +
      `Se l'errore resta, apri ${url} in una nuova scheda: se vedi {\"ok\":true} è la tua rete o un'estensione del browser a bloccare il dominio.`,
    body: "",
  };
}
