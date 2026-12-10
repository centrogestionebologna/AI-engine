import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { z } from "zod";
import { LIMITS, METRIC_CHECKPOINTS_HOURS, type MetricSnapshot } from "@app/shared";
import {
  REGION,
  IG_APP_SECRET,
  IG_TOKEN_ENC_KEY,
  STORAGE_ACCESS_KEY_ID,
  STORAGE_SECRET_ACCESS_KEY,
  appUrl,
  env,
} from "./lib/env.js";
import { assertOwnedBatch, audit, db, now, requireUid } from "./lib/admin.js";
import { presignGet } from "./lib/storage.js";
import {
  InstagramError,
  buildAuthUrl,
  createTrialReelContainer,
  decryptToken,
  encryptToken,
  exchangeCode,
  fetchMediaInsights,
  getContainerState,
  getProfile,
  isTokenExpired,
  publishContainer,
  refreshLongLivedToken,
  signState,
  verifyState,
} from "./lib/instagram.js";

const SECRETS_IG = [IG_APP_SECRET, IG_TOKEN_ENC_KEY, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY];

export const startInstagramAuth = onCall(
  { region: REGION, secrets: [IG_APP_SECRET], timeoutSeconds: 30 },
  async (request) => {
    const uid = requireUid(request);
    const state = signState(uid);
    return { authUrl: buildAuthUrl(state), scopes: ["instagram_business_basic", "instagram_business_content_publish", "instagram_business_manage_insights"] };
  },
);

export const instagramCallback = onRequest(
  { region: REGION, secrets: [IG_APP_SECRET, IG_TOKEN_ENC_KEY], timeoutSeconds: 120 },
  async (request, response) => {
    const code = typeof request.query.code === "string" ? request.query.code : "";
    const state = typeof request.query.state === "string" ? request.query.state : "";
    if (!code || !state) {
      response.redirect(`${appUrl()}/app/impostazioni?ig=error&reason=missing_code`);
      return;
    }
    try {
      const { uid } = verifyState(state);
      const { token, igUserId } = await exchangeCode(code);
      const profile = await getProfile(token, igUserId);
      const expiresAt = new Date(Date.now() + 60 * 86_400_000).toISOString();
      // The view document is readable by the owner. The token lives in a backend-only doc.
      await db.doc(`igAccounts/${uid}`).set({
        igUserId: profile.igUserId,
        username: profile.username,
        avatarUrl: profile.avatarUrl,
        accountType: profile.accountType,
        expiresAt,
        scopes: ["instagram_business_basic", "instagram_business_content_publish", "instagram_business_manage_insights"],
        connectedAt: now(),
        status: "connected",
      });
      await db.doc(`igTokenSecrets/${uid}`).set({
        accessTokenEnc: encryptToken(token),
        expiresAt,
        updatedAt: now(),
      });
      await audit(uid, "instagram_connected", `Account @${profile.username} collegato.`);
      response.redirect(`${appUrl()}/app/impostazioni?ig=connected`);
    } catch (error) {
      console.error("ig_callback_failed", { message: (error as Error).message });
      response.redirect(`${appUrl()}/app/impostazioni?ig=error`);
    }
  },
);

export const disconnectInstagram = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request);
  const ref = db.doc(`igAccounts/${uid}`);
  const snap = await ref.get();
  if (!snap.exists) return { disconnected: false };
  await ref.delete();
  await db.doc(`igTokenSecrets/${uid}`).delete().catch(() => undefined);
  await audit(uid, "instagram_disconnected", "Account Instagram scollegato: token rimosso.");
  return { disconnected: true };
});

/** A token that is about to expire is refreshed. If it already expired, the user must reconnect. */
export const refreshInstagramTokens = onSchedule(
  { region: REGION, schedule: "every day 03:00", timeZone: "Europe/Rome", secrets: [IG_APP_SECRET, IG_TOKEN_ENC_KEY] },
  async () => {
    const soon = new Date(Date.now() + 10 * 86_400_000).toISOString();
    const accounts = await db.collection("igAccounts").where("expiresAt", "<", soon).limit(100).get();
    for (const doc of accounts.docs) {
      const uid = doc.id;
      try {
        if (doc.get("status") !== "connected") continue;
        const secretRef = db.doc(`igTokenSecrets/${uid}`);
        const secret = await secretRef.get();
        if (!secret.exists) throw new Error("Token assente: ricollegare l'account.");
        const token = decryptToken(String(secret.get("accessTokenEnc")));
        const refreshed = await refreshLongLivedToken(token);
        await secretRef.update({
          accessTokenEnc: encryptToken(refreshed.token),
          expiresAt: refreshed.expiresAt,
          updatedAt: now(),
        });
        await doc.ref.update({ expiresAt: refreshed.expiresAt, status: "connected" });
      } catch (error) {
        await doc.ref.update({ status: "expired", lastError: (error as Error).message.slice(0, 300) });
        await audit(uid, "instagram_disconnected", "Refresh del token fallito: serve ricollegare l'account.");
      }
    }
  },
);

/** Read a stored date as milliseconds. Accepts ISO strings, numbers and Firestore timestamps. */
function timeValue(value: unknown): number {
  if (typeof value === "string") return Date.parse(value) || 0;
  if (typeof value === "number") return value;
  const stamp = value as { toDate?: () => Date } | null;
  if (stamp && typeof stamp.toDate === "function") return stamp.toDate().getTime();
  return 0;
}

async function countPublishedSince(uid: string, sinceIso: string): Promise<number> {
  // Equality filters only, then filter in memory: Firestore needs no composite index for this.
  const result = await db
    .collection("scheduledPosts")
    .where("ownerUid", "==", uid)
    .where("status", "==", "published")
    .get();
  const since = Date.parse(sinceIso) || 0;
  return result.docs.filter((doc) => timeValue(doc.get("publishedAt")) >= since).length;
}

async function claimPost(postId: string): Promise<{ batchId: string; uid: string } | null> {
  const ref = db.doc(`scheduledPosts/${postId}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    if (snap.get("status") !== "scheduled") return null;
    if (new Date(String(snap.get("scheduledAt"))).getTime() > Date.now()) return null;
    tx.update(ref, { status: "publishing", attempts: Number(snap.get("attempts") ?? 0) + 1 });
    return { batchId: String(snap.get("batchId")), uid: String(snap.get("ownerUid")) };
  });
}

async function settleBatch(batchId: string): Promise<void> {
  const pending = await db
    .collection("scheduledPosts")
    .where("batchId", "==", batchId)
    .where("status", "in", ["scheduled", "publishing"])
    .limit(1)
    .get();
  await db.doc(`batches/${batchId}`).update({
    status: pending.empty ? "done" : "publishing",
    updatedAt: now(),
  });
}

async function publishPost(postId: string, uid: string): Promise<void> {
  const postRef = db.doc(`scheduledPosts/${postId}`);
  const post = await postRef.get();
  const igRef = db.doc(`igAccounts/${uid}`);
  const ig = await igRef.get();

  const fail = async (message: string, revertToQueue = false): Promise<void> => {
    await postRef.update({
      status: revertToQueue ? "scheduled" : "failed",
      lastError: message.slice(0, 400),
    });
    await audit(uid, "schedule_confirmed", `Invio del post ${postId} non riuscito: ${message}`);
  };

  if (!post.exists) return;
  if (!ig.exists) {
    await fail("Account Instagram scollegato. Ricollegalo dalle impostazioni.", true);
    return;
  }
  const secret = await db.doc(`igTokenSecrets/${uid}`).get();
  if (!secret.exists) {
    await fail("Token Instagram assente: ricollega l'account. Il post resta in coda.", true);
    return;
  }
  const expiresAt = String(ig.get("expiresAt"));
  if (isTokenExpired(expiresAt, 0)) {
    await igRef.update({ status: "expired" });
    await fail("Token Instagram scaduto: ricollega l'account. Il post resta in coda.", true);
    return;
  }

  const lastHour = new Date(Date.now() - 60 * 60_000).toISOString();
  if ((await countPublishedSince(uid, lastHour)) >= 1) {
    // Rate limit reached: leave the post queued, the next tick retries.
    return;
  }
  const lastDay = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  if ((await countPublishedSince(uid, lastDay)) >= 10) {
    await fail("Limite di 10 pubblicazioni in 24 ore raggiunto. Il post resta in coda.", true);
    return;
  }

  const variantId = String(post.get("variantId"));
  const variant = await db.doc(`batches/${post.get("batchId")}/variants/${variantId}`).get();
  const videoKey = variant.get("r2Key") as string | null;
  if (!videoKey) {
    await fail("File della variante non disponibile. Rigenera il lotto.", false);
    await settleBatch(String(post.get("batchId")));
    return;
  }

  try {
    const token = decryptToken(String(secret.get("accessTokenEnc")));
    const videoUrl = await presignGet(videoKey, LIMITS.publishUrlTtlSeconds);
    const caption = String(post.get("caption") ?? "");
    const creationId = await createTrialReelContainer(String(ig.get("igUserId")), token, videoUrl, caption);
    await postRef.update({ igCreationId: creationId });

    let state = await getContainerState(creationId, token);
    for (let attempt = 0; attempt < 6 && state !== "FINISHED"; attempt += 1) {
      if (state === "ERROR" || state === "EXPIRED") throw new InstagramError(`Container ${state}`, 400);
      await new Promise((resolve) => setTimeout(resolve, 10_000));
      state = await getContainerState(creationId, token);
    }
    if (state !== "FINISHED") throw new InstagramError("Container non pronto entro 60 s.", 504);

    const mediaId = await publishContainer(String(ig.get("igUserId")), token, creationId);
    const publishedAt = now();
    await postRef.update({
      status: "published",
      igMediaId: mediaId,
      publishedAt,
      lastError: null,
    });
    await audit(uid, "schedule_confirmed", `Reel di prova pubblicato (post ${postId}).`);
    await settleBatch(String(post.get("batchId")));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Errore sconosciuto";
    const tokenProblem = error instanceof InstagramError && (error.metaCode === 190 || error.status === 401);
    if (tokenProblem) {
      await igRef.update({ status: "expired", lastError: message.slice(0, 300) });
    }
    await fail(message, tokenProblem);
    await settleBatch(String(post.get("batchId")));
  }
}

/**
 * Every minute: find due posts, respect 1/hour and 10/24h per account, publish as trial reel.
 * The container is always created with trial_params.graduation_strategy = MANUAL.
 */
export const publishScheduler = onSchedule(
  {
    region: REGION,
    schedule: "every minute",
    timeZone: "Europe/Rome",
    memory: "512MiB",
    timeoutSeconds: 540,
    secrets: SECRETS_IG,
  },
  async () => {
    // Equality filter only, then filter and sort in memory: Firestore needs no composite index for this.
    const queued = await db.collection("scheduledPosts").where("status", "==", "scheduled").limit(500).get();
    const nowMs = Date.now();
    const due = queued.docs
      .filter((doc) => {
        const at = timeValue(doc.get("scheduledAt"));
        return at > 0 && at <= nowMs;
      })
      .sort((a, b) => timeValue(a.get("scheduledAt")) - timeValue(b.get("scheduledAt")))
      .slice(0, 5);

    for (const doc of due) {
      const claimed = await claimPost(doc.id);
      if (!claimed) continue;
      await publishPost(doc.id, claimed.uid);
    }
  },
);

/** Read insights and store snapshots at 1h, 6h, 24h and 72h after publishing. */
export const pollMetrics = onSchedule(
  { region: REGION, schedule: "every 15 minutes", timeZone: "Europe/Rome", timeoutSeconds: 300, secrets: SECRETS_IG },
  async () => {
    const since = Date.now() - 4 * 86_400_000;
    // Equality filter only, then filter in memory: Firestore needs no composite index for this.
    const published = await db.collection("scheduledPosts").where("status", "==", "published").limit(500).get();
    const posts = published.docs.filter((doc) => timeValue(doc.get("publishedAt")) >= since).slice(0, 60);

    for (const post of posts) {
      const uid = String(post.get("ownerUid"));
      const ig = await db.doc(`igAccounts/${uid}`).get();
      if (!ig.exists || ig.get("status") !== "connected") continue;
      const publishedAt = new Date(String(post.get("publishedAt"))).getTime();
      const ageHours = (Date.now() - publishedAt) / 3_600_000;
      const snapshots = await db.collection(`metrics/${post.id}/snapshots`).get();
      const done = new Set(snapshots.docs.map((doc) => Number(doc.get("checkpointHours"))));
      const dueCheckpoints = METRIC_CHECKPOINTS_HOURS.filter(
        (hours) => ageHours >= hours && !done.has(hours),
      );
      if (dueCheckpoints.length === 0) continue;

      try {
        const secret = await db.doc(`igTokenSecrets/${uid}`).get();
        if (!secret.exists) continue;
        const token = decryptToken(String(secret.get("accessTokenEnc")));
        const insights = await fetchMediaInsights(String(post.get("igMediaId")), token);
        for (const hours of dueCheckpoints) {
          const snapshot: MetricSnapshot = {
            ts: now(),
            checkpointHours: hours,
            ...insights,
            fetchedAt: now(),
          };
          await db.doc(`metrics/${post.id}/snapshots/${hours}h`).set(snapshot);
        }
      } catch (error) {
        console.warn("metrics_fetch_failed", { postId: post.id, message: (error as Error).message });
      }
    }
  },
);

/** Manual sync button in the batch page. The user can pull fresh numbers at any time. */
export const refreshBatchMetrics = onCall(
  { region: REGION, timeoutSeconds: 120, secrets: SECRETS_IG },
  async (request) => {
    const uid = requireUid(request);
    const { batchId } = z.object({ batchId: z.string().min(1) }).parse(request.data);
    await assertOwnedBatch(uid, batchId);
    const ig = await db.doc(`igAccounts/${uid}`).get();
    if (!ig.exists || ig.get("status") !== "connected") {
      throw new HttpsError("failed-precondition", "Collega Instagram per leggere le metriche.");
    }
    const secret = await db.doc(`igTokenSecrets/${uid}`).get();
    if (!secret.exists) throw new HttpsError("failed-precondition", "Token Instagram assente: ricollega l'account.");
    const token = decryptToken(String(secret.get("accessTokenEnc")));
    const posts = await db
      .collection("scheduledPosts")
      .where("batchId", "==", batchId)
      .where("status", "==", "published")
      .get();

    let updated = 0;
    for (const post of posts.docs) {
      try {
        const insights = await fetchMediaInsights(String(post.get("igMediaId")), token);
        await db.doc(`metrics/${post.id}/snapshots/manual`).set({
          ts: now(),
          checkpointHours: 0,
          ...insights,
          fetchedAt: now(),
        });
        updated += 1;
      } catch (error) {
        console.warn("manual_metrics_failed", { postId: post.id, message: (error as Error).message });
      }
    }
    return { updated, baseUrl: env("APP_URL") };
  },
);
