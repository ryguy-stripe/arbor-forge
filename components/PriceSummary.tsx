import { Divider } from "@astryxdesign/core/Divider";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { WEEKEND_PREMIUM_PERCENT, formatCents, type Price } from "@/lib/pricing";

function Line({ label, cents, isTotal }: { label: string; cents: number; isTotal?: boolean }) {
  return (
    <HStack hAlign="between" gap={4}>
      <Text weight={isTotal ? "bold" : undefined}>{label}</Text>
      <Text type="code" weight={isTotal ? "bold" : undefined}>
        {formatCents(cents)}
      </Text>
    </HStack>
  );
}

/** Service price, weekend premium (when there is one) and total. */
export function PriceSummary({ serviceName, price }: { serviceName: string; price: Price }) {
  return (
    <VStack gap={2}>
      <Line label={serviceName} cents={price.baseCents} />
      {price.premiumCents > 0 ? <Line label={`Weekend premium (${WEEKEND_PREMIUM_PERCENT}%)`} cents={price.premiumCents} /> : null}
      <Divider />
      <Line label="Total" cents={price.totalCents} isTotal />
    </VStack>
  );
}
