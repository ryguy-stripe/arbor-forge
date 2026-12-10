"use server";

import { requireCustomer } from "@/lib/auth/dal";
import { getDb } from "@/lib/db";
import { getStripe } from "@/lib/stripe/client";
import { prepareCardConfirmation, type PrepareResult } from "@/lib/stripe/confirm";

export async function prepareConfirmation(
  appointmentId: number,
  opts: { saveCard: boolean; savedPaymentMethodId?: string },
): Promise<PrepareResult> {
  const customer = await requireCustomer();
  try {
    return await prepareCardConfirmation(getStripe(), getDb(), { appointmentId, customer, ...opts }, new Date());
  } catch (error) {
    console.error("prepareConfirmation failed", error);
    return { ok: false, error: "We couldn't start the payment. Please try again." };
  }
}
