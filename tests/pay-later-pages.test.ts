import { expect, test } from "vitest";
import type { Appointment } from "@/lib/appointments";
import { appointmentRows } from "@/lib/status";

const base = {
  id: 1, status: "booked", date: "2026-12-03", slot: "10-12", serviceName: "Tree Trimming", technicianName: "Maya Okafor",
  amountCents: 35000, paidAt: null, paymentStatus: null,
} as unknown as Appointment;
const appt = (over: Partial<Appointment>) => ({ ...base, ...over }) as Appointment;

test("every booked appointment can be paid, even after its date", () => {
  const [row] = appointmentRows([appt({ id: 7, date: "2026-12-03" })]);
  expect(row).toMatchObject({ id: 7, status: { label: "Booked · Unpaid" }, payHref: "/book/7/pay", total: "$350.00" });
});

test("paid and cancelled appointments have no pay link", () => {
  const rows = appointmentRows([appt({ id: 1, status: "confirmed" }), appt({ id: 2, status: "cancelled" })]);
  expect(rows.map((r) => r.payHref)).toEqual([null, null]);
});

// Final review: the Pay now link replaced the status, so customers never saw "Booked · Unpaid".
test("my appointments shows the status and the pay link together", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { CustomerAppointmentsTable } = await import("@/components/CustomerAppointmentsTable");
  const html = renderToStaticMarkup(createElement(CustomerAppointmentsTable, { rows: appointmentRows([appt({ id: 7 })]) }));
  expect(html).toContain(">Booked · Unpaid<");
  expect(html).toContain('href="/book/7/pay"');
});

// Final review: without the optional webhook, a payment that lands after an
// admin cancelled was never recorded. The confirmation page must sync it.
test("the confirmation page syncs cancelled appointments that have a payment in flight", async () => {
  const { shouldSyncPayment } = await import("@/lib/status");
  expect(shouldSyncPayment(appt({ status: "booked", stripePaymentIntentId: "pi_1" }))).toBe(true);
  expect(shouldSyncPayment(appt({ status: "cancelled", stripePaymentIntentId: "pi_1" }))).toBe(true);
  expect(shouldSyncPayment(appt({ status: "cancelled", stripePaymentIntentId: "pi_1", paymentStatus: "succeeded" }))).toBe(false);
  expect(shouldSyncPayment(appt({ status: "cancelled", stripePaymentIntentId: null }))).toBe(false);
  expect(shouldSyncPayment(appt({ status: "confirmed", stripePaymentIntentId: "pi_1" }))).toBe(false);
});

test("a cancelled appointment that was paid tells the customer a refund is due", async () => {
  const { confirmationState } = await import("@/lib/status");
  expect(confirmationState(appt({ status: "cancelled", paidAt: "x", paymentStatus: "succeeded" }))).toBe("refund_due");
  expect(confirmationState(appt({ status: "cancelled" }))).toBe("cancelled");
});
