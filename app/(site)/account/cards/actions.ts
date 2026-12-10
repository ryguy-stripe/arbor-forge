"use server";

import { refresh } from "next/cache";
import { requireCustomer } from "@/lib/auth/dal";
import { getStripe } from "@/lib/stripe/client";
import { createCardSetupIntent, detachSavedCard } from "@/lib/stripe/payments";

export async function startAddCard(): Promise<{ ok: true; clientSecret: string } | { ok: false; error: string }> {
  const customer = await requireCustomer();
  if (!customer.stripeCustomerId) return { ok: false, error: "Your account isn't set up for payments yet." };
  const setupIntent = await createCardSetupIntent(getStripe(), customer.stripeCustomerId);
  return { ok: true, clientSecret: setupIntent.client_secret! };
}

export async function removeCard(paymentMethodId: string): Promise<{ ok: boolean }> {
  const customer = await requireCustomer();
  if (!customer.stripeCustomerId) return { ok: false };
  const result = await detachSavedCard(getStripe(), customer.stripeCustomerId, paymentMethodId);
  if (result.ok) refresh();
  return result;
}
