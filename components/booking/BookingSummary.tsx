import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { formatDate } from "@/lib/format";
import { WEEKEND_PREMIUM_PERCENT, formatCents, type Price } from "@/lib/pricing";

/** One line that travels with every step: what's chosen so far and the price. */
export function BookingSummary({
  serviceName,
  date,
  slotLabel,
  price,
}: {
  serviceName: string;
  date: string | null;
  slotLabel: string | null;
  price: Price | null;
}) {
  const parts = [serviceName, date ? formatDate(date) : null, slotLabel].filter(Boolean);
  const total = price ? `${formatCents(price.totalCents)}${price.premiumCents > 0 ? ` (incl. weekend +${WEEKEND_PREMIUM_PERCENT}%)` : ""}` : null;
  return (
    <Card padding={4} variant="muted">
      <Text weight="semibold">
        {parts.join(" · ")}
        {total ? ` · ${total}` : ""}
      </Text>
    </Card>
  );
}
