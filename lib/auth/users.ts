import type { DbConnection } from "@/lib/db";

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

export async function createUser(
  db: DbConnection,
  input: { email: string; name: string; passwordHash: string; role: Role; stripeCustomerId: string | null },
): Promise<User> {
  const email = normalizeEmail(input.email);
  const row = await db
    .prepare(
      `INSERT INTO users (email, password_hash, role, name, stripe_customer_id, created_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(email) DO NOTHING RETURNING *`,
    )
    .get<UserRow>(email, input.passwordHash, input.role, input.name.trim(), input.stripeCustomerId, new Date().toISOString());
  if (!row) throw new EmailTakenError();
  return toUser(row);
}

export async function findUserByEmail(db: DbConnection, email: string): Promise<(User & { passwordHash: string }) | null> {
  const row = await db.prepare("SELECT * FROM users WHERE email = ?").get<UserRow>(normalizeEmail(email));
  return row ? { ...toUser(row), passwordHash: row.password_hash } : null;
}

export async function findUserById(db: DbConnection, id: number): Promise<User | null> {
  const row = await db.prepare("SELECT * FROM users WHERE id = ?").get<UserRow>(id);
  return row ? toUser(row) : null;
}
