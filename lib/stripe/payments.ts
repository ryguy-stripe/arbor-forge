import "server-only";
import type Stripe from "stripe";
import { setPaymentIntentId, type Appointment } from "@/lib/appointments";
import { findUserById } from "@/lib/auth/users";
import type { Db } from "@/lib/db";

// Every server-side Stripe API call the app makes lives in this file.
// Each function takes the Stripe client as its first argument so tests can
// pass a fake; app code passes getStripe() from lib/stripe/client.ts.

/** POST /v1/customers — one Stripe Customer per app account, created at sign-up. */
export async function createStripeCustomer(
  stripe: Stripe,
  { email, name, userId }: { email: string; name: string; userId: number },
): Promise<string> {
  const customer = await stripe.customers.create({ email, name, metadata: { user_id: String(userId) } });
  return customer.id;
}

/**
 * POST /v1/payment_intents (or GET /v1/payment_intents/:id when the
 * appointment already has one, so reloads and retries reuse it).
 */
export async function getOrCreatePaymentIntent(stripe: Stripe, db: Db, appointment: Appointment): Promise<Stripe.PaymentIntent> {
  if (appointment.stripePaymentIntentId) return stripe.paymentIntents.retrieve(appointment.stripePaymentIntentId);

  const customer = (await findUserById(db, appointment.customerId))?.stripeCustomerId;
  if (!customer) throw new Error(`Customer ${appointment.customerId} has no Stripe Customer`);

  const paymentIntent = await stripe.paymentIntents.create(
    {
      amount: appointment.amountCents,
      currency: "usd",
      customer,
      // Card only, chosen explicitly. Since 2023-08-16 Stripe enables
      // automatic_payment_methods by default; listing payment_method_types
      // keeps this a classic Card Element integration.
      payment_method_types: ["card"],
      description: `Arbor Forge — ${appointment.serviceName} on ${appointment.date}`,
      metadata: {
        appointment_id: String(appointment.id),
        base_price_cents: String(appointment.basePriceCents),
        premium_cents: String(appointment.premiumCents),
      },
    },
    { idempotencyKey: `appointment-${appointment.id}-${appointment.paymentKey ?? appointment.createdAt}` },
  );
  await setPaymentIntentId(db, appointment.id, paymentIntent.id);
  return paymentIntent;
}

/** POST /v1/payment_intents/:id — saves the card to the Customer when the payment succeeds (or stops doing so). */
export async function setSaveCard(stripe: Stripe, paymentIntentId: string, save: boolean): Promise<void> {
  await stripe.paymentIntents.update(paymentIntentId, { setup_future_usage: save ? "off_session" : "" });
}

/** GET /v1/payment_intents/:id */
export async function retrievePaymentIntent(stripe: Stripe, id: string): Promise<Stripe.PaymentIntent> {
  return stripe.paymentIntents.retrieve(id, { expand: ["payment_method"] });
}

/** POST /v1/setup_intents — saves a card without charging it (Saved cards page). */
export async function createCardSetupIntent(stripe: Stripe, customerId: string): Promise<Stripe.SetupIntent> {
  return stripe.setupIntents.create({ customer: customerId, payment_method_types: ["card"], usage: "off_session" });
}

export type SavedCard = { id: string; brand: string; last4: string; expMonth: number; expYear: number };

/** GET /v1/customers/:id/payment_methods?type=card */
export async function listSavedCards(stripe: Stripe, customerId: string): Promise<SavedCard[]> {
  const { data } = await stripe.customers.listPaymentMethods(customerId, { type: "card" });
  return data.flatMap((pm) =>
    pm.card ? [{ id: pm.id, brand: pm.card.brand, last4: pm.card.last4, expMonth: pm.card.exp_month, expYear: pm.card.exp_year }] : [],
  );
}

/** GET /v1/payment_methods/:id then POST /v1/payment_methods/:id/detach — only for the customer's own card. */
export async function detachSavedCard(stripe: Stripe, customerId: string, paymentMethodId: string): Promise<{ ok: boolean }> {
  const pm = await stripe.paymentMethods.retrieve(paymentMethodId);
  const owner = typeof pm.customer === "string" ? pm.customer : pm.customer?.id;
  if (owner !== customerId) return { ok: false };
  await stripe.paymentMethods.detach(paymentMethodId);
  return { ok: true };
}

/** Verifies a webhook signature and parses the event (no API call). */
export function constructWebhookEvent(stripe: Stripe, rawBody: string, signature: string, secret: string): Stripe.Event {
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
}
