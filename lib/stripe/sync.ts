import type Stripe from "stripe";
import { applyPaymentIntentStatus, getAppointment, type Appointment } from "@/lib/appointments";
import type { Db } from "@/lib/db";

/**
 * Copies a PaymentIntent's status onto its appointment. Used by both the
 * confirmation page (no webhook needed) and the optional webhook.
 */
export async function syncAppointmentFromPaymentIntent(db: Db, pi: Stripe.PaymentIntent, now: Date): Promise<Appointment | null> {
  const appointmentId = Number(pi.metadata?.appointment_id);
  if (!Number.isInteger(appointmentId) || !(await getAppointment(db, appointmentId))) return null;
  return applyPaymentIntentStatus(
    db,
    { appointmentId, paymentIntentId: pi.id, status: pi.status, lastPaymentError: pi.last_payment_error?.message ?? null },
    now,
  );
}

/** Webhook event handling. Only PaymentIntent outcomes matter to the app. */
export async function handleStripeEvent(db: Db, event: Stripe.Event, now: Date): Promise<"handled" | "ignored"> {
  switch (event.type) {
    case "payment_intent.succeeded":
    case "payment_intent.payment_failed":
      await syncAppointmentFromPaymentIntent(db, event.data.object, now);
      return "handled";
    default:
      return "ignored";
  }
}
