import { randomBytes } from "node:crypto";
import type { Db } from "@/lib/db";
import { findUserById, type User } from "@/lib/auth/users";

export const SESSION_COOKIE = "af_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function createSession(db: Db, userId: number, now: Date): { id: string; expiresAt: Date } {
  const id = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").run(id, userId, expiresAt.toISOString());
  return { id, expiresAt };
}

/** The signed-in user for a session id, or null. Expired sessions are deleted. */
export function getSessionUser(db: Db, sessionId: string, now: Date): User | null {
  const row = db.prepare("SELECT user_id, expires_at FROM sessions WHERE id = ?").get(sessionId) as
    | { user_id: number; expires_at: string }
    | undefined;
  if (!row) return null;
  if (new Date(row.expires_at) <= now) {
    deleteSession(db, sessionId);
    return null;
  }
  return findUserById(db, row.user_id);
}

export function deleteSession(db: Db, sessionId: string): void {
  db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}
