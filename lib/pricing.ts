import { isWeekend } from "@/lib/calendar";

export const WEEKEND_PREMIUM_PERCENT = 25;

export type Price = { baseCents: number; premiumCents: number; totalCents: number };

/** Service price plus the weekend premium, in integer cents (premium rounded half-up). */
export function computePrice(baseCents: number, date: string): Price {
  const premiumCents = isWeekend(date) ? Math.floor((baseCents * WEEKEND_PREMIUM_PERCENT + 50) / 100) : 0;
  return { baseCents, premiumCents, totalCents: baseCents + premiumCents };
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

/** "$1,275.05" → 127505. Null for anything that isn't a non-negative amount with at most 2 decimals. */
export function parseDollars(input: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim().replace(/^\$/, "").replaceAll(",", ""));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
