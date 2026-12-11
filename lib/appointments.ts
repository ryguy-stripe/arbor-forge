import { randomUUID } from "node:crypto";
import { isBookableDate, isValidSlotForDate, todayLocal, type SlotId } from "@/lib/calendar";
import type { Db, DbConnection } from "@/lib/db";
import { findFreeTechnician, isTechnicianBusy } from "@/lib/availability";
import { computePrice } from "@/lib/pricing";
import { getService } from "@/lib/services";
import { getTechnician } from "@/lib/technicians";

export type AppointmentStatus = "booked" | "confirmed" | "completed" | "cancelled";

export type Appointment = {
  id: number;
  customerId: number;
  customerEmail: string;
  serviceId: number;
  serviceName: string;
  technicianId: number | null;
  technicianName: string | null;
  date: string;
  slot: SlotId;
  address: string;
  notes: string;
  status: AppointmentStatus;
  holdExpiresAt: string | null;
  basePriceCents: number;
  premiumCents: number;
  amountCents: number;
  paymentKey: string | null;
  stripePaymentIntentId: string | null;
  paymentStatus: string | null;
  lastPaymentError: string | null;
  needsAttention: boolean;
  paidAt: string | null;
  createdAt: string;
};

type AppointmentRow = {
  id: number;
  customer_id: number;
  customer_email: string;
  service_id: number;
  service_name: string;
  technician_id: number | null;
  technician_name: string | null;
  date: string;
  slot: SlotId;
  address: string;
  notes: string;
  status: AppointmentStatus;
  hold_expires_at: string | null;
  base_price_cents: number;
  premium_cents: number;
  amount_cents: number;
  payment_key: string | null;
  stripe_payment_intent_id: string | null;
  payment_status: string | null;
  last_payment_error: string | null;
  needs_attention: number;
  paid_at: string | null;
  created_at: string;
};

const SELECT = `
  SELECT a.*, u.email AS customer_email, s.name AS service_name, t.name AS technician_name
  FROM appointments a
  JOIN users u ON u.id = a.customer_id
  JOIN services s ON s.id = a.service_id
  LEFT JOIN technicians t ON t.id = a.technician_id`;

const toAppointment = (r: AppointmentRow): Appointment => ({
  id: r.id,
  customerId: r.customer_id,
  customerEmail: r.customer_email,
  serviceId: r.service_id,
  serviceName: r.service_name,
  technicianId: r.technician_id,
  technicianName: r.technician_name,
  date: r.date,
  slot: r.slot,
  address: r.address,
  notes: r.notes,
  status: r.status,
  holdExpiresAt: r.hold_expires_at,
  basePriceCents: r.base_price_cents,
  premiumCents: r.premium_cents,
  amountCents: r.amount_cents,
  paymentKey: r.payment_key,
  stripePaymentIntentId: r.stripe_payment_intent_id,
  paymentStatus: r.payment_status,
  lastPaymentError: r.last_payment_error,
  needsAttention: r.needs_attention === 1,
  paidAt: r.paid_at,
  createdAt: r.created_at,
});

export async function getAppointment(db: DbConnection, id: number): Promise<Appointment | null> {
  const row = await db.prepare(`${SELECT} WHERE a.id = ?`).get<AppointmentRow>(id);
  return row ? toAppointment(row) : null;
}

export async function getAppointmentForCustomer(db: DbConnection, id: number, customerId: number): Promise<Appointment | null> {
  const row = await db.prepare(`${SELECT} WHERE a.id = ? AND a.customer_id = ?`).get<AppointmentRow>(id, customerId);
  return row ? toAppointment(row) : null;
}

export type BookingInput = { customerId: number; serviceId: number; date: string; slot: string; address: string; notes: string };

export type BookingFailure = "invalid_date" | "invalid_slot" | "service_unavailable" | "slot_unavailable" | "address_required";

/**
 * Validates a booking, prices it on the server and assigns a free qualified
 * technician. The slot is confirmed straight away; payment comes later.
 */
export async function createBooking(
  db: Db,
  input: BookingInput,
  now: Date,
): Promise<{ ok: true; appointment: Appointment } | { ok: false; reason: BookingFailure }> {
  if (!isBookableDate(input.date, todayLocal(now))) return { ok: false, reason: "invalid_date" };
  if (!isValidSlotForDate(input.date, input.slot)) return { ok: false, reason: "invalid_slot" };
  const address = input.address.trim();
  if (!address) return { ok: false, reason: "address_required" };
  const service = await getService(db, input.serviceId);
  if (!service?.active) return { ok: false, reason: "service_unavailable" };

  const price = computePrice(service.priceCents, input.date);
  const id = await db.transaction(async (tx) => {
    const technicianId = await findFreeTechnician(tx, { serviceId: service.id, date: input.date, slot: input.slot });
    if (technicianId === null) return null;
    const { lastInsertRowid } = await tx
      .prepare(
        `INSERT INTO appointments (customer_id, service_id, technician_id, date, slot, address, notes, status,
           base_price_cents, premium_cents, amount_cents, payment_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'booked', ?, ?, ?, ?, ?)`,
      )
      .run(
        input.customerId,
        service.id,
        technicianId,
        input.date,
        input.slot,
        address,
        input.notes.trim(),
        price.baseCents,
        price.premiumCents,
        price.totalCents,
        // Unique per booking, so Stripe idempotency keys never repeat when the
        // database is reset and appointment ids start over.
        randomUUID(),
        now.toISOString(),
      );
    return Number(lastInsertRowid);
  });
  if (id === null) return { ok: false, reason: "slot_unavailable" };
  return { ok: true, appointment: (await getAppointment(db, id))! };
}

export async function setPaymentIntentId(db: DbConnection, appointmentId: number, paymentIntentId: string): Promise<void> {
  await db.prepare("UPDATE appointments SET stripe_payment_intent_id = ? WHERE id = ?").run(paymentIntentId, appointmentId);
}

/**
 * Records a PaymentIntent's status on its appointment. Shared by the webhook
 * and the confirmation page, so it must be idempotent: success moves
 * booked → confirmed exactly once, and nothing moves backwards.
 */
export function applyPaymentIntentStatus(
  db: Db,
  update: { appointmentId: number; paymentIntentId: string; status: string; lastPaymentError?: string | null },
  now: Date,
): Promise<Appointment> {
  return db.transaction(async (tx) => {
    const appt = await getAppointment(tx, update.appointmentId);
    if (!appt) throw new Error(`Appointment ${update.appointmentId} not found`);
    // Ignore events for a PaymentIntent this appointment doesn't own, and any
    // stale update arriving after the payment already succeeded.
    if (appt.stripePaymentIntentId !== update.paymentIntentId || appt.paymentStatus === "succeeded") return appt;

    if (update.status === "succeeded" && appt.status === "booked") {
      await tx.prepare(
        `UPDATE appointments SET status = 'confirmed', payment_status = 'succeeded', paid_at = ?, last_payment_error = NULL
         WHERE id = ?`,
      ).run(now.toISOString(), appt.id);
    } else if (update.status === "succeeded") {
      // Paid after it was cancelled (for example, an admin cancelled while the
      // customer was on the pay page). Keep the money visible so it gets refunded.
      await tx.prepare("UPDATE appointments SET payment_status = 'succeeded', paid_at = ?, needs_attention = 1 WHERE id = ?").run(
        now.toISOString(),
        appt.id,
      );
    } else {
      await tx.prepare("UPDATE appointments SET payment_status = ?, last_payment_error = COALESCE(?, last_payment_error) WHERE id = ?").run(
        update.status,
        update.lastPaymentError ?? null,
        appt.id,
      );
    }
    return (await getAppointment(tx, appt.id))!;
  });
}

export type AssignFailure = "not_qualified" | "busy" | "inactive" | "not_found";

export function assignTechnician(
  db: Db,
  appointmentId: number,
  technicianId: number,
): Promise<{ ok: true } | { ok: false; reason: AssignFailure }> {
  return db.transaction(async (tx) => {
    const appt = await getAppointment(tx, appointmentId);
    const tech = await getTechnician(tx, technicianId);
    if (!appt || !tech) return { ok: false, reason: "not_found" } as const;
    if (!tech.serviceIds.includes(appt.serviceId)) return { ok: false, reason: "not_qualified" } as const;
    if (!tech.active) return { ok: false, reason: "inactive" } as const;
    if (await isTechnicianBusy(tx, tech.id, { date: appt.date, slot: appt.slot, excludeAppointmentId: appt.id })) {
      return { ok: false, reason: "busy" } as const;
    }
    await tx.prepare("UPDATE appointments SET technician_id = ?, needs_attention = 0 WHERE id = ?").run(tech.id, appt.id);
    return { ok: true } as const;
  });
}

const ALLOWED_FROM: Record<"completed" | "cancelled", AppointmentStatus[]> = {
  completed: ["confirmed"],
  cancelled: ["booked", "confirmed"],
};

/** Marks an appointment completed (only once paid) or cancelled (only while open). Returns false if not allowed. */
export async function setAppointmentStatus(db: DbConnection, id: number, status: "completed" | "cancelled"): Promise<boolean> {
  const from = ALLOWED_FROM[status];
  const { changes } = await db
    .prepare(`UPDATE appointments SET status = ? WHERE id = ? AND status IN (${from.map(() => "?").join(", ")})`)
    .run(status, id, ...from);
  return Number(changes) > 0;
}

export async function listAppointmentsForCustomer(db: DbConnection, customerId: number): Promise<Appointment[]> {
  return (await db.prepare(`${SELECT} WHERE a.customer_id = ? ORDER BY a.date, a.slot`).all<AppointmentRow>(customerId)).map(
    toAppointment,
  );
}

export async function listAppointmentsForAdmin(
  db: DbConnection,
  filters: { status?: AppointmentStatus; date?: string },
): Promise<Appointment[]> {
  const { status = null, date = null } = filters;
  const rows = await db
    .prepare(
      `${SELECT}
       WHERE (? IS NULL OR a.status = ?)
         AND (? IS NULL OR a.date = ?)
       ORDER BY a.date, a.slot, a.id`,
    )
    .all<AppointmentRow>(status, status, date, date);
  return rows.map(toAppointment);
}
