"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { getDb } from "@/lib/db";
import { ValidationError } from "@/lib/services";
import { createTechnician, setTechnicianActive, updateTechnician } from "@/lib/technicians";

export type SaveState = { error?: string; ok?: boolean };

export async function saveTechnician(_prev: SaveState, form: FormData): Promise<SaveState> {
  await requireAdmin();
  const input = {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    phone: String(form.get("phone") ?? ""),
    serviceIds: form.getAll("serviceIds").map(Number).filter(Number.isInteger),
  };
  const id = Number(form.get("id") || 0);
  try {
    if (id) await updateTechnician(getDb(), id, input);
    else await createTechnician(getDb(), input);
  } catch (error) {
    if (error instanceof ValidationError) return { error: error.message };
    throw error;
  }
  refresh();
  return { ok: true };
}

export async function toggleTechnician(id: number, active: boolean): Promise<void> {
  await requireAdmin();
  await setTechnicianActive(getDb(), id, active);
  refresh();
}
