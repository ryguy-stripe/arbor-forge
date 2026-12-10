import { expect, test } from "vitest";
import { cardLabel, formatDate } from "@/lib/format";

test("formatDate shows the calendar date in any time zone", () => {
  process.env.TZ = "Pacific/Kiritimati";
  expect(formatDate("2026-12-05")).toBe("Saturday, December 5, 2026");
});

test("cardLabel summarises a saved card", () => {
  expect(cardLabel({ brand: "visa", last4: "4242", expMonth: 3, expYear: 2034 })).toBe("Visa •••• 4242 (exp 03/34)");
});
