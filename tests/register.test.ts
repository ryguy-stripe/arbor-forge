import { expect, test, vi } from "vitest";
import { authenticate, registerCustomer } from "@/lib/auth/register";
import { createDb } from "@/lib/db";

const input = { name: "Test Customer", email: "test@example.com", password: "long-enough" };

test("registering creates a Stripe Customer and a customer account", async () => {
  const db = createDb(":memory:");
  const createCustomer = vi.fn(async () => "cus_new");
  const result = await registerCustomer(db, createCustomer, input);
  expect(result).toMatchObject({ ok: true, user: { email: "test@example.com", role: "customer", stripeCustomerId: "cus_new" } });
  expect(createCustomer).toHaveBeenCalledWith({ email: "test@example.com", name: "Test Customer", userId: expect.any(Number) });
});

test("a duplicate email is rejected before any Stripe Customer is created", async () => {
  const db = createDb(":memory:");
  await registerCustomer(db, async () => "cus_1", input);
  const createCustomer = vi.fn(async () => "cus_2");
  const result = await registerCustomer(db, createCustomer, { ...input, email: "TEST@example.com" });
  expect(result).toEqual({ ok: false, fieldErrors: { email: "An account with this email already exists" } });
  expect(createCustomer).not.toHaveBeenCalled();
});

test.each([
  [{ name: " " }, { name: "Enter your name" }],
  [{ email: "not-an-email" }, { email: "Enter a valid email address" }],
  [{ password: "short" }, { password: "Use at least 8 characters" }],
])("invalid sign-up input %o is rejected", async (override, fieldErrors) => {
  const db = createDb(":memory:");
  const createCustomer = vi.fn(async () => "cus_x");
  expect(await registerCustomer(db, createCustomer, { ...input, ...override })).toEqual({ ok: false, fieldErrors });
  expect(createCustomer).not.toHaveBeenCalled();
});

test("if Stripe fails, no account is left behind", async () => {
  const db = createDb(":memory:");
  await expect(
    registerCustomer(db, async () => {
      throw new Error("Stripe down");
    }, input),
  ).rejects.toThrow("Stripe down");
  expect(await db.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({ n: 0 });
});

test("authenticate accepts the right password and rejects anything else the same way", async () => {
  const db = createDb(":memory:");
  await registerCustomer(db, async () => "cus_1", input);
  expect((await authenticate(db, "test@example.com", "long-enough"))?.email).toBe("test@example.com");
  expect(await authenticate(db, "test@example.com", "wrong-password")).toBeNull();
  expect(await authenticate(db, "nobody@example.com", "long-enough")).toBeNull();
});
