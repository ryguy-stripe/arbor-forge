import { expect, test } from "vitest";
import {
  applyPaymentIntentStatus,
  assignTechnician,
  createBooking,
  getAppointment,
  getAppointmentForCustomer,
  listAppointmentsForAdmin,
  listAppointmentsForCustomer,
  setAppointmentStatus,
  setPaymentIntentId,
} from "@/lib/appointments";
import { setServiceActive } from "@/lib/services";
import { MONDAY, minutesAfter, NOW, SATURDAY, seededDb, SERVICE } from "./helpers";

const booking = (customerId: number, serviceId: number, date = MONDAY, slot = "10-12") => ({
  customerId, serviceId, date, slot, address: "1 Cedar Lane", notes: "Big maple out back",
});

async function bookedConsultation() {
  const ctx = await seededDb();
  const result = createBooking(ctx.db, booking(ctx.customerId, SERVICE.consultation), NOW);
  if (!result.ok) throw new Error(result.reason);
  setPaymentIntentId(ctx.db, result.appointment.id, "pi_1");
  return { ...ctx, id: result.appointment.id };
}

test("a new booking is booked straight away, with no hold", async () => {
  const { db, customerId } = await seededDb();
  const result = createBooking(db, booking(customerId, SERVICE.trimming), NOW);
  if (!result.ok) throw new Error(result.reason);
  expect(result.appointment).toMatchObject({
    status: "booked",
    holdExpiresAt: null,
    serviceName: "Tree Trimming",
    technicianId: 1,
    amountCents: 35000,
    premiumCents: 0,
  });
});

test("weekend bookings store the base price, premium and total", async () => {
  const { db, customerId } = await seededDb();
  const result = createBooking(db, booking(customerId, SERVICE.trimming, SATURDAY), NOW);
  if (!result.ok) throw new Error(result.reason);
  expect(result.appointment).toMatchObject({ basePriceCents: 35000, premiumCents: 8750, amountCents: 43750 });
});

test.each([
  ["a weekend 08-10 slot", { date: SATURDAY, slot: "08-10" }, "invalid_slot"],
  ["an unknown slot", { slot: "16-18" }, "invalid_slot"],
  ["today", { date: "2026-12-04" }, "invalid_date"],
  ["a past date", { date: "2026-11-30" }, "invalid_date"],
  ["a malformed date", { date: "12/07/2026" }, "invalid_date"],
  ["a blank address", { address: "   " }, "address_required"],
])("booking %s is rejected", async (_label, override, reason) => {
  const { db, customerId } = await seededDb();
  expect(createBooking(db, { ...booking(customerId, SERVICE.trimming), ...override }, NOW)).toEqual({
    ok: false,
    reason,
  });
});

test("booking an inactive or unknown service is rejected", async () => {
  const { db, customerId } = await seededDb();
  setServiceActive(db, SERVICE.hedge, false);
  expect(createBooking(db, booking(customerId, SERVICE.hedge), NOW)).toEqual({ ok: false, reason: "service_unavailable" });
  expect(createBooking(db, booking(customerId, 999), NOW)).toEqual({ ok: false, reason: "service_unavailable" });
});

test("success confirms once and is idempotent", async () => {
  const { db, id } = await bookedConsultation();
  const first = applyPaymentIntentStatus(db, { appointmentId: id, paymentIntentId: "pi_1", status: "succeeded" }, minutesAfter(NOW, 2));
  expect(first).toMatchObject({ status: "confirmed", paymentStatus: "succeeded", needsAttention: false });
  const second = applyPaymentIntentStatus(db, { appointmentId: id, paymentIntentId: "pi_1", status: "succeeded" }, minutesAfter(NOW, 9));
  expect(second.paidAt).toBe(first.paidAt);
});

test("a late failure never moves a confirmed appointment backwards", async () => {
  const { db, id } = await bookedConsultation();
  applyPaymentIntentStatus(db, { appointmentId: id, paymentIntentId: "pi_1", status: "succeeded" }, NOW);
  const after = applyPaymentIntentStatus(
    db,
    { appointmentId: id, paymentIntentId: "pi_1", status: "requires_payment_method", lastPaymentError: "Your card was declined." },
    NOW,
  );
  expect(after).toMatchObject({ status: "confirmed", paymentStatus: "succeeded", lastPaymentError: null });
});

test("a failed payment records the error and keeps the booking", async () => {
  const { db, id } = await bookedConsultation();
  const after = applyPaymentIntentStatus(
    db,
    { appointmentId: id, paymentIntentId: "pi_1", status: "requires_payment_method", lastPaymentError: "Your card was declined." },
    NOW,
  );
  expect(after).toMatchObject({ status: "booked", paymentStatus: "requires_payment_method", lastPaymentError: "Your card was declined." });
});

test("updates for a different PaymentIntent are ignored", async () => {
  const { db, id } = await bookedConsultation();
  const after = applyPaymentIntentStatus(db, { appointmentId: id, paymentIntentId: "pi_other", status: "succeeded" }, NOW);
  expect(after).toMatchObject({ status: "booked", paymentStatus: null });
});

test("a payment for a cancelled booking is recorded and flagged, not lost", async () => {
  const { db, id } = await bookedConsultation();
  expect(setAppointmentStatus(db, id, "cancelled")).toBe(true);
  const after = applyPaymentIntentStatus(db, { appointmentId: id, paymentIntentId: "pi_1", status: "succeeded" }, NOW);
  expect(after).toMatchObject({ status: "cancelled", paymentStatus: "succeeded", paidAt: NOW.toISOString(), needsAttention: true });
});

test("an unpaid booking can be cancelled but not completed", async () => {
  const { db, id } = await bookedConsultation();
  expect(setAppointmentStatus(db, id, "completed")).toBe(false);
  expect(setAppointmentStatus(db, id, "cancelled")).toBe(true);
});

test("assignTechnician checks qualification, activity and availability", async () => {
  const { db, customerId, otherCustomerId } = await seededDb();
  const a = createBooking(db, booking(customerId, SERVICE.trimming), NOW); // Maya
  const b = createBooking(db, booking(otherCustomerId, SERVICE.trimming), NOW); // Ben
  if (!a.ok || !b.ok) throw new Error("expected ok");
  expect(assignTechnician(db, a.appointment.id, 3)).toEqual({ ok: false, reason: "not_qualified" }); // Rosa
  expect(assignTechnician(db, a.appointment.id, 2)).toEqual({ ok: false, reason: "busy" });
  db.prepare("UPDATE technicians SET active = 0 WHERE id = 4").run();
  expect(assignTechnician(db, a.appointment.id, 4)).toEqual({ ok: false, reason: "inactive" });
  db.prepare("UPDATE technicians SET active = 1 WHERE id = 4").run();
  expect(assignTechnician(db, a.appointment.id, 4)).toEqual({ ok: true });
  expect(getAppointment(db, a.appointment.id)!.technicianName).toBe("Theo Park");
});

test("assigning a technician clears the needs-attention flag", async () => {
  const { db, id } = await bookedConsultation();
  db.prepare("UPDATE appointments SET needs_attention = 1 WHERE id = ?").run(id);
  assignTechnician(db, id, 1);
  expect(getAppointment(db, id)!.needsAttention).toBe(false);
});

test("customers can only load their own appointments", async () => {
  const { db, id, customerId, otherCustomerId } = await bookedConsultation();
  expect(getAppointmentForCustomer(db, id, customerId)?.id).toBe(id);
  expect(getAppointmentForCustomer(db, id, otherCustomerId)).toBeNull();
  expect(listAppointmentsForCustomer(db, otherCustomerId)).toEqual([]);
});

test("admin list filters by status and date", async () => {
  const { db, id, customerId } = await bookedConsultation();
  const other = createBooking(db, booking(customerId, SERVICE.trimming, SATURDAY), NOW);
  if (!other.ok) throw new Error(other.reason);
  db.prepare("UPDATE appointments SET status = 'confirmed' WHERE id = ?").run(id);
  setAppointmentStatus(db, id, "completed");
  expect(listAppointmentsForAdmin(db, { status: "completed" }).map((a) => a.id)).toEqual([id]);
  expect(listAppointmentsForAdmin(db, { date: SATURDAY }).map((a) => a.id)).toEqual([other.appointment.id]);
  expect(listAppointmentsForAdmin(db, {}).map((a) => a.id)).toEqual([other.appointment.id, id]); // sorted by date: Saturday first
});
