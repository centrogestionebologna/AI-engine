import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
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
  file: File;
  meta: { duration: number; width: number; height: number };
  title: string;
  level: Level;
  variantCount: number;
}

export interface PreviewUrls {
  [variantId: string]: { videoUrl: string | null; thumbUrl: string | null };
}

export interface ConfirmPostInput {
  variantId: string;
  caption: string;
  scheduledAt: string;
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
}

async function callable<T>(name: string, data?: unknown): Promise<T> {
  if (apiBaseUrl) {
    const current = getFirebaseAuth().currentUser;
    const token = current ? await current.getIdToken() : "";
    const response = await fetch(`${apiBaseUrl}/api/call/${name}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ data: data ?? {} }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      result?: T;
      error?: { message?: string };
    };
    if (!response.ok) throw new Error(payload.error?.message ?? "Errore del server. Riprova.");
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

export const api: ApiClient = {
  async getProfile() {
    const uid = requireOnline();
    const snap = await getDoc(doc(getDb(), "users", uid));
    if (!snap.exists()) return null;
    return { uid, ...(snap.data() as Omit<UserProfile, "uid">) };
  },

  async listBatches() {
    const uid = requireOnline();
    const snap = await getDocs(
      query(collection(getDb(), "batches"), where("ownerUid", "==", uid), orderBy("createdAt", "desc"), limit(50)),
    );
    return snap.docs.map((item) => ({ id: item.id, ...item.data() }) as Batch);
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
    const created = await callable<{ batchId: string; uploadUrl: string; r2Key: string }>("createBatch", {
      title: input.title,
      level: input.level,
      variantCount: input.variantCount,
      sourceVideo: {
        fileName: input.file.name,
        duration: input.meta.duration,
        width: input.meta.width,
        height: input.meta.height,
        size: input.file.size,
        mime: input.file.type,
      },
    });

    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", created.uploadUrl, true);
      xhr.setRequestHeader("Content-Type", input.file.type || "video/mp4");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload non riuscito.")));
      xhr.onerror = () => reject(new Error("Upload non riuscito: controlla la connessione."));
      xhr.send(input.file);
    });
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
    const snap = await getDocs(
      query(collection(getDb(), "scheduledPosts"), where("batchId", "==", batchId), orderBy("scheduledAt", "asc")),
    );
    return snap.docs.map((item) => ({ id: item.id, ...item.data() }) as ScheduledPost);
  },

  async listAllPosts() {
    const uid = requireOnline();
    const snap = await getDocs(
      query(
        collection(getDb(), "scheduledPosts"),
        where("ownerUid", "==", uid),
        orderBy("scheduledAt", "desc"),
        limit(100),
      ),
    );
    return snap.docs.map((item) => ({ id: item.id, ...item.data() }) as ScheduledPost);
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
};
