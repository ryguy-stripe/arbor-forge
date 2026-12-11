import type Stripe from "stripe";
import { expect, test, vi } from "vitest";
import { createBooking, getAppointment, setPaymentIntentId } from "@/lib/appointments";
import { findUserById } from "@/lib/auth/users";
import { prepareCardConfirmation } from "@/lib/stripe/confirm";
import { MONDAY, NOW, seededDb, SERVICE } from "./helpers";

function fakeStripe() {
  const fake = {
    paymentIntents: {
      retrieve: vi.fn(async (id: string) => ({ id, status: "requires_payment_method", client_secret: `${id}_secret` })),
      update: vi.fn(async (id: string) => ({ id })),
      create: vi.fn(),
    },
    customers: {
      listPaymentMethods: vi.fn(async () => ({
        data: [{ id: "pm_saved", card: { brand: "visa", last4: "4242", exp_month: 12, exp_year: 2034 } }],
      })),
    },
  };
  return { fake, stripe: fake as unknown as Stripe };
}

async function consultation() {
  const ctx = await seededDb();
  const result = await createBooking(
    ctx.db,
    { customerId: ctx.customerId, serviceId: SERVICE.consultation, date: MONDAY, slot: "10-12", address: "1 Cedar Lane", notes: "" },
    NOW,
  );
  if (!result.ok) throw new Error(result.reason);
  await setPaymentIntentId(ctx.db, result.appointment.id, "pi_1");
  const customer = (await findUserById(ctx.db, ctx.customerId))!;
  const other = (await findUserById(ctx.db, ctx.otherCustomerId))!;
  return { ...ctx, id: result.appointment.id, customer, other };
}

test("a new card with Save ticked sets setup_future_usage and returns the client secret", async () => {
  const { db, id, customer } = await consultation();
  const { fake, stripe } = fakeStripe();
  expect(await prepareCardConfirmation(stripe, db, { appointmentId: id, customer, saveCard: true }, NOW)).toEqual({
    ok: true,
    clientSecret: "pi_1_secret",
  });
  expect(fake.paymentIntents.update).toHaveBeenCalledWith("pi_1", { setup_future_usage: "off_session" });
});

test("paying with a saved card clears setup_future_usage", async () => {
  const { db, id, customer } = await consultation();
  const { fake, stripe } = fakeStripe();
  const result = await prepareCardConfirmation(stripe, db, { appointmentId: id, customer, saveCard: true, savedPaymentMethodId: "pm_saved" }, NOW);
  expect(result.ok).toBe(true);
  expect(fake.paymentIntents.update).toHaveBeenCalledWith("pi_1", { setup_future_usage: "" });
});

test("a saved card that isn't the customer's is refused", async () => {
  const { db, id, customer } = await consultation();
  const { fake, stripe } = fakeStripe();
  const result = await prepareCardConfirmation(stripe, db, { appointmentId: id, customer, saveCard: false, savedPaymentMethodId: "pm_someone_else" }, NOW);
  expect(result).toEqual({ ok: false, error: "That saved card isn't available. Choose another card." });
  expect(fake.paymentIntents.update).not.toHaveBeenCalled();
});

test("another customer's appointment is not found", async () => {
  const { db, id, other } = await consultation();
  const { stripe } = fakeStripe();
  expect(await prepareCardConfirmation(stripe, db, { appointmentId: id, customer: other, saveCard: false }, NOW)).toEqual({
    ok: false,
    error: "Appointment not found.",
  });
});

test("a booked appointment can be paid after its date", async () => {
  const { db, id, customer } = await consultation();
  const { fake, stripe } = fakeStripe();
  const dayAfter = new Date("2026-12-08T09:00:00");
  expect(await prepareCardConfirmation(stripe, db, { appointmentId: id, customer, saveCard: false }, dayAfter)).toEqual({
    ok: true,
    clientSecret: "pi_1_secret",
  });
  expect(fake.paymentIntents.update).toHaveBeenCalledWith("pi_1", { setup_future_usage: "" });
});

test("a cancelled appointment can't be paid", async () => {
  const { db, id, customer } = await consultation();
  await db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?").run(id);
  const { fake, stripe } = fakeStripe();
  expect(await prepareCardConfirmation(stripe, db, { appointmentId: id, customer, saveCard: false }, NOW)).toEqual({
    ok: false,
    error: "This appointment was cancelled.",
  });
  expect(fake.paymentIntents.update).not.toHaveBeenCalled();
});

test("a second tab sees the appointment as already paid", async () => {
  const { db, id, customer } = await consultation();
  const { fake, stripe } = fakeStripe();
  fake.paymentIntents.retrieve.mockResolvedValue({
    id: "pi_1", status: "succeeded", client_secret: "s", metadata: { appointment_id: String(id) }, last_payment_error: null,
  } as never);
  expect(await prepareCardConfirmation(stripe, db, { appointmentId: id, customer, saveCard: false }, NOW)).toEqual({
    ok: false,
    alreadyPaid: true,
    error: "This appointment is already paid.",
  });
  expect((await getAppointment(db, id))!.status).toBe("confirmed");
});

test("an already-paid appointment can't be paid again", async () => {
  const { db, id, customer } = await consultation();
  await db.prepare("UPDATE appointments SET status = 'confirmed' WHERE id = ?").run(id);
  const { stripe } = fakeStripe();
  expect(await prepareCardConfirmation(stripe, db, { appointmentId: id, customer, saveCard: false }, NOW)).toEqual({
    ok: false,
    alreadyPaid: true,
    error: "This appointment is already paid.",
  });
});
