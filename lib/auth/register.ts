import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createUser, findUserByEmail, findUserById, normalizeEmail, type User } from "@/lib/auth/users";
import type { Db } from "@/lib/db";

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
  db: Db,
  createStripeCustomer: CreateStripeCustomer,
  input: SignUpInput,
): Promise<{ ok: true; user: User } | { ok: false; fieldErrors: SignUpFieldErrors }> {
  const fieldErrors = validate(input);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  const email = normalizeEmail(input.email);
  if (findUserByEmail(db, email)) return { ok: false, fieldErrors: { email: "An account with this email already exists" } };

  const user = createUser(db, {
    email,
    name: input.name,
    passwordHash: await hashPassword(input.password),
    role: "customer",
    stripeCustomerId: null,
  });
  try {
    const stripeCustomerId = await createStripeCustomer({ email, name: user.name, userId: user.id });
    db.prepare("UPDATE users SET stripe_customer_id = ? WHERE id = ?").run(stripeCustomerId, user.id);
  } catch (error) {
    db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
    throw error;
  }
  return { ok: true, user: findUserById(db, user.id)! };
}

/** The user for these credentials, or null. Wrong email and wrong password look the same. */
export async function authenticate(db: Db, email: string, password: string): Promise<User | null> {
  const found = findUserByEmail(db, email);
  if (!found || !(await verifyPassword(password, found.passwordHash))) return null;
  return { id: found.id, email: found.email, name: found.name, role: found.role, stripeCustomerId: found.stripeCustomerId };
}
