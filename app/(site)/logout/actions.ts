"use server";

import { redirect } from "next/navigation";
import { endSession } from "@/lib/auth/dal";

export async function logOut(): Promise<void> {
  await endSession();
  redirect("/");
}
