import { expect, test } from "vitest";
import { createBooking } from "@/lib/appointments";
import { findFreeTechnician, getAvailability } from "@/lib/availability";
import { setTechnicianActive } from "@/lib/technicians";
import { MONDAY, minutesAfter, NOW, SATURDAY, seededDb, SERVICE } from "./helpers";

const booking = (customerId: number, serviceId: number, date = MONDAY, slot = "10-12") => ({
  customerId, serviceId, date, slot, address: "1 Cedar Lane", notes: "",
});

test("availability lists only the slots for that day", async () => {
  const { db } = await seededDb();
  expect(getAvailability(db, SERVICE.trimming, SATURDAY).map((a) => a.slot)).toEqual(["10-12", "12-14", "14-16"]);
  expect(getAvailability(db, SERVICE.trimming, MONDAY).every((a) => a.available)).toBe(true);
});

test("a booking keeps its slot until it is cancelled, however long it stays unpaid", async () => {
  const { db, customerId, otherCustomerId } = await seededDb();
  expect(createBooking(db, booking(customerId, SERVICE.consultation), NOW).ok).toBe(true);
  // Two days later, long after the old 30-minute hold, the slot is still taken.
  const twoDaysLater = minutesAfter(NOW, 60 * 24 * 2);
  expect(getAvailability(db, SERVICE.consultation, MONDAY).find((a) => a.slot === "10-12")?.available).toBe(false);
  expect(createBooking(db, booking(otherCustomerId, SERVICE.consultation), twoDaysLater)).toEqual({
    ok: false,
    reason: "slot_unavailable",
  });
});

test("technicians shared between services are counted once", async () => {
  const { db, customerId } = await seededDb();
  // Tree Trimming auto-assigns Maya (lowest id), the only consultation technician.
  const result = createBooking(db, booking(customerId, SERVICE.trimming), NOW);
  expect(result.ok && result.appointment.technicianId).toBe(1);
  expect(getAvailability(db, SERVICE.consultation, MONDAY).find((a) => a.slot === "10-12")?.available).toBe(false);
  expect(getAvailability(db, SERVICE.trimming, MONDAY).find((a) => a.slot === "10-12")?.available).toBe(true);
});

test("inactive technicians are never free", async () => {
  const { db } = await seededDb();
  setTechnicianActive(db, 1, false);
  expect(findFreeTechnician(db, { serviceId: SERVICE.consultation, date: MONDAY, slot: "10-12" })).toBeNull();
});

test("cancelled appointments free their technician", async () => {
  const { db, customerId } = await seededDb();
  const result = createBooking(db, booking(customerId, SERVICE.consultation), NOW);
  if (!result.ok) throw new Error("expected ok");
  db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?").run(result.appointment.id);
  expect(findFreeTechnician(db, { serviceId: SERVICE.consultation, date: MONDAY, slot: "10-12" })).toBe(1);
});
