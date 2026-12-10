import type { SavedCard } from "@/lib/stripe/payments";

/** "Monday, December 7, 2026" for a YYYY-MM-DD calendar date. */
export function formatDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "Visa •••• 4242 (exp 12/34)" */
export function cardLabel(card: Pick<SavedCard, "brand" | "last4" | "expMonth" | "expYear">): string {
  const brand = card.brand.charAt(0).toUpperCase() + card.brand.slice(1);
  return `${brand} •••• ${card.last4} (exp ${String(card.expMonth).padStart(2, "0")}/${String(card.expYear).slice(-2)})`;
}
