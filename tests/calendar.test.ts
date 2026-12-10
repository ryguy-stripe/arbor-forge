import { afterEach, expect, test } from "vitest";
import { isBookableDate, isValidSlotForDate, isWeekend, slotsForDate, todayLocal } from "@/lib/calendar";

// 2026-12-05 is a Saturday, 2026-12-07 a Monday.
const originalTz = process.env.TZ;
afterEach(() => {
  process.env.TZ = originalTz;
});

test("weekend days offer 10-12, 12-14 and 14-16", () => {
  expect(slotsForDate("2026-12-05")).toEqual(["10-12", "12-14", "14-16"]);
  expect(slotsForDate("2026-12-06")).toEqual(["10-12", "12-14", "14-16"]);
});

test("weekdays offer all four slots", () => {
  expect(slotsForDate("2026-12-07")).toEqual(["08-10", "10-12", "12-14", "14-16"]);
});

test("an 08-10 slot is not valid on a weekend", () => {
  expect(isValidSlotForDate("2026-12-05", "08-10")).toBe(false);
  expect(isValidSlotForDate("2026-12-07", "08-10")).toBe(true);
  expect(isValidSlotForDate("2026-12-07", "16-18")).toBe(false);
});

test("only dates after today are bookable", () => {
  expect(isBookableDate("2026-12-04", "2026-12-04")).toBe(false);
  expect(isBookableDate("2026-12-03", "2026-12-04")).toBe(false);
  expect(isBookableDate("2026-12-05", "2026-12-04")).toBe(true);
});

test("impossible or malformed dates are not bookable", () => {
  expect(isBookableDate("2026-02-30", "2026-01-01")).toBe(false);
  expect(isBookableDate("not-a-date", "2026-01-01")).toBe(false);
  expect(isBookableDate("2026-12-5", "2026-01-01")).toBe(false);
});

test.each(["Pacific/Kiritimati", "America/Los_Angeles", "UTC"])("weekend detection ignores the %s time zone", (tz) => {
  process.env.TZ = tz;
  expect(isWeekend("2026-12-05")).toBe(true);
  expect(isWeekend("2026-12-07")).toBe(false);
});

test("todayLocal uses the server's local calendar date", () => {
  process.env.TZ = "America/Los_Angeles";
  // 2026-12-05T03:00Z is still the evening of Dec 4 in Los Angeles.
  expect(todayLocal(new Date("2026-12-05T03:00:00Z"))).toBe("2026-12-04");
});
