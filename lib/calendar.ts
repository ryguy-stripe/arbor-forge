export type SlotId = "08-10" | "10-12" | "12-14" | "14-16";

export const SLOTS: Record<SlotId, { id: SlotId; label: string }> = {
  "08-10": { id: "08-10", label: "8:00–10:00 AM" },
  "10-12": { id: "10-12", label: "10:00 AM–12:00 PM" },
  "12-14": { id: "12-14", label: "12:00–2:00 PM" },
  "14-16": { id: "14-16", label: "2:00–4:00 PM" },
};

const WEEKDAY_SLOTS: SlotId[] = ["08-10", "10-12", "12-14", "14-16"];
const WEEKEND_SLOTS: SlotId[] = ["10-12", "12-14", "14-16"];

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses a `YYYY-MM-DD` calendar date as UTC midnight, or null if it isn't a real date. */
function parseDate(date: string): Date | null {
  const match = DATE_PATTERN.exec(date);
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (parsed.getUTCFullYear() !== y || parsed.getUTCMonth() !== m - 1 || parsed.getUTCDate() !== d) return null;
  return parsed;
}

export function isValidDate(date: string): boolean {
  return parseDate(date) !== null;
}

/** Saturday or Sunday. Uses UTC so the server's time zone can't shift the day. */
export function isWeekend(date: string): boolean {
  const day = parseDate(date)?.getUTCDay();
  return day === 0 || day === 6;
}

export function slotsForDate(date: string): SlotId[] {
  return isWeekend(date) ? WEEKEND_SLOTS : WEEKDAY_SLOTS;
}

export function isValidSlotForDate(date: string, slot: string): slot is SlotId {
  return isValidDate(date) && (slotsForDate(date) as string[]).includes(slot);
}

/** Today's date in the server's local time zone, as `YYYY-MM-DD`. */
export function todayLocal(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Bookable dates start tomorrow. `YYYY-MM-DD` strings compare correctly as text. */
export function isBookableDate(date: string, today: string): boolean {
  return isValidDate(date) && date > today;
}

/** Adds days to a `YYYY-MM-DD` date. */
export function addDays(date: string, days: number): string {
  const parsed = parseDate(date)!;
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}
