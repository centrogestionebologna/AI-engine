import express, { type Request, type Response } from "express";
import cors from "cors";
import { HttpsError } from "firebase-functions/v2/https";
import { getAuth } from "firebase-admin/auth";
import {
  beginGeneration,
  cancelBatchSchedule,
  confirmSchedule,
  createBatch,
  getPreviewUrls,
  renderBatch,
  suggestSlots,
} from "./batches.js";
import {
  disconnectInstagram,
  instagramCallback,
  pollMetrics,
  publishScheduler,
  refreshBatchMetrics,
  refreshInstagramTokens,
  startInstagramAuth,
} from "./instagramHandlers.js";
import { cleanupRetention, deleteAccount, exportAccountData, health } from "./account.js";
import { ensureProfile, getMyAccount, recordSignIn } from "./user.js";
import {
  adminGetEngineSettings,
  adminGetOverview,
  adminReviewPlaybookRule,
  adminSaveEngineSettings,
  adminSeedPlaybook,
  adminSetRole,
  adminUpsertPlaybookRule,
  bootstrapAdmin,
} from "./admin.js";
import { adminPageProfileStats, savePageProfile } from "./studio.js";
import { integrationStatus, notifyIntegration, testIntegration } from "./integrations.js";
import { aiDraft } from "./ai.js";
import { freebuffTasks } from "./freebuff.js";
import { bufferChannels, bufferSchedule } from "./buffer.js";
import { hydrateSecrets, saveSetupSecrets, setupStatus } from "./setup.js";
import { now } from "./lib/admin.js";
import { env } from "./lib/env.js";

type Runnable = { run: (request: unknown) => unknown };

const callables: Record<string, Runnable> = {
  createBatch,
  beginGeneration,
  getPreviewUrls,
  confirmSchedule,
  cancelBatchSchedule,
  suggestSlots,
  startInstagramAuth,
  disconnectInstagram,
  refreshBatchMetrics,
  exportAccountData,
  deleteAccount,
  ensureProfile,
  recordSignIn,
  getMyAccount,
  health,
  savePageProfile,
  adminPageProfileStats,
  adminGetOverview,
  adminGetEngineSettings,
  adminSaveEngineSettings,
  adminSeedPlaybook,
  adminUpsertPlaybookRule,
  adminReviewPlaybookRule,
  adminSetRole,
  bootstrapAdmin,
  integrationStatus,
  testIntegration,
  notifyIntegration,
  aiDraft,
  freebuffTasks,
  setupStatus,
  saveSetupSecrets,
  bufferChannels,
  bufferSchedule,
} as unknown as Record<string, Runnable>;

const HTTP_STATUS: Record<string, number> = {
  unauthenticated: 401,
  "permission-denied": 403,
  "invalid-argument": 400,
  "not-found": 404,
  "failed-precondition": 412,
  "resource-exhausted": 429,
  "deadline-exceeded": 504,
  "already-exists": 409,
  "out-of-range": 400,
  unimplemented: 501,
  internal: 500,
  unavailable: 503,
};

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req: Request, res: Response) => {
  res.json({ ok: true, service: "ai-engine", health: "/health" });
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ ok: true, service: "server", time: now() });
});

app.post("/api/call/:name", async (req: Request, res: Response) => {
  const name = String(req.params.name ?? "");
  const fn = callables[name];
  if (!fn) {
    res.status(404).json({ error: { code: "not-found", message: "Funzione non trovata." } });
    return;
  }

  let auth: { uid: string; token: Record<string, unknown>; rawToken: string } | undefined;
  const header = req.header("authorization") ?? "";
  if (header.startsWith("Bearer ")) {
    const rawToken = header.slice(7).trim();
    try {
      const decoded = await getAuth().verifyIdToken(rawToken);
      auth = { uid: decoded.uid, token: decoded as unknown as Record<string, unknown>, rawToken };
    } catch {
      res.status(401).json({ error: { code: "unauthenticated", message: "Sessione non valida. Accedi di nuovo." } });
      return;
    }
  }

  const data = (req.body as { data?: unknown } | undefined)?.data ?? {};
  try {
    const result = await fn.run({ data, auth, rawRequest: req });
    res.json({ result: result ?? null });
  } catch (error) {
    if (error instanceof HttpsError) {
      res.status(HTTP_STATUS[error.code] ?? 500).json({ error: { code: error.code, message: error.message } });
      return;
    }
    console.error("callable_failed", { name, message: (error as Error).message });
    res.status(500).json({ error: { code: "internal", message: "Errore interno. Riprova." } });
  }
});

function requestHandler(fn: (req: never, res: never) => unknown) {
  return (req: Request, res: Response) => {
    void Promise.resolve(fn(req as never, res as never)).catch((error: unknown) => {
      console.error("request_failed", { message: (error as Error).message });
      if (!res.headersSent) res.status(500).send("Errore interno");
    });
  };
}

// Instagram OAuth callback and the signed render endpoint use the onRequest handlers.
app.get("/instagram/callback", requestHandler(instagramCallback));
app.post("/internal/render", requestHandler(renderBatch));

let publishRunning = false;
let metricsRunning = false;
let dailyKey = "";

async function guardedPublish(): Promise<void> {
  if (publishRunning) return;
  publishRunning = true;
  try {
    await (publishScheduler as unknown as Runnable).run({});
  } catch (error) {
    console.error("publish_tick_failed", { message: (error as Error).message });
  } finally {
    publishRunning = false;
  }
}

async function guardedMetrics(): Promise<void> {
  if (metricsRunning) return;
  metricsRunning = true;
  try {
    await (pollMetrics as unknown as Runnable).run({});
  } catch (error) {
    console.error("metrics_tick_failed", { message: (error as Error).message });
  } finally {
    metricsRunning = false;
  }
}

async function dailyJobs(): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const hour = new Date().getUTCHours();
  if (hour === 2 && dailyKey !== `tokens-${day}`) {
    dailyKey = `tokens-${day}`;
    try {
      await (refreshInstagramTokens as unknown as Runnable).run({});
    } catch (error) {
      console.error("token_refresh_failed", { message: (error as Error).message });
    }
  }
  if (hour === 3 && dailyKey !== `retention-${day}`) {
    dailyKey = `retention-${day}`;
    try {
      await (cleanupRetention as unknown as Runnable).run({});
    } catch (error) {
      console.error("retention_failed", { message: (error as Error).message });
    }
  }
}

// Keep the scheduler alive while the server runs. A free external cron can call
// /internal/tick every minute when the host sleeps after inactivity.
setInterval(() => {
  void guardedPublish();
}, 60_000);
setInterval(() => {
  void guardedMetrics();
}, 15 * 60_000);
setInterval(() => {
  void dailyJobs();
}, 60 * 60_000);
void guardedPublish();

// Keeps the free host awake and runs the queue. Protect it with TICK_SECRET.
app.post("/internal/tick", async (req: Request, res: Response) => {
  const secret = env("TICK_SECRET");
  if (!secret || req.header("x-tick-secret") !== secret) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }
  await guardedPublish();
  res.json({ ok: true, time: now() });
});

const port = Number(env("PORT", "8080"));

// Values saved from the Configurazione page land in process.env before the
// server accepts traffic, so the AI, storage and Instagram adapters see them.
void hydrateSecrets()
  .catch((error: unknown) => {
    console.error("secrets_hydrate_failed", { message: (error as Error).message });
  })
  .finally(() => {
    app.listen(port, "0.0.0.0", () => {
      console.log(`server_ready port=${port} free_mode=${env("SERVER_RUNTIME", "0")}`);
    });
  });
