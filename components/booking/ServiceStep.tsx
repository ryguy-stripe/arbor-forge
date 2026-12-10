import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { SelectableCard } from "@astryxdesign/core/SelectableCard";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { formatCents } from "@/lib/pricing";
import type { Service } from "@/lib/services";

/** Step 1: pick a service. Choosing one moves the wizard on. */
export function ServiceStep({
  services,
  serviceId,
  onChoose,
}: {
  services: Service[];
  serviceId: number | null;
  onChoose: (id: number) => void;
}) {
  return (
    <VStack gap={4}>
      <Heading level={2} tabIndex={-1}>
        Choose a service
      </Heading>
      <Grid columns={{ minWidth: 260 }} gap={3}>
        {services.map((s) => {
          const selected = s.id === serviceId;
          return (
            <SelectableCard key={s.id} label={s.name} isSelected={selected} onChange={() => onChoose(s.id)}>
              <VStack gap={1}>
                <Text weight="bold">{s.name}</Text>
                <Text type="supporting">{s.description}</Text>
                <Text type="code">{formatCents(s.priceCents)}</Text>
                {selected ? (
                  <Text color="accent" weight="bold">
                    ✓ Selected
                  </Text>
                ) : null}
              </VStack>
            </SelectableCard>
          );
        })}
      </Grid>
    </VStack>
  );
}
