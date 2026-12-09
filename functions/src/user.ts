import { onCall } from "firebase-functions/v2/https";
import { LIMITS } from "@app/shared";
import { REGION } from "./lib/env.js";
import { db, now, requireUid } from "./lib/admin.js";

/**
 * Creates the profile once, after the first sign-in. Status, subscription and
 * usage are written here only: Firestore rules block these fields for clients.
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
    stripeCustomerId: null,
    subscription: { status: "none", plan: "none", currentPeriodEnd: null },
    usage: {
      periodStart: timestamp,
      variantsGenerated: 0,
      variantsLimit: LIMITS.defaultMonthlyVariants,
    },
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
