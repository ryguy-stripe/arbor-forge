import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createUser, EmailTakenError, findUserByEmail, findUserById, normalizeEmail, type User } from "@/lib/auth/users";
import type { DbConnection } from "@/lib/db";

export type SignUpInput = { name: string; email: string; password: string };
export type SignUpFieldErrors = Partial<Record<keyof SignUpInput, string>>;

type CreateStripeCustomer = (input: { email: string; name: string; userId: number }) => Promise<string>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

function validate({ name, email, password }: SignUpInput): SignUpFieldErrors {
  const errors: SignUpFieldErrors = {};
  if (!name.trim()) errors.name = "Enter your name";
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Enter a valid email address";
  if (password.length < MIN_PASSWORD_LENGTH) errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  return errors;
}

/**
 * Creates a customer account and its Stripe Customer. The duplicate-email
 * check runs first so a repeat sign-up never creates a second Customer.
 */
export async function registerCustomer(
  db: DbConnection,
  createStripeCustomer: CreateStripeCustomer,
  input: SignUpInput,
): Promise<{ ok: true; user: User } | { ok: false; fieldErrors: SignUpFieldErrors }> {
  const fieldErrors = validate(input);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  const email = normalizeEmail(input.email);
  const duplicate = { ok: false, fieldErrors: { email: "An account with this email already exists" } } as const;
  if (await findUserByEmail(db, email)) return duplicate;

  let user: User;
  try {
    user = await createUser(db, {
      email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
      role: "customer",
      stripeCustomerId: null,
    });
  } catch (error) {
    if (error instanceof EmailTakenError) return duplicate;
    throw error;
  }
  try {
    const stripeCustomerId = await createStripeCustomer({ email, name: user.name, userId: user.id });
    await db.prepare("UPDATE users SET stripe_customer_id = ? WHERE id = ?").run(stripeCustomerId, user.id);
  } catch (error) {
    await db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
    throw error;
  }
  return { ok: true, user: (await findUserById(db, user.id))! };
}

/** The user for these credentials, or null. Wrong email and wrong password look the same. */
export async function authenticate(db: DbConnection, email: string, password: string): Promise<User | null> {
  const found = await findUserByEmail(db, email);
  if (!found || !(await verifyPassword(password, found.passwordHash))) return null;
  return { id: found.id, email: found.email, name: found.name, role: found.role, stripeCustomerId: found.stripeCustomerId };
}
