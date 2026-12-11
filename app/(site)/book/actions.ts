"use server";

import { redirect } from "next/navigation";
import { validateAddress, type AddressField } from "@/lib/address";
import { createBooking as bookAppointment, type BookingFailure } from "@/lib/appointments";
import { requireCustomer } from "@/lib/auth/dal";
import { getAvailability } from "@/lib/availability";
import { isBookableDate, SLOTS, todayLocal, type SlotId } from "@/lib/calendar";
import type { StepId } from "@/lib/booking-steps";
import { getDb } from "@/lib/db";

export type SlotOption = { slot: SlotId; label: string; available: boolean };

export async function loadAvailability(serviceId: number, date: string): Promise<SlotOption[]> {
  await requireCustomer();
  const now = new Date();
  if (!isBookableDate(date, todayLocal(now))) return [];
  return (await getAvailability(getDb(), serviceId, date)).map((a) => ({ ...a, label: SLOTS[a.slot].label }));
}

// `field` points at the address field to fix; `step` tells the wizard where
// the error can be fixed (a taken slot sends it back to Date & time).
export type BookingState = { error?: string; field?: AddressField; step?: StepId };

const ERRORS: Record<BookingFailure, string> = {
  invalid_date: "Pick a date from tomorrow onward.",
  invalid_slot: "That time isn't offered on this day — please pick another.",
  service_unavailable: "That service isn't available right now.",
  slot_unavailable: "That time was just taken — please pick another.",
  address_required: "Enter the address where the work will be done.",
};

export async function createBooking(_prev: BookingState, form: FormData): Promise<BookingState> {
  const customer = await requireCustomer();
  const text = (name: string) => String(form.get(name) ?? "");
  // The address arrives as parts. A bare `address` field is still accepted
  // when no parts are sent.
  let address = text("address");
  if (form.has("line1")) {
    const checked = validateAddress({ line1: text("line1"), line2: text("line2"), city: text("city"), state: text("state"), zip: text("zip") });
    if (!checked.ok) return { error: checked.message, field: checked.field, step: "details" };
    address = checked.formatted;
  }
  // Only these fields are read. The price is always computed on the server.
  const result = await bookAppointment(
    getDb(),
    {
      customerId: customer.id,
      serviceId: Number(form.get("serviceId")),
      date: String(form.get("date") ?? ""),
      slot: String(form.get("slot") ?? ""),
      address,
      notes: String(form.get("notes") ?? ""),
    },
    new Date(),
  );
  if (!result.ok) {
    const step: StepId = result.reason === "slot_unavailable" || result.reason === "invalid_slot" ? "datetime" : "details";
    return { error: ERRORS[result.reason], step };
  }
  redirect(`/book/${result.appointment.id}/confirmation`);
}
