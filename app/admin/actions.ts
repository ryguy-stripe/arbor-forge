"use server";

import { refresh } from "next/cache";
import { assignTechnician, setAppointmentStatus, type AssignFailure } from "@/lib/appointments";
import { requireAdmin } from "@/lib/auth/dal";
import { getDb } from "@/lib/db";

const ASSIGN_ERRORS: Record<AssignFailure, string> = {
  not_qualified: "That technician isn't qualified for this service.",
  busy: "That technician is already booked in this slot.",
  inactive: "That technician is inactive.",
  not_found: "Appointment or technician not found.",
};

export async function assignTechnicianAction(appointmentId: number, technicianId: number): Promise<{ error?: string }> {
  await requireAdmin();
  const result = await assignTechnician(getDb(), appointmentId, technicianId);
  if (!result.ok) return { error: ASSIGN_ERRORS[result.reason] };
  refresh();
  return {};
}

export async function setStatusAction(appointmentId: number, status: "completed" | "cancelled"): Promise<{ error?: string }> {
  await requireAdmin();
  if (!(await setAppointmentStatus(getDb(), appointmentId, status))) {
    return { error: status === "completed" ? "Only paid appointments can be completed." : "This appointment can't be cancelled." };
  }
  refresh();
  return {};
}
