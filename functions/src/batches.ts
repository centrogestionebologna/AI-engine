import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import {
  ALLOWED_IMAGE_MIME,
  LIMITS,
  MAX_IMAGE_BYTES,
  MAX_SOURCE_TEXT_CHARS,
  MAX_SOURCE_URL_CHARS,
  buildSlots,
  confirmScheduleSchema,
  generateVariantParams,
  imageClipDurationSeconds,
  validateSlots,
} from "@app/shared";
import type { Level } from "@app/shared";
import {
  REGION,
  IG_TOKEN_ENC_KEY,
  STORAGE_ACCESS_KEY_ID,
  STORAGE_SECRET_ACCESS_KEY,
  TASKS_SECRET,
} from "./lib/env.js";
import {
  assertOwnedBatch,
  audit,
  db,
  enforceRateLimit,
  getProfile,
  now,
  requireUid,
} from "./lib/admin.js";
import { downloadToFile, objectExists, presignGet, presignPut, uploadFile } from "./lib/storage.js";
import { isTokenExpired } from "./lib/instagram.js";
import { enqueueRender } from "./lib/tasks.js";
import { probeImage, probeVideo, renderImageVariant, renderThumbnail, renderVariant, targetFrame, withTempDir } from "./lib/render.js";

const createBatchInput = z.object({
  title: z.string().trim().min(2).max(LIMITS.titleMaxChars),
  level: z.enum(["light", "medium", "strong"]),
  variantCount: z.number().int().min(3).max(LIMITS.maxVariantsPerBatch),
  ai: z
    .object({
      brief: z.string().max(4_000).optional(),
      captions: z.array(z.string().max(LIMITS.captionMaxChars)).max(LIMITS.maxVariantsPerBatch).optional(),
      providers: z.array(z.string().max(40)).max(3).optional(),
    })
    .optional(),
  sourceKind: z.enum(["video", "image", "text", "link"]).optional(),
  sourceText: z.string().trim().max(MAX_SOURCE_TEXT_CHARS).optional(),
  sourceUrl: z.string().trim().max(MAX_SOURCE_URL_CHARS).optional(),
  sourceVideo: z.object({
    fileName: z.string().min(1).max(200),
    duration: z.number().min(0).max(LIMITS.maxDurationSeconds),
    width: z.number().int().min(240).max(8192),
    height: z.number().int().min(240).max(8192),
    size: z.number().int().min(LIMITS.minVideoBytes).max(Math.max(LIMITS.maxVideoBytes, MAX_IMAGE_BYTES)),
    mime: z.enum(["video/mp4", "video/quicktime", ...ALLOWED_IMAGE_MIME]),
  }).optional(),
});

export const createBatch = onCall(
  { region: REGION, memory: "256MiB", secrets: [STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY], timeoutSeconds: 60 },
  async (request) => {
    const uid = requireUid(request);
    await enforceRateLimit(uid, "createBatch", 20, 3600);
    const input = createBatchInput.parse(request.data);

    const kind = input.sourceKind ?? (input.sourceText?.trim() ? "text" : input.sourceUrl?.trim() ? "link" : "video");
    const batchRef = db.collection("batches").doc();
    const ext =
      input.sourceVideo?.mime === "video/quicktime" ? "mov"
      : input.sourceVideo?.mime === "image/png" ? "png"
      : input.sourceVideo?.mime === "image/webp" ? "webp"
      : input.sourceVideo?.mime === "image/jpeg" ? "jpg"
      : "mp4";
    const r2Key = `originals/${uid}/${batchRef.id}/source.${ext}`;
    const needsUpload = kind === "video" || kind === "image";
    const uploadUrl = needsUpload && input.sourceVideo
      ? await presignPut(r2Key, input.sourceVideo.mime, LIMITS.uploadUrlTtlSeconds)
      : "";
    const timestamp = now();

    await batchRef.set({
      ownerUid: uid,
      title: input.title,
      status: needsUpload ? "uploading" : "queued",
      level: input.level,
      variantCount: input.variantCount,
      sourceKind: kind,
      sourceText: input.sourceText?.trim() ? input.sourceText.trim().slice(0, MAX_SOURCE_TEXT_CHARS) : null,
      sourceUrl: input.sourceUrl?.trim() ? input.sourceUrl.trim().slice(0, MAX_SOURCE_URL_CHARS) : null,
      sourceVideo: input.sourceVideo
        ? { ...input.sourceVideo, r2Key }
        : {
            fileName: kind === "link" ? "link" : "testo",
            duration: imageClipDurationSeconds(input.level),
            width: 720,
            height: 1280,
            size: 1024,
            mime: "image/png",
            r2Key,
          },
      createdAt: timestamp,
      updatedAt: timestamp,
      error: null,
      confirmedAt: null,
      // New batches use genome engine v2. Batches without this field stay on v1.
      engineVersion: 2,
      plan: null,
      aiBrief: input.ai?.brief ?? null,
      aiCaptions: input.ai?.captions ?? null,
      aiProviders: input.ai?.providers ?? [],
    });
    await audit(uid, "batch_created", `Lotto ${batchRef.id} (${kind}, ${input.variantCount} varianti, livello ${input.level}).`);

    return {
      batchId: batchRef.id,
      r2Key,
      uploadUrl,
      expiresIn: LIMITS.uploadUrlTtlSeconds,
    };
  },
);

export const beginGeneration = onCall(
  {
    region: REGION,
    memory: "256MiB",
    timeoutSeconds: 120,
    secrets: [STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY, TASKS_SECRET],
  },
  async (request) => {
    const uid = requireUid(request);
    const { batchId } = z.object({ batchId: z.string().min(1) }).parse(request.data);
    const batch = await assertOwnedBatch(uid, batchId);

    if (String(batch.get("sourceKind") ?? "video") !== "text" && String(batch.get("sourceKind") ?? "video") !== "link"
        && !(await objectExists(batch.get("sourceVideo.r2Key")))) {
      throw new HttpsError("failed-precondition", "Il file non è ancora arrivato. Ricarica il file.");
    }

    // Claim the batch in a transaction: two tabs cannot start it twice.
    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(batch.ref);
      if (["queued", "generating", "ready"].includes(String(fresh.get("status")))) {
        throw new HttpsError("failed-precondition", "La generazione è già partita.");
      }
      tx.update(batch.ref, { status: "queued", updatedAt: now(), error: null });
    });

    await audit(uid, "generation_started", `Generazione del lotto ${batchId}.`);
    const queued = await enqueueRender(batchId, uid);
    if (!queued) {
      // On the free server the response returns at once and rendering continues in the
      // background. Cloud Functions keep the await so the instance stays alive.
      if (process.env.SERVER_RUNTIME === "1") {
        void generateBatch(batchId, uid).catch((error: unknown) => {
          console.error("render_failed", { batchId, message: (error as Error).message });
        });
      } else {
        await generateBatch(batchId, uid);
      }
    }
    return { queued };
  },
);

export const renderBatch = onRequest(
  {
    region: REGION,
    memory: "4GiB",
    cpu: 2,
    timeoutSeconds: 1800,
    secrets: [STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY, TASKS_SECRET, IG_TOKEN_ENC_KEY],
  },
  async (request, response) => {
    const secret = request.header("x-tasks-secret");
    if (!secret || secret !== TASKS_SECRET.value()) {
      response.status(401).json({ error: "unauthorized" });
      return;
    }
    const body = z
      .object({ batchId: z.string().min(1), uid: z.string().min(1) })
      .safeParse(request.body);
    if (!body.success) {
      response.status(400).json({ error: "invalid_body" });
      return;
    }
    try {
      await generateBatch(body.data.batchId, body.data.uid);
      response.status(200).json({ ok: true });
    } catch (error) {
      console.error("render_failed", { batchId: body.data.batchId, message: (error as Error).message });
      response.status(500).json({ error: "render_failed" });
    }
  },
);

async function generateBatch(batchId: string, uid: string): Promise<void> {
  const batchRef = db.doc(`batches/${batchId}`);
  const batchSnap = await batchRef.get();
  if (!batchSnap.exists) throw new Error(`Batch ${batchId} does not exist`);
  if (batchSnap.get("ownerUid") !== uid) throw new Error("Owner mismatch");
  if (batchSnap.get("status") === "ready") return;

  await batchRef.update({ status: "generating", updatedAt: now() });

  const source = batchSnap.get("sourceVideo") as { r2Key: string; mime: string };
  const sourceKind = String(batchSnap.get("sourceKind") ?? "video") as "video" | "image" | "text" | "link";
  const sourceText = String(batchSnap.get("sourceText") ?? "").trim();
  const sourceUrl = String(batchSnap.get("sourceUrl") ?? "").trim();
  const level = batchSnap.get("level") as Level;
  const count = Number(batchSnap.get("variantCount"));
  const seed = String(batchSnap.get("seed") ?? batchId);
  const aiCaptions = (batchSnap.get("aiCaptions") as string[] | null) ?? [];

  try {
    await withTempDir(async (dir) => {
      const isImageSource = sourceKind === "image";
      const isCardSource = sourceKind === "text" || sourceKind === "link";
      const inputPath = `${dir}/source`;
      let probe = { duration: imageClipDurationSeconds(level), width: 720, height: 1280, hasAudio: false };
      let frame = targetFrame(720, 1280);
      if (!isCardSource) {
        await downloadToFile(source.r2Key, inputPath);
        if (isImageSource) {
          const img = await probeImage(inputPath);
          if (!img.width || !img.height) throw new Error("Immagine illeggibile o formato non supportato.");
          frame = targetFrame(img.width, img.height);
        } else {
          const videoProbe = await probeVideo(inputPath);
          if (videoProbe.duration > LIMITS.maxDurationSeconds + 0.5) {
            throw new Error(`Video troppo lungo: ${videoProbe.duration.toFixed(1)} s (max ${LIMITS.maxDurationSeconds}).`);
          }
          if (!videoProbe.width || !videoProbe.height) throw new Error("Video illeggibile o codec non supportato.");
          probe = videoProbe;
          frame = targetFrame(videoProbe.width, videoProbe.height);
        }
      }
      const variantsRef = batchRef.collection("variants");
      const jobs = Array.from({ length: count }, (_, index) => index);
      const concurrency = Math.max(1, Number(process.env.RENDER_CONCURRENCY ?? 2));
      let cursor = 0;

      const worker = async (): Promise<void> => {
        while (cursor < jobs.length) {
          const index = jobs[cursor];
          cursor += 1;
          const variantRef = variantsRef.doc(`v${index}`);
          const existing = await variantRef.get();
          if (existing.exists && existing.get("status") === "ready") continue;

          const params = generateVariantParams(seed, level, index);
          const variantKey = `variants/${uid}/${batchId}/v${index}.mp4`;
          const thumbKey = `variants/${uid}/${batchId}/v${index}.jpg`;

          await variantRef.set(
            {
              ownerUid: uid,
              batchId,
              index,
              params,
              r2Key: null,
              thumbKey: null,
              status: "rendering",
              caption: aiCaptions[index] ?? "",
              selected: false,
              durationSeconds: null,
              sizeBytes: null,
              error: null,
              createdAt: now(),
            },
            { merge: true },
          );

          try {
            const outputPath = `${dir}/v${index}.mp4`;
            const size = isCardSource
              ? await renderImageVariant({
                  inputPath: null,
                  outputPath,
                  params,
                  target: frame,
                  durationSeconds: probe.duration,
                  text: (aiCaptions[index] ?? sourceText ?? sourceUrl ?? "").slice(0, 220),
                })
              : isImageSource
                ? await renderImageVariant({
                    inputPath,
                    outputPath,
                    params,
                    target: frame,
                    durationSeconds: probe.duration,
                    text: aiCaptions[index] ?? "",
                  })
                : await renderVariant({
                    inputPath,
                    outputPath,
                    params,
                    target: frame,
                    hasAudio: probe.hasAudio,
                    durationSeconds: probe.duration,
                  });
            await renderThumbnail(outputPath, `${dir}/v${index}.jpg`, Math.min(1.5, probe.duration / 3));
            await uploadFile(variantKey, outputPath, "video/mp4");
            await uploadFile(thumbKey, `${dir}/v${index}.jpg`, "image/jpeg");
            await variantRef.update({
              r2Key: variantKey,
              thumbKey,
              status: "ready",
              sizeBytes: size,
              durationSeconds: probe.duration,
              error: null,
            });
          } catch (error) {
            await variantRef.update({
              status: "failed",
              error: (error as Error).message.slice(0, 400),
            });
          }
        }
      };

      await Promise.all(Array.from({ length: concurrency }, worker));

      const rendered = await variantsRef.where("status", "==", "ready").count().get();
      if (rendered.data().count === 0) {
        await batchRef.update({ status: "failed", error: "Nessuna variante generata. Controlla il video.", updatedAt: now() });
        return;
      }
      await batchRef.update({ status: "ready", updatedAt: now(), error: null });
    });
  } catch (error) {
    const message = (error as Error).message.slice(0, 400);
    await batchRef.update({ status: "failed", error: message, updatedAt: now() });
    throw error;
  }
}

export const getPreviewUrls = onCall(
  { region: REGION, secrets: [STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY] },
  async (request) => {
    const uid = requireUid(request);
    const { batchId } = z.object({ batchId: z.string().min(1) }).parse(request.data);
    await assertOwnedBatch(uid, batchId);
    const variants = await db.collection(`batches/${batchId}/variants`).get();
    const entries = await Promise.all(
      variants.docs.map(async (doc) => {
        const videoKey = doc.get("r2Key") as string | null;
        const thumbKey = doc.get("thumbKey") as string | null;
        return [
          doc.id,
          {
            videoUrl: videoKey ? await presignGet(videoKey, LIMITS.signedPreviewTtlSeconds) : null,
            thumbUrl: thumbKey ? await presignGet(thumbKey, LIMITS.signedPreviewTtlSeconds) : null,
          },
        ] as const;
      }),
    );
    return { urls: Object.fromEntries(entries), expiresIn: LIMITS.signedPreviewTtlSeconds };
  },
);

export const confirmSchedule = onCall(
  { region: REGION, memory: "512MiB", secrets: [IG_TOKEN_ENC_KEY], timeoutSeconds: 60 },
  async (request) => {
    const uid = requireUid(request);
    await enforceRateLimit(uid, "confirmSchedule", 30, 3600);
    const input = confirmScheduleSchema.parse(request.data);

    const batchSnap = await assertOwnedBatch(uid, input.batchId);
    if (["failed", "uploading", "queued", "generating"].includes(String(batchSnap.get("status")))) {
      throw new HttpsError("failed-precondition", "Il lotto non è pronto per la programmazione.");
    }

    const igSnap = await db.doc(`igAccounts/${uid}`).get();
    if (!igSnap.exists) throw new HttpsError("failed-precondition", "Collega un account Instagram Business o Creator.");
    if (isTokenExpired(String(igSnap.get("expiresAt")), 0)) {
      throw new HttpsError("failed-precondition", "Il token Instagram è scaduto: ricollega l'account.");
    }

    const slots = validateSlots(input.posts.map((post) => post.scheduledAt));
    if (!slots.ok) throw new HttpsError("invalid-argument", slots.errors.join(" "));

    const variantIds = new Set<string>();
    for (const post of input.posts) variantIds.add(post.variantId);
    if (variantIds.size !== input.posts.length) {
      throw new HttpsError("invalid-argument", "Una variante compare due volte.");
    }

    const variantsSnap = await db.collection(`batches/${input.batchId}/variants`).get();
    const readyById = new Map(
      variantsSnap.docs.map((doc) => [doc.id, { status: doc.get("status"), index: Number(doc.get("index")) }]),
    );
    for (const post of input.posts) {
      const variant = readyById.get(post.variantId);
      if (!variant) throw new HttpsError("invalid-argument", "Variante inesistente nel lotto.");
      if (variant.status !== "ready") throw new HttpsError("failed-precondition", "Una variante non è ancora pronta.");
    }

    const existing = await db
      .collection("scheduledPosts")
      .where("batchId", "==", input.batchId)
      .where("status", "in", ["scheduled", "publishing", "published"])
      .get();
    if (!existing.empty) {
      throw new HttpsError("failed-precondition", "Questo lotto ha già post programmati o pubblicati.");
    }

    const confirmedAt = now();
    await db.runTransaction(async (tx) => {
      for (const post of input.posts) {
        const ref = db.collection("scheduledPosts").doc();
        const variant = readyById.get(post.variantId);
        tx.set(ref, {
          ownerUid: uid,
          batchId: input.batchId,
          variantId: post.variantId,
          variantIndex: variant?.index ?? 0,
          caption: post.caption,
          scheduledAt: post.scheduledAt,
          status: "scheduled",
          igCreationId: null,
          igMediaId: null,
          attempts: 0,
          lastError: null,
          confirmedAt,
          publishedAt: null,
          createdAt: confirmedAt,
        });
      }
      tx.update(batchSnap.ref, { status: "scheduled", confirmedAt, updatedAt: confirmedAt });
    });

    await audit(uid, "schedule_confirmed", `Lotto ${input.batchId}: ${input.posts.length} post confermati.`);
    return { confirmedAt, posts: input.posts.length };
  },
);

export const cancelBatchSchedule = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request);
  const { batchId } = z.object({ batchId: z.string().min(1) }).parse(request.data);
  await assertOwnedBatch(uid, batchId);

  const posts = await db
    .collection("scheduledPosts")
    .where("batchId", "==", batchId)
    .where("status", "==", "scheduled")
    .get();

  const batch = db.doc(`batches/${batchId}`);
  let cancelled = 0;
  for (const post of posts.docs) {
    const claimed = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(post.ref);
      if (fresh.get("status") !== "scheduled") return false;
      tx.update(post.ref, { status: "cancelled", lastError: "Annullato dall'utente." });
      return true;
    });
    if (claimed) cancelled += 1;
  }
  if (cancelled > 0) {
    await batch.update({ status: "ready", updatedAt: now() });
    await audit(uid, "schedule_confirmed", `Programmazione annullata per il lotto ${batchId}.`);
  }
  return { cancelled };
});

export const suggestSlots = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request);
  const { count, start } = z
    .object({ count: z.number().int().min(1).max(10), start: z.string().datetime().optional() })
    .parse(request.data);
  await getProfile(uid);
  return {
    slots: buildSlots({
      start: start ? new Date(start) : new Date(Date.now() + 60 * 60_000),
      count,
    }).map((date) => date.toISOString()),
  };
});

