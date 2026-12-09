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

export { createCheckoutSession, createPortalSession, stripeWebhook } from "./billing.js";

export { ensureProfile } from "./user.js";

export { exportAccountData, deleteAccount, cleanupRetention, health } from "./account.js";
