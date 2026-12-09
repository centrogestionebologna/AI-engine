import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { HttpsError, type CallableRequest } from "firebase-functions/v2/https";

if (getApps().length === 0) {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (raw) {
    initializeApp({ credential: cert(JSON.parse(raw) as Record<string, string>) });
  } else {
    initializeApp();
  }
}

export const db = getFirestore();
export const now = () => new Date().toISOString();

export function requireUid(request: CallableRequest): string {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Accedi per continuare.");
  return uid;
}

export interface OwnedProfile {
  uid: string;
  email: string;
  displayName: string;
  createdAt?: string;
}

export async function getProfile(uid: string): Promise<OwnedProfile> {
  const snap = await db.doc(`users/${uid}`).get();
  if (!snap.exists) throw new HttpsError("failed-precondition", "Profilo non trovato.");
  return { uid, ...(snap.data() as Omit<OwnedProfile, "uid">) };
}

export async function audit(
  ownerUid: string,
  action: string,
  detail: string,
): Promise<void> {
  await db.collection("auditLogs").add({
    ownerUid,
    action,
    detail: detail.slice(0, 500),
    createdAt: now(),
  });
}

export async function assertOwnedBatch(uid: string, batchId: string) {
  const snap = await db.doc(`batches/${batchId}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Lotto non trovato.");
  if (snap.get("ownerUid") !== uid) throw new HttpsError("permission-denied", "Questo lotto non è tuo.");
  return snap;
}

/** Simple fixed-window counter per user and action. */
export async function enforceRateLimit(
  uid: string,
  action: string,
  limit: number,
  windowSeconds: number,
): Promise<void> {
  const bucket = Math.floor(Date.now() / (windowSeconds * 1000));
  const ref = db.doc(`_rateLimits/${uid}_${action}_${bucket}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = snap.exists ? Number(snap.get("count") ?? 0) : 0;
    if (count >= limit) {
      throw new HttpsError("resource-exhausted", "Troppe richieste. Riprova tra poco.");
    }
    tx.set(
      ref,
      {
        uid,
        action,
        count: count + 1,
        expiresAt: Timestamp.fromMillis((bucket + 1) * windowSeconds * 1000),
      },
      { merge: true },
    );
  });
}
