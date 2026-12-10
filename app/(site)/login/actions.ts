"use server";

import { redirect } from "next/navigation";
import { startSession } from "@/lib/auth/dal";
import type { AuthFormState } from "@/lib/auth/form-state";
import { safeNextPath } from "@/lib/auth/redirect";
import { authenticate } from "@/lib/auth/register";
import { getDb } from "@/lib/db";

export async function logIn(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = String(form.get("email") ?? "");
  const user = await authenticate(getDb(), email, String(form.get("password") ?? ""));
  if (!user) return { error: "Email or password is incorrect", values: { email } };

  await startSession(user.id);
  redirect(safeNextPath(String(form.get("next") ?? ""), user.role === "admin" ? "/admin" : "/book"));
}
