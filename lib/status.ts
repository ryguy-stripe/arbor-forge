import type { Appointment } from "@/lib/appointments";
import { SLOTS } from "@/lib/calendar";
import { formatDate } from "@/lib/format";
import { formatCents } from "@/lib/pricing";

export type StatusDisplay = { label: string; variant: "success" | "warning" | "error" | "neutral" };

export function appointmentStatus(appt: Appointment): StatusDisplay {
  switch (appt.status) {
    case "booked":
      return { label: "Booked · Unpaid", variant: "warning" };
    case "confirmed":
      return { label: "Paid", variant: "success" };
    case "completed":
      return { label: "Completed", variant: "neutral" };
    case "cancelled":
      return { label: "Cancelled", variant: "error" };
  }
}

/** Upcoming first (soonest first), then past (most recent first). */
export function customerAppointmentList(appts: Appointment[], today: string): Appointment[] {
  const key = (a: Appointment) => `${a.date} ${a.slot}`;
  const upcoming = appts.filter((a) => a.date >= today).sort((a, b) => key(a).localeCompare(key(b)));
  const past = appts.filter((a) => a.date < today).sort((a, b) => key(b).localeCompare(key(a)));
  return [...upcoming, ...past];
}

export type ConfirmationState = "paid" | "booked" | "processing" | "cancelled" | "refund_due";

/** What the confirmation page should tell the customer. "Paid" only when a payment was recorded. */
export function confirmationState(appt: Appointment): ConfirmationState {
  if ((appt.status === "confirmed" || appt.status === "completed") && appt.paidAt) return "paid";
  // Paid after an admin cancelled it: the money needs to go back.
  if (appt.status === "cancelled") return appt.paymentStatus === "succeeded" ? "refund_due" : "cancelled";
  if (appt.paymentStatus === "processing") return "processing";
  return "booked";
}

export type CustomerAppointmentRow = {
  id: number;
  date: string;
  slot: string;
  service: string;
  technician: string;
  status: StatusDisplay;
  total: string;
  payHref: string | null;
};

/** Rows for My appointments. Any booked (unpaid) appointment can be paid, before or after its date. */
export function appointmentRows(appts: Appointment[]): CustomerAppointmentRow[] {
  return appts.map((a) => ({
    id: a.id,
    date: formatDate(a.date),
    slot: SLOTS[a.slot].label,
    service: a.serviceName,
    technician: a.technicianName ?? "To be assigned",
    status: appointmentStatus(a),
    total: formatCents(a.amountCents),
    payHref: a.status === "booked" ? `/book/${a.id}/pay` : null,
  }));
}

/**
 * Whether the confirmation page should ask Stripe for the payment's status.
 * Cancelled appointments are included: a payment can still land after an
 * admin cancels, and without a webhook this is the only place it's recorded.
 */
export function shouldSyncPayment(appt: Appointment): boolean {
  return Boolean(appt.stripePaymentIntentId) && (appt.status === "booked" || appt.status === "cancelled") && appt.paymentStatus !== "succeeded";
}
