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

/** Raccolta dedicata agli account che entrano nella webapp. */
const ACCOUNTS = "appUsers";

interface AccountRecord {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string | null;
  provider: string;
  createdAt: string;
  lastSeenAt: string;
  signIns: number;
}

/**
 * Salva l'utente che ha appena fatto l'accesso in appUsers/{uid}.
 * createdAt resta quello del primo accesso; lastSeenAt e signIns si aggiornano.
 */
export const recordSignIn = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request);
  const token = (request.auth?.token ?? {}) as {
    email?: string;
    name?: string;
    picture?: string;
    firebase?: { sign_in_provider?: string };
  };
  const email = String(token.email ?? "");
  const displayName = String(token.name ?? (email ? email.split("@")[0] : "Utente"));
  const photoUrl = token.picture ? String(token.picture) : null;
  const provider = String(token.firebase?.sign_in_provider ?? "google.com");
  const timestamp = now();
  const ref = db.doc(`${ACCOUNTS}/${uid}`);
  const snap = await ref.get();

  if (!snap.exists) {
    const created: AccountRecord = {
      uid,
      email,
      displayName,
      photoUrl,
      provider,
      createdAt: timestamp,
      lastSeenAt: timestamp,
      signIns: 1,
    };
    await ref.set(created);
    return created;
  }

  const previous = snap.data() as Partial<AccountRecord>;
  const updated: AccountRecord = {
    uid,
    email,
    displayName,
    photoUrl,
    provider: String(previous.provider ?? provider),
    createdAt: String(previous.createdAt ?? timestamp),
    lastSeenAt: timestamp,
    signIns: Number(previous.signIns ?? 0) + 1,
  };
  await ref.set(updated, { merge: true });
  return updated;
});

/** Legge la scheda dell'utente senza contare un nuovo accesso. */
export const getMyAccount = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request);
  const snap = await db.doc(`${ACCOUNTS}/${uid}`).get();
  if (!snap.exists) return null;
  return { uid, ...(snap.data() as Omit<AccountRecord, "uid">) };
});
