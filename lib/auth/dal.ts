import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { createSession, deleteSession, getSessionUser, SESSION_COOKIE } from "@/lib/auth/session";
import type { User } from "@/lib/auth/users";

/** The signed-in user for this request, or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const sessionId = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sessionId) return null;
  // Runtime prefetches can prerender with cookies available, so cookies()
  // alone isn't a suspension point here; io() keeps the session lookup (and
  // its clock read) out of any prerender.
  await io();
  return getSessionUser(getDb(), sessionId, new Date());
});

/** A signed-in customer, or a redirect to log in. Admins go to the admin area. */
export async function requireCustomer(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "customer") redirect("/admin");
  return user;
}

/** A signed-in admin, or a redirect away. */
export async function requireAdmin(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");
  return user;
}

/** Starts a session and sets its cookie. Call only from Server Actions or Route Handlers. */
export async function startSession(userId: number): Promise<void> {
  const { id, expiresAt } = await createSession(getDb(), userId, new Date());
  (await cookies()).set(SESSION_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

/** Ends the current session and clears its cookie. */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  if (sessionId) await deleteSession(getDb(), sessionId);
  jar.delete(SESSION_COOKIE);
}
