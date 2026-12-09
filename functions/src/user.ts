import { onCall } from "firebase-functions/v2/https";
import { REGION } from "./lib/env.js";
import { db, now, requireUid } from "./lib/admin.js";

/**
 * Creates the profile once, after the first sign-in. The app is free: there is
 * no subscription, no quota and no payment data.
 */
export const ensureProfile = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request);
  const ref = db.doc(`users/${uid}`);
  const snap = await ref.get();
  if (snap.exists) {
    return { created: false, profile: { uid, ...snap.data() } };
  }
  const token = (request.auth?.token ?? {}) as { email?: string; name?: string };
  const timestamp = now();
  const profile = {
    email: String(token.email ?? ""),
    displayName: String(token.name ?? token.email ?? "Creator"),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await ref.set(profile);
  await db.collection("auditLogs").add({
    ownerUid: uid,
    action: "batch_created",
    detail: "Profilo creato.",
    createdAt: timestamp,
  });
  return { created: true, profile: { uid, ...profile } };
});
