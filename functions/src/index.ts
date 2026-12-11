/**
 * Cloud Functions (2nd gen, Node 20).
 *
 * Heavy work: renderBatch (4 GiB, 30 min) is called by Cloud Tasks when a queue is
 * configured, otherwise beginGeneration renders inline and the API says so.
 */
export {
  createBatch,
  beginGeneration,
  renderBatch,
  getPreviewUrls,
  confirmSchedule,
  cancelBatchSchedule,
  suggestSlots,
} from "./batches.js";

export {
  startInstagramAuth,
  instagramCallback,
  disconnectInstagram,
  refreshInstagramTokens,
  publishScheduler,
  pollMetrics,
  refreshBatchMetrics,
} from "./instagramHandlers.js";

export { ensureProfile, recordSignIn, getMyAccount } from "./user.js";

export {
  adminGetOverview,
  adminGetEngineSettings,
  adminSaveEngineSettings,
  adminSeedPlaybook,
  adminUpsertPlaybookRule,
  adminReviewPlaybookRule,
  adminSetRole,
  bootstrapAdmin,
} from "./admin.js";

export { savePageProfile, adminPageProfileStats } from "./studio.js";

export { exportAccountData, deleteAccount, cleanupRetention, health } from "./account.js";

export { integrationStatus, testIntegration, notifyIntegration } from "./integrations.js";

export { aiDraft } from "./ai.js";
export { freebuffTasks } from "./freebuff.js";
export { bufferChannels, bufferSchedule } from "./buffer.js";

export { setupStatus, saveSetupSecrets } from "./setup.js";
