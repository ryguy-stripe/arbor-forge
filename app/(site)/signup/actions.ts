"use server";

import { redirect } from "next/navigation";
import { startSession } from "@/lib/auth/dal";
import type { AuthFormState } from "@/lib/auth/form-state";
import { safeNextPath } from "@/lib/auth/redirect";
import { registerCustomer } from "@/lib/auth/register";
import { getDb } from "@/lib/db";
import { getStripe } from "@/lib/stripe/client";
import { createStripeCustomer } from "@/lib/stripe/payments";

export async function signUp(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const name = String(form.get("name") ?? "");
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  const values = { name, email };

  let result;
  try {
    result = await registerCustomer(getDb(), (input) => createStripeCustomer(getStripe(), input), { name, email, password });
  } catch (error) {
    console.error("Sign-up failed", error);
    return { error: "We couldn't create your account. Please try again.", values };
  }
  if (!result.ok) return { fieldErrors: result.fieldErrors, values };

  await startSession(result.user.id);
  redirect(safeNextPath(String(form.get("next") ?? ""), "/book"));
}
