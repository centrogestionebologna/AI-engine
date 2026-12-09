import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { LIMITS } from "@app/shared";
import {
  REGION,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  STRIPE_SECRET_KEY,
  IG_TOKEN_ENC_KEY,
} from "./lib/env.js";
import { audit, db, getProfile, now, requireUid } from "./lib/admin.js";
import { deleteObjects, presignGet, uploadFile } from "./lib/r2.js";
import { stripe } from "./lib/stripe.js";
import { withTempDir } from "./lib/render.js";
import { writeFile } from "node:fs/promises";

async function collectKeys(uid: string): Promise<string[]> {
  const keys: string[] = [];
  const batches = await db.collection("batches").where("ownerUid", "==", uid).get();
  for (const batch of batches.docs) {
    const sourceKey = batch.get("sourceVideo.r2Key") as string | undefined;
    if (sourceKey) keys.push(sourceKey);
    const variants = await batch.ref.collection("variants").get();
    for (const variant of variants.docs) {
      const r2Key = variant.get("r2Key") as string | null;
      const thumbKey = variant.get("thumbKey") as string | null;
      if (r2Key) keys.push(r2Key);
      if (thumbKey) keys.push(thumbKey);
    }
  }
  return keys;
}

/** GDPR: export everything as JSON, valid for one hour. */
export const exportAccountData = onCall(
  {
    region: REGION,
    memory: "512MiB",
    timeoutSeconds: 300,
    secrets: [R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, IG_TOKEN_ENC_KEY],
  },
  async (request) => {
    const uid = requireUid(request);
    const profile = await getProfile(uid);
    const batches = await db.collection("batches").where("ownerUid", "==", uid).get();
    const posts = await db.collection("scheduledPosts").where("ownerUid", "==", uid).get();
    const logs = await db.collection("auditLogs").where("ownerUid", "==", uid).get();
    const ig = await db.doc(`igAccounts/${uid}`).get();

    const payload = {
      exportedAt: now(),
      user: profile,
      instagram: ig.exists
        ? { username: ig.get("username"), connectedAt: ig.get("connectedAt"), status: ig.get("status") }
        : null,
      batches: batches.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
      posts: posts.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
      auditLogs: logs.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
      note: "I token Instagram non sono inclusi: restano cifrati lato server e non sono esportabili.",
    };

    const key = `exports/${uid}/${Date.now()}.json`;
    await withTempDir(async (dir) => {
      const path = `${dir}/export.json`;
      await writeFile(path, JSON.stringify(payload, null, 2), "utf8");
      await uploadFile(key, path, "application/json");
    });
    await audit(uid, "schedule_confirmed", "Export dei dati richiesto dall'utente.");
    return { url: await presignGet(key, 3600), expiresIn: 3600 };
  },
);

/** GDPR: delete Firestore data, R2 objects and the auth user. Cancel Stripe first. */
export const deleteAccount = onCall(
  {
    region: REGION,
    memory: "512MiB",
    timeoutSeconds: 540,
    secrets: [R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, STRIPE_SECRET_KEY],
  },
  async (request) => {
    const uid = requireUid(request);
    const { confirm } = request.data as { confirm?: string };
    if (confirm !== "ELIMINA") {
      throw new HttpsError("invalid-argument", 'Scrivi "ELIMINA" per confermare la cancellazione.');
    }
    const profile = await getProfile(uid).catch(() => null);

    if (profile?.stripeCustomerId) {
      const subscriptions = await stripe().subscriptions.list({ customer: profile.stripeCustomerId, limit: 5 });
      for (const subscription of subscriptions.data) {
        if (subscription.status !== "canceled") await stripe().subscriptions.cancel(subscription.id);
      }
    }

    const keys = await collectKeys(uid);
    const posts = await db.collection("scheduledPosts").where("ownerUid", "==", uid).get();
    for (const post of posts.docs) {
      const snapshots = await db.collection(`metrics/${post.id}/snapshots`).get();
      for (const snapshot of snapshots.docs) await snapshot.ref.delete();
    }

    const batches = await db.collection("batches").where("ownerUid", "==", uid).get();
    for (const batch of batches.docs) {
      const variants = await batch.ref.collection("variants").get();
      for (const variant of variants.docs) await variant.ref.delete();
      await batch.ref.delete();
    }
    for (const post of posts.docs) await post.ref.delete();

    await db.doc(`igAccounts/${uid}`).delete().catch(() => undefined);
    await db.doc(`igTokenSecrets/${uid}`).delete().catch(() => undefined);
    await deleteObjects(keys);

    await db.doc(`users/${uid}`).set(
      {
        email: "",
        displayName: "account eliminato",
        deletedAt: now(),
        stripeCustomerId: FieldValue.delete(),
      },
      { merge: true },
    );

    await getAuth().deleteUser(uid).catch((error: Error) => {
      console.warn("auth_user_delete_failed", { uid, message: error.message });
    });
    await db.collection("auditLogs").add({
      ownerUid: uid,
      action: "account_deleted",
      detail: `Cancellazione completata: ${keys.length} file rimossi.`,
      createdAt: now(),
    });
    return { deleted: true, files: keys.length };
  },
);

/** Retention: delete originals and unselected variants after the configured days. */
export const cleanupRetention = onSchedule(
  { region: REGION, schedule: "every day 04:00", timeZone: "Europe/Rome", secrets: [R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY] },
  async () => {
    const cutoff = new Date(Date.now() - LIMITS.retentionDays * 86_400_000).toISOString();
    const batches = await db.collection("batches").where("createdAt", "<", cutoff).limit(100).get();
    for (const batch of batches.docs) {
      if (batch.get("cleanedAt")) continue;
      const keys = await collectKeysForBatch(batch.ref.path.split("/")[1]);
      await deleteObjects(keys);
      await batch.ref.update({ cleanedAt: now(), updatedAt: now() });
    }
  },
);

async function collectKeysForBatch(batchId: string): Promise<string[]> {
  const keys: string[] = [];
  const batch = await db.doc(`batches/${batchId}`).get();
  const sourceKey = batch.get("sourceVideo.r2Key") as string | undefined;
  if (sourceKey) keys.push(sourceKey);
  const variants = await db.collection(`batches/${batchId}/variants`).get();
  for (const variant of variants.docs) {
    const r2Key = variant.get("r2Key") as string | null;
    const thumbKey = variant.get("thumbKey") as string | null;
    if (r2Key) keys.push(r2Key);
    if (thumbKey) keys.push(thumbKey);
  }
  return keys;
}

/** Health endpoint used after a deploy. */
export const health = onCall({ region: REGION }, async () => ({
  ok: true,
  service: "functions",
  time: now(),
}));
