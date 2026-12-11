import { randomBytes } from "node:crypto";
import type { DbConnection } from "@/lib/db";
import { findUserById, type User } from "@/lib/auth/users";

export const SESSION_COOKIE = "af_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createSession(db: DbConnection, userId: number, now: Date): Promise<{ id: string; expiresAt: Date }> {
  const id = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").run(id, userId, expiresAt.toISOString());
  return { id, expiresAt };
}

/** The signed-in user for a session id, or null. Expired sessions are deleted. */
export async function getSessionUser(db: DbConnection, sessionId: string, now: Date): Promise<User | null> {
  const row = await db.prepare("SELECT user_id, expires_at FROM sessions WHERE id = ?")
    .get<{ user_id: number; expires_at: string }>(sessionId);
  if (!row) return null;
  if (new Date(row.expires_at) <= now) {
    await deleteSession(db, sessionId);
    return null;
  }
  return findUserById(db, row.user_id);
}

export async function deleteSession(db: DbConnection, sessionId: string): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}
