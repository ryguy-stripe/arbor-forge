import { expect, test } from "vitest";
import { computePrice, formatCents } from "@/lib/pricing";

test("weekend bookings add a 25% premium", () => {
  expect(computePrice(35000, "2026-12-05")).toEqual({ baseCents: 35000, premiumCents: 8750, totalCents: 43750 });
});

test("weekday bookings have no premium", () => {
  expect(computePrice(35000, "2026-12-07")).toEqual({ baseCents: 35000, premiumCents: 0, totalCents: 35000 });
});

test("the premium rounds half-up to the nearest cent", () => {
  expect(computePrice(1002, "2026-12-05").premiumCents).toBe(251); // 250.5
  expect(computePrice(999, "2026-12-05").premiumCents).toBe(250); // 249.75
  expect(computePrice(1001, "2026-12-05").premiumCents).toBe(250); // 250.25
});

test("formatCents renders US dollars", () => {
  expect(formatCents(43750)).toBe("$437.50");
  expect(formatCents(15000)).toBe("$150.00");
});

import { parseDollars } from "@/lib/pricing";

test("parseDollars converts a dollar amount to integer cents", () => {
  expect(parseDollars("275")).toBe(27500);
  expect(parseDollars("275.5")).toBe(27550);
  expect(parseDollars(" $1,275.05 ")).toBe(127505);
  expect(parseDollars("0.29")).toBe(29);
});

test("parseDollars rejects more than two decimals and non-numbers", () => {
  expect(parseDollars("10.005")).toBeNull();
  expect(parseDollars("abc")).toBeNull();
  expect(parseDollars("")).toBeNull();
  expect(parseDollars("-5")).toBeNull();
});
