import { expect, test } from "vitest";
import type { Appointment } from "@/lib/appointments";
import { appointmentStatus, confirmationState, customerAppointmentList } from "@/lib/status";

const base = { status: "confirmed", holdExpiresAt: null, date: "2026-12-07", slot: "10-12", paidAt: null, paymentStatus: null } as unknown as Appointment;
const appt = (over: Partial<Appointment>) => ({ ...base, ...over }) as Appointment;

test("status labels", () => {
  expect(appointmentStatus(appt({ status: "booked" }))).toEqual({ label: "Booked · Unpaid", variant: "warning" });
  expect(appointmentStatus(appt({ status: "confirmed" }))).toEqual({ label: "Paid", variant: "success" });
  expect(appointmentStatus(appt({ status: "completed" }))).toEqual({ label: "Completed", variant: "neutral" });
  expect(appointmentStatus(appt({ status: "cancelled" }))).toEqual({ label: "Cancelled", variant: "error" });
});

test("an unpaid booking's confirmation state is booked", () => {
  expect(confirmationState(appt({ status: "booked" }))).toBe("booked");
  expect(confirmationState(appt({ status: "booked", paymentStatus: "processing" }))).toBe("processing");
});

test("customers see upcoming appointments first, then past ones", () => {
  const list = customerAppointmentList(
    [
      appt({ id: 1, date: "2026-11-20" }),
      appt({ id: 2, date: "2026-12-10" }),
      appt({ id: 3, date: "2026-12-07" }),
      appt({ id: 4, date: "2026-11-25" }),
      appt({ id: 5, date: "2026-12-08", status: "booked" }),
    ],
    "2026-12-04",
  );
  expect(list.map((a) => a.id)).toEqual([3, 5, 2, 4, 1]);
});
