import { expect, test } from "vitest";
import pkg from "../package.json";
import { STRIPE_API_VERSION, getStripe } from "@/lib/stripe/client";

test("API version is pinned to 2024-06-20", () => {
  expect(STRIPE_API_VERSION).toBe("2024-06-20");
});

test("Stripe packages are pinned exactly", () => {
  expect(pkg.dependencies.stripe).toBe("16.12.0");
  expect(pkg.dependencies["@stripe/stripe-js"]).toBe("4.10.0");
  expect(pkg.dependencies["@stripe/react-stripe-js"]).toBe("3.1.1");
});

test("client sends the pinned version", () => {
  process.env.STRIPE_SECRET_KEY = "sk_test_x";
  // getApiField is a public runtime method that stripe-node's types don't declare.
  const stripe = getStripe() as unknown as { getApiField(key: string): unknown };
  expect(stripe.getApiField("version")).toBe("2024-06-20");
});
