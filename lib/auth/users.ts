import type { Db } from "@/lib/db";

export type Role = "customer" | "admin";

export type User = {
  id: number;
  email: string;
  name: string;
  role: Role;
  stripeCustomerId: string | null;
};

export class EmailTakenError extends Error {
  constructor() {
    super("An account with this email already exists");
  }
}

type UserRow = {
  id: number;
  email: string;
  name: string;
  role: Role;
  stripe_customer_id: string | null;
  password_hash: string;
};

const toUser = (row: UserRow): User => ({
  id: row.id,
  email: row.email,
  name: row.name,
  role: row.role,
  stripeCustomerId: row.stripe_customer_id,
});

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function createUser(
  db: Db,
  input: { email: string; name: string; passwordHash: string; role: Role; stripeCustomerId: string | null },
): User {
  const email = normalizeEmail(input.email);
  if (findUserByEmail(db, email)) throw new EmailTakenError();
  const { lastInsertRowid } = db
    .prepare(
      "INSERT INTO users (email, password_hash, role, name, stripe_customer_id, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(email, input.passwordHash, input.role, input.name.trim(), input.stripeCustomerId, new Date().toISOString());
  return findUserById(db, Number(lastInsertRowid))!;
}

export function findUserByEmail(db: Db, email: string): (User & { passwordHash: string }) | null {
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(normalizeEmail(email)) as UserRow | undefined;
  return row ? { ...toUser(row), passwordHash: row.password_hash } : null;
}

export function findUserById(db: Db, id: number): User | null {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return row ? toUser(row) : null;
}
