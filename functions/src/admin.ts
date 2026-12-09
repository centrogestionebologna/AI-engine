import { onCall, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { getAuth } from "firebase-admin/auth";
import {
  ENGINE_VERSION,
  EngineSettingsSchema,
  PlaybookRuleSchema,
  PlaybookStatusSchema,
  type PlaybookRule,
} from "@app/shared";
import { REGION, env } from "./lib/env.js";
import { auditAdmin, assertAdmin, getEngineSettings, saveEngineSettings } from "./lib/engine.js";
import { audit, db, now, requireUid } from "./lib/admin.js";
import { PLAYBOOK_SEED } from "./seed/playbook.js";

export const adminGetOverview = onCall({ region: REGION, timeoutSeconds: 60 }, async (request) => {
  assertAdmin(request);
  const [users, batches, posts, published, competitors, pending] = await Promise.all([
    db.collection("users").count().get(),
    db.collection("batches").count().get(),
    db.collection("scheduledPosts").count().get(),
    db.collection("scheduledPosts").where("status", "==", "published").count().get(),
    db.collection("competitors").count().get(),
    db.collection("competitors").where("status", "==", "pending").count().get(),
  ]);
  const audits = await db.collection("auditLogs").orderBy("createdAt", "desc").limit(12).get();
  const settings = await getEngineSettings();

  return {
    engineVersion: ENGINE_VERSION,
    counts: {
      users: users.data().count,
      batches: batches.data().count,
      posts: posts.data().count,
      published: published.data().count,
      competitors: competitors.data().count,
      pendingCompetitors: pending.data().count,
    },
    featureFlags: settings.featureFlags,
    budgets: settings.budgets,
    recentAudit: audits.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
  };
});

export const adminGetEngineSettings = onCall({ region: REGION }, async (request) => {
  assertAdmin(request);
  return { settings: await getEngineSettings() };
});

export const adminSaveEngineSettings = onCall({ region: REGION, timeoutSeconds: 30 }, async (request) => {
  const uid = assertAdmin(request);
  const parsed = EngineSettingsSchema.safeParse(request.data?.settings);
  if (!parsed.success) {
    throw new HttpsError("invalid-argument", parsed.error.issues[0]?.message ?? "Impostazioni non valide.");
  }
  const saved = await saveEngineSettings(parsed.data, uid);
  await auditAdmin(uid, "impostazioni del motore aggiornate.");
  return { settings: saved };
});

/** Idempotent seed: upsert by rule id, never touch status or reviewed dates of existing rules. */
export const adminSeedPlaybook = onCall({ region: REGION, timeoutSeconds: 120 }, async (request) => {
  const uid = assertAdmin(request);
  const force = z.object({ overwrite: z.boolean().optional() }).parse(request.data ?? {});
  const batch = db.batch();
  let created = 0;
  let updated = 0;

  for (const raw of PLAYBOOK_SEED) {
    const rule = PlaybookRuleSchema.parse(raw);
    const ref = db.doc(`playbookRules/${rule.id}`);
    const existing = await ref.get();
    if (existing.exists && !force.overwrite) continue;
    batch.set(ref, { ...rule, seededAt: now() }, { merge: true });
    if (existing.exists) updated += 1;
    else created += 1;
  }
  await batch.commit();
  await auditAdmin(uid, `seed playbook: ${created} nuove regole, ${updated} aggiornate.`);
  return { created, updated, total: PLAYBOOK_SEED.length };
});

export const adminUpsertPlaybookRule = onCall({ region: REGION }, async (request) => {
  const uid = assertAdmin(request);
  const parsed = PlaybookRuleSchema.safeParse(request.data?.rule);
  if (!parsed.success) {
    throw new HttpsError("invalid-argument", parsed.error.issues[0]?.message ?? "Regola non valida.");
  }
  await db.doc(`playbookRules/${parsed.data.id}`).set(parsed.data, { merge: true });
  await auditAdmin(uid, `regola playbook ${parsed.data.id} salvata.`);
  return { rule: parsed.data };
});

export const adminReviewPlaybookRule = onCall({ region: REGION }, async (request) => {
  const uid = assertAdmin(request);
  const input = z
    .object({
      id: z.string().min(1),
      status: PlaybookStatusSchema,
      reviewInDays: z.number().int().min(7).max(365).optional(),
      statement: z.string().min(10).max(700).optional(),
    })
    .parse(request.data);

  const ref = db.doc(`playbookRules/${input.id}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Regola non trovata.");

  const reviewInDays = input.reviewInDays ?? 90;
  const nextReview = new Date(Date.now() + reviewInDays * 86_400_000).toISOString();
  const patch: Partial<PlaybookRule> = {
    status: input.status,
    lastReviewed: now(),
    reviewDue: nextReview,
  };
  if (input.statement) patch.statement = input.statement;
  await ref.set(patch, { merge: true });
  await auditAdmin(uid, `regola playbook ${input.id}: stato ${input.status}.`);
  return { ok: true, reviewDue: nextReview };
});

const roleInput = z.object({ email: z.string().email(), admin: z.boolean() });

export const adminSetRole = onCall({ region: REGION }, async (request) => {
  const uid = assertAdmin(request);
  const input = roleInput.parse(request.data);
  const user = await getAuth().getUserByEmail(input.email).catch(() => null);
  if (!user) throw new HttpsError("not-found", "Nessun utente con questa email.");
  await getAuth().setCustomUserClaims(user.uid, { admin: input.admin });
  await auditAdmin(uid, `ruolo admin ${input.admin ? "assegnato a" : "rimosso da"} ${input.email}.`);
  return { uid: user.uid, admin: input.admin };
});

/**
 * First admin only. Works when BOOTSTRAP_ADMIN_EMAIL matches the caller email
 * and no admin exists yet in users with the claim. After that, use adminSetRole.
 */
export const bootstrapAdmin = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request);
  const email = String((request.auth?.token as { email?: string } | undefined)?.email ?? "");
  const allowed = env("BOOTSTRAP_ADMIN_EMAIL").toLowerCase();
  if (!allowed || email.toLowerCase() !== allowed) {
    throw new HttpsError("permission-denied", "Bootstrap admin non consentito per questo account.");
  }
  await getAuth().setCustomUserClaims(uid, { admin: true });
  await audit(uid, "admin_bootstrap", "Bootstrap del primo admin.");
  return { admin: true, refreshTokenRequired: true };
});
