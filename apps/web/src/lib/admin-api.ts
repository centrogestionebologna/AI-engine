import { httpsCallable } from "firebase/functions";
import type { EngineSettings, PlaybookRule, PlaybookStatus } from "@app/shared";
import { getFns } from "./firebase";

async function call<T>(name: string, data?: unknown): Promise<T> {
  const fn = httpsCallable(getFns(), name);
  const result = await fn(data ?? {});
  return result.data as T;
}

export interface AdminOverview {
  engineVersion: number;
  counts: {
    users: number;
    batches: number;
    posts: number;
    published: number;
    competitors: number;
    pendingCompetitors: number;
  };
  featureFlags: EngineSettings["featureFlags"];
  budgets: EngineSettings["budgets"];
  recentAudit: Array<{ id: string; action?: string; detail?: string; createdAt?: string; ownerUid?: string }>;
}

export const adminApi = {
  overview: () => call<AdminOverview>("adminGetOverview"),
  saveSettings: (settings: EngineSettings) => call<{ settings: EngineSettings }>("adminSaveEngineSettings", { settings }),
  seedPlaybook: (overwrite = false) =>
    call<{ created: number; updated: number; total: number }>("adminSeedPlaybook", { overwrite }),
  reviewRule: (input: { id: string; status: PlaybookStatus; reviewInDays?: number }) =>
    call<{ ok: boolean; reviewDue: string }>("adminReviewPlaybookRule", input),
  saveRule: (rule: PlaybookRule) => call<{ rule: PlaybookRule }>("adminUpsertPlaybookRule", { rule }),
  setRole: (email: string, admin: boolean) => call<{ uid: string; admin: boolean }>("adminSetRole", { email, admin }),
  bootstrap: () => call<{ admin: boolean; refreshTokenRequired: boolean }>("bootstrapAdmin"),
};
