import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";

let env: RulesTestEnvironment;

const rules = readFileSync(new URL("./firestore.rules", import.meta.url), "utf8");
const ALICE = "alice";
const BOB = "bob";

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-rules",
    firestore: { rules, host: "127.0.0.1", port: 8080 },
  });
});

afterAll(async () => {
  await env.cleanup();
});

afterEach(async () => {
  await env.clearFirestore();
});

async function seed(): Promise<void> {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "users", ALICE), {
      email: "alice@example.com",
      displayName: "Alice",
      createdAt: new Date().toISOString(),
      stripeCustomerId: null,
      subscription: { status: "active", plan: "pro", currentPeriodEnd: null },
      usage: { periodStart: new Date().toISOString(), variantsGenerated: 0, variantsLimit: 450 },
    });
    await setDoc(doc(db, "batches", "b1"), {
      ownerUid: ALICE,
      title: "Lotto di Alice",
      status: "ready",
      level: "medium",
      variantCount: 3,
      sourceVideo: { r2Key: "originals/alice/b1/source.mp4", fileName: "a.mp4", duration: 20, width: 1080, height: 1920, size: 1000, mime: "video/mp4" },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      error: null,
    });
    await setDoc(doc(db, "batches", "b1", "variants", "v0"), {
      ownerUid: ALICE,
      batchId: "b1",
      index: 0,
      status: "ready",
      caption: "",
      selected: false,
      r2Key: "variants/alice/b1/v0.mp4",
      thumbKey: null,
      params: {},
      createdAt: new Date().toISOString(),
    });
    await setDoc(doc(db, "scheduledPosts", "p1"), {
      ownerUid: ALICE,
      batchId: "b1",
      variantId: "v0",
      variantIndex: 0,
      caption: "ciao",
      scheduledAt: new Date().toISOString(),
      status: "published",
      igMediaId: "1",
      igCreationId: "1",
      attempts: 1,
      lastError: null,
      confirmedAt: new Date().toISOString(),
      publishedAt: new Date().toISOString(),
    });
    await setDoc(doc(db, "metrics", "p1", "snapshots", "1h"), {
      ts: new Date().toISOString(),
      checkpointHours: 1,
      views: 100,
      reach: 120,
      likes: 5,
      comments: 0,
      saves: 1,
      shares: 0,
      fetchedAt: new Date().toISOString(),
    });
    await setDoc(doc(db, "auditLogs", "log1"), {
      ownerUid: ALICE,
      action: "schedule_confirmed",
      detail: "test",
      createdAt: new Date().toISOString(),
    });
    await setDoc(doc(db, "igAccounts", ALICE), { username: "alice" });
  });
}

describe("users", () => {
  it("lets the owner read the profile, not other users", async () => {
    await seed();
    await assertSucceeds(getDoc(doc(env.authenticatedContext(ALICE).firestore(), "users", ALICE)));
    await assertFails(getDoc(doc(env.authenticatedContext(BOB).firestore(), "users", ALICE)));
  });

  it("allows displayName but never subscription or usage", async () => {
    await seed();
    const db = env.authenticatedContext(ALICE).firestore();
    await assertSucceeds(updateDoc(doc(db, "users", ALICE), { displayName: "Alice B." }));
    await assertFails(updateDoc(doc(db, "users", ALICE), { subscription: { status: "active", plan: "studio" } }));
    await assertFails(updateDoc(doc(db, "users", ALICE), { usage: { variantsGenerated: 0, variantsLimit: 9999 } }));
    await assertFails(setDoc(doc(db, "users", BOB), { email: "bob@example.com" }));
  });
});

describe("batches and variants", () => {
  it("keeps batches private and read-only for the client", async () => {
    await seed();
    await assertSucceeds(getDoc(doc(env.authenticatedContext(ALICE).firestore(), "batches", "b1")));
    await assertFails(getDoc(doc(env.authenticatedContext(BOB).firestore(), "batches", "b1")));
    await assertFails(
      updateDoc(doc(env.authenticatedContext(ALICE).firestore(), "batches", "b1"), { status: "done" }),
    );
    await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), "batches")));
  });

  it("lets the owner edit caption and selection only", async () => {
    await seed();
    const owner = env.authenticatedContext(ALICE).firestore();
    const other = env.authenticatedContext(BOB).firestore();
    await assertSucceeds(updateDoc(doc(owner, "batches/b1/variants/v0"), { caption: "Nuova", selected: true }));
    await assertFails(updateDoc(doc(owner, "batches/b1/variants/v0"), { r2Key: "variants/evil.mp4" }));
    await assertFails(updateDoc(doc(other, "batches/b1/variants/v0"), { caption: "rubata" }));
  });
});

describe("queue and metrics", () => {
  it("blocks client writes to the publication queue", async () => {
    await seed();
    const db = env.authenticatedContext(ALICE).firestore();
    await assertSucceeds(getDoc(doc(db, "scheduledPosts", "p1")));
    await assertFails(
      setDoc(doc(db, "scheduledPosts", "p2"), {
        ownerUid: ALICE,
        batchId: "b1",
        variantId: "v1",
        scheduledAt: new Date().toISOString(),
        status: "scheduled",
      }),
    );
    await assertFails(updateDoc(doc(db, "scheduledPosts", "p1"), { status: "failed" }));
    await assertFails(getDoc(doc(env.authenticatedContext(BOB).firestore(), "scheduledPosts", "p1")));
  });

  it("shows metrics only to the post owner", async () => {
    await seed();
    await assertSucceeds(
      getDoc(doc(env.authenticatedContext(ALICE).firestore(), "metrics", "p1", "snapshots", "1h")),
    );
    await assertFails(
      getDoc(doc(env.authenticatedContext(BOB).firestore(), "metrics", "p1", "snapshots", "1h")),
    );
  });

  it("keeps audit logs read-only", async () => {
    await seed();
    await assertSucceeds(getDoc(doc(env.authenticatedContext(ALICE).firestore(), "auditLogs", "log1")));
    await assertFails(
      setDoc(doc(env.authenticatedContext(ALICE).firestore(), "auditLogs", "fake"), {
        ownerUid: ALICE,
        action: "batch_created",
        detail: "falso",
        createdAt: new Date().toISOString(),
      }),
    );
  });

  it("shows the Instagram profile view to the owner only", async () => {
    await seed();
    await assertSucceeds(getDoc(doc(env.authenticatedContext(ALICE).firestore(), "igAccounts", ALICE)));
    await assertFails(getDoc(doc(env.authenticatedContext(BOB).firestore(), "igAccounts", ALICE)));
  });

  it("never exposes the encrypted Instagram token", async () => {
    await seed();
    await assertFails(getDoc(doc(env.authenticatedContext(ALICE).firestore(), "igTokenSecrets", ALICE)));
    await assertFails(setDoc(doc(env.authenticatedContext(ALICE).firestore(), "igTokenSecrets", ALICE), { accessTokenEnc: "x" }));
  });
});
