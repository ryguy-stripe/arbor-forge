import { expect, test } from "vitest";
import { createDb } from "@/lib/db";
import { createSession, deleteSession, getSessionUser, SESSION_TTL_MS } from "@/lib/auth/session";
import { createUser, EmailTakenError, findUserByEmail, findUserById } from "@/lib/auth/users";

function newUser(db: ReturnType<typeof createDb>, email = "test@example.com") {
  return createUser(db, { email, name: "Test Customer", passwordHash: "scrypt$aa$bb", role: "customer", stripeCustomerId: "cus_123" });
}

test("createUser trims and lowercases the email", () => {
  const db = createDb(":memory:");
  const user = newUser(db, `  ${"test@example.com".toUpperCase()}  `);
  expect(user.email).toBe("test@example.com");
  expect(findUserByEmail(db, "test@example.com")?.id).toBe(user.id);
});

test("createUser rejects an email that is already registered", () => {
  const db = createDb(":memory:");
  newUser(db);
  expect(() => newUser(db, "test@example.com".toUpperCase())).toThrow(EmailTakenError);
});

test("findUserByEmail returns the password hash; findUserById does not", () => {
  const db = createDb(":memory:");
  const user = newUser(db);
  expect(findUserByEmail(db, "test@example.com")?.passwordHash).toBe("scrypt$aa$bb");
  expect(findUserById(db, user.id)).toEqual({
    id: user.id,
    email: "test@example.com",
    name: "Test Customer",
    role: "customer",
    stripeCustomerId: "cus_123",
  });
});

test("a session is valid until it expires after 7 days", () => {
  const db = createDb(":memory:");
  const user = newUser(db);
  const now = new Date("2026-12-04T12:00:00Z");
  const session = createSession(db, user.id, now);
  expect(SESSION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  expect(getSessionUser(db, session.id, now)?.id).toBe(user.id);
  expect(getSessionUser(db, session.id, new Date(now.getTime() + SESSION_TTL_MS + 1000))).toBeNull();
  // Expired sessions are cleaned up.
  expect(getSessionUser(db, session.id, now)).toBeNull();
});

test("session ids are long random strings", () => {
  const db = createDb(":memory:");
  const user = newUser(db);
  const a = createSession(db, user.id, new Date());
  const b = createSession(db, user.id, new Date());
  expect(a.id).not.toBe(b.id);
  expect(a.id.length).toBeGreaterThanOrEqual(43);
});

test("deleteSession logs the session out", () => {
  const db = createDb(":memory:");
  const user = newUser(db);
  const now = new Date();
  const session = createSession(db, user.id, now);
  deleteSession(db, session.id);
  expect(getSessionUser(db, session.id, now)).toBeNull();
});

test("an unknown session id returns null", () => {
  const db = createDb(":memory:");
  expect(getSessionUser(db, "nope", new Date())).toBeNull();
});

import { safeNextPath } from "@/lib/auth/redirect";

test("safeNextPath only allows same-site paths", () => {
  expect(safeNextPath("/appointments", "/book")).toBe("/appointments");
  expect(safeNextPath("//evil.example", "/book")).toBe("/book");
  expect(safeNextPath("/\\evil.example", "/book")).toBe("/book");
  expect(safeNextPath("https://evil.example", "/book")).toBe("/book");
  expect(safeNextPath(null, "/book")).toBe("/book");
});
