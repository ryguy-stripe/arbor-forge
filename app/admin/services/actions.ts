"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { getDb } from "@/lib/db";
import { parseDollars } from "@/lib/pricing";
import { createService, setServiceActive, updateService, ValidationError } from "@/lib/services";

export type SaveState = { error?: string; ok?: boolean };

export async function saveService(_prev: SaveState, form: FormData): Promise<SaveState> {
  await requireAdmin();
  const priceCents = parseDollars(String(form.get("price") ?? ""));
  if (priceCents === null) return { error: "Enter a price like 275.00 (at most two decimals)." };
  const input = {
    name: String(form.get("name") ?? ""),
    description: String(form.get("description") ?? ""),
    priceCents,
    durationMinutes: Number(form.get("durationMinutes")),
  };
  const id = Number(form.get("id") || 0);
  try {
    if (id) await updateService(getDb(), id, input);
    else await createService(getDb(), input);
  } catch (error) {
    if (error instanceof ValidationError) return { error: error.message };
    throw error;
  }
  refresh();
  return { ok: true };
}

export async function toggleService(id: number, active: boolean): Promise<void> {
  await requireAdmin();
  await setServiceActive(getDb(), id, active);
  refresh();
}
