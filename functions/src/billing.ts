import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { planById } from "@app/shared";
import {
  REGION,
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
  appUrl,
  stripePriceForPlan,
} from "./lib/env.js";
import { audit, db, getProfile, now, requireUid } from "./lib/admin.js";
import { markSubscriptionDeleted, stripe, syncSubscription } from "./lib/stripe.js";

const checkoutInput = z.object({
  plan: z.enum(["creator", "pro", "studio"]),
  interval: z.enum(["monthly"]).default("monthly"),
});

export const createCheckoutSession = onCall(
  { region: REGION, secrets: [STRIPE_SECRET_KEY], timeoutSeconds: 60 },
  async (request) => {
    const uid = requireUid(request);
    const input = checkoutInput.parse(request.data);
    const profile = await getProfile(uid);

    let customerId = profile.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe().customers.create({
        email: profile.email,
        name: profile.displayName,
        metadata: { uid },
      });
      customerId = customer.id;
      await db.doc(`users/${uid}`).set({ stripeCustomerId: customerId, updatedAt: now() }, { merge: true });
    }

    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: uid,
      allow_promotion_codes: false,
      line_items: [{ price: stripePriceForPlan(input.plan), quantity: 1 }],
      subscription_data: { metadata: { uid, plan: input.plan } },
      success_url: `${appUrl()}/app?checkout=ok`,
      cancel_url: `${appUrl()}/prezzi?checkout=cancel`,
    });

    if (!session.url) throw new HttpsError("internal", "Stripe non ha restituito un link di pagamento.");
    return { url: session.url };
  },
);

export const createPortalSession = onCall(
  { region: REGION, secrets: [STRIPE_SECRET_KEY] },
  async (request) => {
    const uid = requireUid(request);
    const profile = await getProfile(uid);
    if (!profile.stripeCustomerId) throw new HttpsError("failed-precondition", "Nessun abbonamento da gestire.");
    const session = await stripe().billingPortal.sessions.create({
      customer: profile.stripeCustomerId,
      return_url: `${appUrl()}/app/impostazioni`,
    });
    return { url: session.url };
  },
);

export const stripeWebhook = onRequest(
  { region: REGION, secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET], timeoutSeconds: 60 },
  async (request, response) => {
    const signature = request.header("stripe-signature");
    if (!signature) {
      response.status(400).send("missing signature");
      return;
    }
    let event;
    try {
      event = stripe().webhooks.constructEvent(
        request.rawBody,
        signature,
        STRIPE_WEBHOOK_SECRET.value(),
      );
    } catch (error) {
      console.warn("stripe_signature_invalid", { message: (error as Error).message });
      response.status(400).send("invalid signature");
      return;
    }

    // Idempotency: the event id is written once; a replay is ignored.
    const eventRef = db.doc(`stripeEvents/${event.id}`);
    const already = await db.runTransaction(async (tx) => {
      const snap = await tx.get(eventRef);
      if (snap.exists) return true;
      tx.set(eventRef, { type: event.type, receivedAt: now() });
      return false;
    });
    if (already) {
      response.json({ received: true, duplicate: true });
      return;
    }

    try {
      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object;
          if (session.subscription) {
            const subscription = await stripe().subscriptions.retrieve(String(session.subscription));
            await syncSubscription(subscription);
          }
          break;
        }
        case "customer.subscription.created":
        case "customer.subscription.updated": {
          await syncSubscription(event.data.object);
          break;
        }
        case "customer.subscription.deleted": {
          await markSubscriptionDeleted(String(event.data.object.customer));
          break;
        }
        case "invoice.paid": {
          const invoice = event.data.object;
          if (invoice.subscription) {
            const subscription = await stripe().subscriptions.retrieve(String(invoice.subscription));
            await syncSubscription(subscription);
            const uid = subscription.metadata?.uid;
            if (uid) {
              const plan = subscription.metadata?.plan ?? "creator";
              await db.doc(`users/${uid}`).set(
                {
                  usage: {
                    periodStart: now(),
                    variantsGenerated: 0,
                    variantsLimit: planById(plan)?.variantsLimit ?? 150,
                  },
                },
                { merge: true },
              );
              await audit(uid, "subscription_changed", "Rinnovo: quota varianti azzerata.");
            }
          }
          break;
        }
        default:
          break;
      }
      response.json({ received: true });
    } catch (error) {
      console.error("stripe_webhook_handler_failed", { type: event.type, message: (error as Error).message });
      response.status(500).send("handler failed");
    }
  },
);
