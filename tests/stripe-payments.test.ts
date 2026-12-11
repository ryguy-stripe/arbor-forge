import type Stripe from "stripe";
import { expect, test, vi } from "vitest";
import { createBooking, getAppointment, setPaymentIntentId } from "@/lib/appointments";
import {
  createCardSetupIntent,
  createStripeCustomer,
  detachSavedCard,
  getOrCreatePaymentIntent,
  listSavedCards,
  setSaveCard,
} from "@/lib/stripe/payments";
import { syncAppointmentFromPaymentIntent } from "@/lib/stripe/sync";
import { NOW, SATURDAY, seededDb, SERVICE } from "./helpers";

function fakeStripe() {
  const fake = {
    customers: {
      create: vi.fn(async () => ({ id: "cus_new" })),
      listPaymentMethods: vi.fn(async () => ({
        data: [{ id: "pm_1", card: { brand: "visa", last4: "4242", exp_month: 12, exp_year: 2034 } }],
      })),
    },
    paymentIntents: {
      create: vi.fn(async () => ({ id: "pi_new", status: "requires_payment_method", client_secret: "pi_new_secret" })),
      retrieve: vi.fn(async (id: string) => ({ id, status: "requires_payment_method", client_secret: `${id}_secret` })),
      update: vi.fn(async (id: string) => ({ id })),
    },
    setupIntents: { create: vi.fn(async () => ({ id: "seti_1", client_secret: "seti_secret" })) },
    paymentMethods: {
      retrieve: vi.fn(async (id: string) => ({ id, customer: "cus_mine" })),
      detach: vi.fn(async (id: string) => ({ id })),
    },
  };
  return { fake, stripe: fake as unknown as Stripe };
}

async function weekendBooking() {
  const ctx = await seededDb();
  const result = await createBooking(
    ctx.db,
    { customerId: ctx.customerId, serviceId: SERVICE.trimming, date: SATURDAY, slot: "10-12", address: "1 Cedar Lane", notes: "" },
    NOW,
  );
  if (!result.ok) throw new Error(result.reason);
  return { ...ctx, appointment: result.appointment };
}

test("createStripeCustomer tags the customer with the app user id", async () => {
  const { fake, stripe } = fakeStripe();
  expect(await createStripeCustomer(stripe, { email: "test@example.com", name: "Test", userId: 7 })).toBe("cus_new");
  expect(fake.customers.create).toHaveBeenCalledWith({ email: "test@example.com", name: "Test", metadata: { user_id: "7" } });
});

test("the PaymentIntent is card-only, server-priced and idempotent", async () => {
  const { db, appointment } = await weekendBooking();
  const { fake, stripe } = fakeStripe();
  await getOrCreatePaymentIntent(stripe, db, appointment);
  const [params, options] = fake.paymentIntents.create.mock.calls[0] as unknown as [Record<string, unknown>, Record<string, unknown>];
  expect(params).toEqual({
    amount: 43750,
    currency: "usd",
    customer: "cus_test@example.com",
    payment_method_types: ["card"],
    description: `Arbor Forge — Tree Trimming on ${SATURDAY}`,
    metadata: { appointment_id: String(appointment.id), base_price_cents: "35000", premium_cents: "8750" },
  });
  expect(params).not.toHaveProperty("automatic_payment_methods");
  expect(params).not.toHaveProperty("capture_method");
  expect(params).not.toHaveProperty("setup_future_usage");
  expect(options).toEqual({ idempotencyKey: `appointment-${appointment.id}-${appointment.paymentKey}` });
  expect(appointment.paymentKey).toMatch(/^[0-9a-f-]{36}$/);
  expect((await getAppointment(db, appointment.id))!.stripePaymentIntentId).toBe("pi_new");
});

test("an appointment reuses its existing PaymentIntent", async () => {
  const { db, appointment } = await weekendBooking();
  await setPaymentIntentId(db, appointment.id, "pi_existing");
  const { fake, stripe } = fakeStripe();
  const pi = await getOrCreatePaymentIntent(stripe, db, (await getAppointment(db, appointment.id))!);
  expect(pi.id).toBe("pi_existing");
  expect(fake.paymentIntents.create).not.toHaveBeenCalled();
});

test("setSaveCard turns setup_future_usage on and off", async () => {
  const { fake, stripe } = fakeStripe();
  await setSaveCard(stripe, "pi_1", true);
  await setSaveCard(stripe, "pi_1", false);
  expect(fake.paymentIntents.update).toHaveBeenNthCalledWith(1, "pi_1", { setup_future_usage: "off_session" });
  expect(fake.paymentIntents.update).toHaveBeenNthCalledWith(2, "pi_1", { setup_future_usage: "" });
});

test("the SetupIntent saves a card for off-session use", async () => {
  const { fake, stripe } = fakeStripe();
  await createCardSetupIntent(stripe, "cus_mine");
  expect(fake.setupIntents.create).toHaveBeenCalledWith({ customer: "cus_mine", payment_method_types: ["card"], usage: "off_session" });
});

test("listSavedCards returns card summaries", async () => {
  const { fake, stripe } = fakeStripe();
  expect(await listSavedCards(stripe, "cus_mine")).toEqual([{ id: "pm_1", brand: "visa", last4: "4242", expMonth: 12, expYear: 2034 }]);
  expect(fake.customers.listPaymentMethods).toHaveBeenCalledWith("cus_mine", { type: "card" });
});

test("detachSavedCard refuses a card that belongs to another customer", async () => {
  const { fake, stripe } = fakeStripe();
  fake.paymentMethods.retrieve.mockResolvedValueOnce({ id: "pm_x", customer: "cus_other" });
  expect(await detachSavedCard(stripe, "cus_mine", "pm_x")).toEqual({ ok: false });
  expect(fake.paymentMethods.detach).not.toHaveBeenCalled();
});

test("detachSavedCard detaches the customer's own card", async () => {
  const { fake, stripe } = fakeStripe();
  expect(await detachSavedCard(stripe, "cus_mine", "pm_1")).toEqual({ ok: true });
  expect(fake.paymentMethods.detach).toHaveBeenCalledWith("pm_1");
});

test("syncAppointmentFromPaymentIntent confirms a paid appointment", async () => {
  const { db, appointment } = await weekendBooking();
  await setPaymentIntentId(db, appointment.id, "pi_paid");
  const pi = { id: "pi_paid", status: "succeeded", metadata: { appointment_id: String(appointment.id) }, last_payment_error: null };
  expect((await syncAppointmentFromPaymentIntent(db, pi as unknown as Stripe.PaymentIntent, NOW))?.status).toBe("confirmed");
});

test("syncAppointmentFromPaymentIntent ignores PaymentIntents without an appointment", async () => {
  const { db } = await seededDb();
  const pi = { id: "pi_x", status: "succeeded", metadata: {}, last_payment_error: null };
  expect(await syncAppointmentFromPaymentIntent(db, pi as unknown as Stripe.PaymentIntent, NOW)).toBeNull();
  const unknown = { ...pi, metadata: { appointment_id: "999" } };
  expect(await syncAppointmentFromPaymentIntent(db, unknown as unknown as Stripe.PaymentIntent, NOW)).toBeNull();
});
