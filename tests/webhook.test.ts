import type Stripe from "stripe";
import { expect, test } from "vitest";
import { createBooking, getAppointment, setPaymentIntentId } from "@/lib/appointments";
import { handleStripeEvent } from "@/lib/stripe/sync";
import { MONDAY, NOW, seededDb, SERVICE } from "./helpers";

async function booked() {
  const ctx = await seededDb();
  const r = await createBooking(ctx.db, { customerId: ctx.customerId, serviceId: SERVICE.trimming, date: MONDAY, slot: "10-12", address: "x", notes: "" }, NOW);
  if (!r.ok) throw new Error(r.reason);
  await setPaymentIntentId(ctx.db, r.appointment.id, "pi_1");
  return { ...ctx, id: r.appointment.id };
}

const event = (type: string, id: number, status: string, error?: string) =>
  ({
    id: `evt_${type}`,
    type,
    data: {
      object: { object: "payment_intent", id: "pi_1", status, metadata: { appointment_id: String(id) }, last_payment_error: error ? { message: error } : null },
    },
  }) as unknown as Stripe.Event;

test("payment_intent.succeeded confirms the appointment, and a replay is a no-op", async () => {
  const { db, id } = await booked();
  expect(await handleStripeEvent(db, event("payment_intent.succeeded", id, "succeeded"), NOW)).toBe("handled");
  const paidAt = (await getAppointment(db, id))!.paidAt;
  expect((await getAppointment(db, id))!.status).toBe("confirmed");
  expect(await handleStripeEvent(db, event("payment_intent.succeeded", id, "succeeded"), new Date(NOW.getTime() + 60_000))).toBe("handled");
  expect((await getAppointment(db, id))!.paidAt).toBe(paidAt);
});

test("payment_intent.payment_failed records the error on a pending appointment", async () => {
  const { db, id } = await booked();
  await handleStripeEvent(db, event("payment_intent.payment_failed", id, "requires_payment_method", "Your card was declined."), NOW);
  expect(await getAppointment(db, id)).toMatchObject({ status: "booked", lastPaymentError: "Your card was declined." });
});

test("a failure arriving after a success leaves the appointment confirmed", async () => {
  const { db, id } = await booked();
  await handleStripeEvent(db, event("payment_intent.succeeded", id, "succeeded"), NOW);
  await handleStripeEvent(db, event("payment_intent.payment_failed", id, "requires_payment_method", "late"), NOW);
  expect((await getAppointment(db, id))!.status).toBe("confirmed");
});

test("other events are ignored", async () => {
  const { db } = await booked();
  expect(await handleStripeEvent(db, { id: "evt_c", type: "customer.created", data: { object: {} } } as unknown as Stripe.Event, NOW)).toBe("ignored");
});
