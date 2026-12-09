import { onCall, HttpsError } from "firebase-functions/v2/https";
import {
  PageProfileInputSchema,
  computeVoiceProfile,
  type PageProfileInput,
} from "@app/shared";
import { REGION } from "./lib/env.js";
import { audit, db, now, requireUid } from "./lib/admin.js";

export const savePageProfile = onCall({ region: REGION, timeoutSeconds: 60 }, async (request) => {
  const uid = requireUid(request);
  const parsed = PageProfileInputSchema.safeParse(request.data?.profile);
  if (!parsed.success) {
    throw new HttpsError("invalid-argument", parsed.error.issues[0]?.message ?? "Profilo della pagina non valido.");
  }
  const profile: PageProfileInput = parsed.data;
  const voiceProfile = computeVoiceProfile(profile.voiceSamples);
  const ref = db.doc(`pageProfiles/${uid}`);
  const existing = await ref.get();
  const complete = profile.pillars.length > 0 && profile.audience.length >= 10;

  await ref.set(
    {
      ownerUid: uid,
      ...profile,
      voiceProfile,
      status: complete ? "ready" : "draft",
      createdAt: existing.exists ? existing.get("createdAt") ?? now() : now(),
      updatedAt: now(),
    },
    { merge: true },
  );
  await audit(uid, "batch_created", "Profilo della pagina aggiornato (Studio).");
  return { profile: { ...profile, voiceProfile, status: complete ? "ready" : "draft" } };
});

/** Small helper for the admin panel: how many pages completed the onboarding. */
export const adminPageProfileStats = onCall({ region: REGION }, async (request) => {
  const admin = (request.auth?.token as { admin?: boolean } | undefined)?.admin === true;
  if (!admin) throw new HttpsError("permission-denied", "Solo admin.");
  const [total, ready] = await Promise.all([
    db.collection("pageProfiles").count().get(),
    db.collection("pageProfiles").where("status", "==", "ready").count().get(),
  ]);
  return { total: total.data().count, ready: ready.data().count };
});
