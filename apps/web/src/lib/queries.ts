import { useQuery } from "@tanstack/react-query";
import { collection, doc, getDoc, getDocs, orderBy, query } from "firebase/firestore";
import {
  DEFAULT_ENGINE_SETTINGS,
  EngineSettingsSchema,
  PageProfileInputSchema,
  PlaybookRuleSchema,
  type Batch,
  type EngineSettings,
  type MetricSnapshot,
  type PageProfileInput,
  type PlaybookRule,
  type ScheduledPost,
  type Variant,
  type VoiceProfile,
} from "@app/shared";
import { getDb, getFirebaseAuth } from "./firebase";
import { isFirebaseConfigured } from "./config";
import { api } from "./api";
import { useAuth } from "./auth";

const ACTIVE_STATUSES = new Set(["queued", "generating", "publishing", "scheduled", "uploading"]);

export interface StoredPageProfile extends PageProfileInput {
  ownerUid: string;
  status: "draft" | "ready";
  voiceProfile: VoiceProfile;
  createdAt: string;
  updatedAt: string;
}

export function useProfile() {
  const { user, loading } = useAuth();
  return useQuery({
    queryKey: ["profile", user?.uid],
    queryFn: () => api.getProfile(),
    enabled: Boolean(user) && !loading,
    refetchInterval: 10_000,
  });
}

export function useBatches() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["batches", user?.uid],
    queryFn: () => api.listBatches(),
    enabled: Boolean(user),
    refetchInterval: (query) => {
      const data = query.state.data as Batch[] | undefined;
      const busy = data?.some((batch) => ACTIVE_STATUSES.has(batch.status));
      return busy ? 2_000 : 15_000;
    },
  });
}

export function useBatch(batchId: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["batch", batchId, user?.uid],
    queryFn: () => api.getBatch(batchId as string),
    enabled: Boolean(batchId) && Boolean(user),
    refetchInterval: (query) => {
      const data = query.state.data as { batch: Batch } | undefined;
      const status = data?.batch.status;
      if (status === "generating" || status === "queued" || status === "uploading") return 1_200;
      if (status === "publishing") return 3_000;
      return 15_000;
    },
  });
}

export function usePreviewUrls(batchId: string | undefined, variants: Variant[] | undefined) {
  const ready = (variants ?? []).filter((variant) => variant.status === "ready").length;
  return useQuery({
    queryKey: ["previews", batchId, ready],
    queryFn: () => api.getPreviewUrls(batchId as string),
    enabled: Boolean(batchId) && ready > 0,
    staleTime: 10 * 60_000,
    refetchInterval: false,
  });
}

export function usePosts(batchId: string | undefined) {
  return useQuery({
    queryKey: ["posts", batchId],
    queryFn: () => api.listPosts(batchId as string),
    enabled: Boolean(batchId),
    refetchInterval: 2_000,
  });
}

export function useAllPosts() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["posts", "all", user?.uid],
    queryFn: () => api.listAllPosts(),
    enabled: Boolean(user),
    refetchInterval: 15_000,
  });
}

export function useSnapshots(postIds: string[]) {
  const key = [...postIds].sort().join(",");
  return useQuery({
    queryKey: ["snapshots", key],
    queryFn: () => api.getSnapshots(postIds),
    enabled: postIds.length > 0,
    refetchInterval: 6_000,
  });
}

export function useIgAccount() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["ig", user?.uid],
    queryFn: () => api.getIgAccount(),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });
}

export function useIsAdmin() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["isAdmin", user?.uid],
    enabled: Boolean(user) && isFirebaseConfigured,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const current = getFirebaseAuth().currentUser;
      if (!current) return false;
      const token = await current.getIdTokenResult();
      return token.claims.admin === true;
    },
  });
}

export function usePageProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["pageProfile", user?.uid],
    enabled: Boolean(user) && isFirebaseConfigured,
    queryFn: async () => {
      const uid = user?.uid as string;
      const snap = await getDoc(doc(getDb(), "pageProfiles", uid));
      if (!snap.exists()) return null;
      const data = snap.data();
      const parsed = PageProfileInputSchema.safeParse(data);
      const input = parsed.success ? parsed.data : null;
      return {
        ownerUid: uid,
        status: (data.status as "draft" | "ready") ?? "draft",
        voiceProfile: data.voiceProfile,
        createdAt: String(data.createdAt ?? ""),
        updatedAt: String(data.updatedAt ?? ""),
        ...(input ?? {}),
      } as StoredPageProfile;
    },
  });
}

export function usePlaybookRules() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["playbookRules", user?.uid],
    enabled: Boolean(user) && isFirebaseConfigured,
    queryFn: async () => {
      const snap = await getDocs(query(collection(getDb(), "playbookRules"), orderBy("id", "asc")));
      return snap.docs
        .map((item) => PlaybookRuleSchema.safeParse({ id: item.id, ...item.data() }))
        .filter((result): result is { success: true; data: PlaybookRule } => result.success)
        .map((result) => result.data);
    },
  });
}

export function useEngineSettings() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["engineSettings", user?.uid],
    enabled: Boolean(user) && isFirebaseConfigured,
    queryFn: async () => {
      const snap = await getDoc(doc(getDb(), "engineSettings", "main"));
      if (!snap.exists()) return DEFAULT_ENGINE_SETTINGS;
      const parsed = EngineSettingsSchema.safeParse({ ...DEFAULT_ENGINE_SETTINGS, ...snap.data() });
      return parsed.success ? parsed.data : DEFAULT_ENGINE_SETTINGS;
    },
  });
}

export type { Batch, MetricSnapshot, ScheduledPost, EngineSettings };
