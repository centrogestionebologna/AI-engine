import { HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import { DEFAULT_ENGINE_SETTINGS, ENGINE_VERSION, EngineSettingsSchema, type EngineSettings } from "@app/shared";
import { db, now, requireUid } from "./admin.js";

export { ENGINE_VERSION };

export function isAdminRequest(request: CallableRequest): boolean {
  const token = request.auth?.token as { admin?: unknown } | undefined;
  return token?.admin === true;
}

export function assertAdmin(request: CallableRequest): string {
  const uid = requireUid(request);
  if (!isAdminRequest(request)) {
    throw new HttpsError("permission-denied", "Questa azione richiede il ruolo admin.");
  }
  return uid;
}

export async function getEngineSettings(): Promise<EngineSettings> {
  const snap = await db.doc("engineSettings/main").get();
  if (!snap.exists) return DEFAULT_ENGINE_SETTINGS;
  const parsed = EngineSettingsSchema.safeParse({ ...DEFAULT_ENGINE_SETTINGS, ...snap.data() });
  return parsed.success ? parsed.data : DEFAULT_ENGINE_SETTINGS;
}

export async function saveEngineSettings(settings: EngineSettings, adminUid: string): Promise<EngineSettings> {
  const payload: EngineSettings = { ...settings, updatedAt: now(), updatedBy: adminUid };
  await db.doc("engineSettings/main").set(payload, { merge: true });
  return payload;
}

export async function auditAdmin(adminUid: string, detail: string): Promise<void> {
  await db.collection("auditLogs").add({
    ownerUid: adminUid,
    action: "admin_action",
    detail: `Admin: ${detail}`.slice(0, 500),
    createdAt: now(),
  });
}
