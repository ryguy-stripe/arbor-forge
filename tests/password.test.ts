import { expect, test } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

test("a hashed password verifies", async () => {
  const stored = await hashPassword("correct horse");
  expect(await verifyPassword("correct horse", stored)).toBe(true);
});

test("a wrong password does not verify", async () => {
  const stored = await hashPassword("correct horse");
  expect(await verifyPassword("wrong horse", stored)).toBe(false);
});

test("two hashes of the same password differ", async () => {
  expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
});

test("a malformed stored hash does not verify", async () => {
  expect(await verifyPassword("x", "garbage")).toBe(false);
});
