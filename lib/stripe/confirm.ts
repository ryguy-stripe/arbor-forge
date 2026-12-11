import "server-only";
import type Stripe from "stripe";
import { getAppointmentForCustomer } from "@/lib/appointments";
import type { User } from "@/lib/auth/users";
import type { Db } from "@/lib/db";
import { getOrCreatePaymentIntent, listSavedCards, setSaveCard } from "@/lib/stripe/payments";
import { syncAppointmentFromPaymentIntent } from "@/lib/stripe/sync";

export type PrepareResult = { ok: true; clientSecret: string } | { ok: false; error: string; alreadyPaid?: true };

const ALREADY_PAID = { ok: false, alreadyPaid: true, error: "This appointment is already paid." } as const;

/**
 * Runs right before the browser calls stripe.confirmCardPayment: checks the
 * appointment is booked and unpaid, applies the "save this card" choice to
 * the PaymentIntent, and hands back its client secret. A booked appointment
 * keeps its slot without payment, so there's no hold to re-check, and it can
 * be paid before or after its date.
 */
export async function prepareCardConfirmation(
  stripe: Stripe,
  db: Db,
  opts: { appointmentId: number; customer: User; saveCard: boolean; savedPaymentMethodId?: string },
  now: Date,
): Promise<PrepareResult> {
  const appointment = await getAppointmentForCustomer(db, opts.appointmentId, opts.customer.id);
  if (!appointment) return { ok: false, error: "Appointment not found." };
  if (appointment.status === "cancelled") return { ok: false, error: "This appointment was cancelled." };
  if (appointment.status !== "booked") return ALREADY_PAID;

  // If an earlier attempt already succeeded but was never recorded (tab
  // closed after 3D Secure, no webhook), record it now instead of retrying.
  if (appointment.stripePaymentIntentId) {
    const existing = await getOrCreatePaymentIntent(stripe, db, appointment);
    if (existing.status === "succeeded" || existing.status === "processing") {
      await syncAppointmentFromPaymentIntent(db, existing, now);
      return ALREADY_PAID;
    }
  }

  if (opts.savedPaymentMethodId) {
    const cards = opts.customer.stripeCustomerId ? await listSavedCards(stripe, opts.customer.stripeCustomerId) : [];
    if (!cards.some((c) => c.id === opts.savedPaymentMethodId)) {
      return { ok: false, error: "That saved card isn't available. Choose another card." };
    }
  }

  const paymentIntent = await getOrCreatePaymentIntent(stripe, db, appointment);
  // A saved card is already on the Customer, so never ask to save it again.
  await setSaveCard(stripe, paymentIntent.id, opts.savedPaymentMethodId ? false : opts.saveCard);
  return { ok: true, clientSecret: paymentIntent.client_secret! };
}
