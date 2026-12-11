import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { io } from "next/cache";
import { Suspense } from "react";
import { getDb } from "@/lib/db";
import { formatCents } from "@/lib/pricing";
import { listServices } from "@/lib/services";

async function ServiceCards() {
  // node:sqlite is synchronous; io() keeps this query out of the prerendered shell.
  await io();
  const services = await listServices(getDb(), { activeOnly: true });
  return (
    <Grid columns={{ minWidth: 260 }} gap={4}>
      {services.map((s) => (
        <Card key={s.id} padding={6}>
          <VStack gap={2}>
            <Heading level={3}>{s.name}</Heading>
            <Text color="secondary">{s.description}</Text>
            <Text type="code">From {formatCents(s.priceCents)}</Text>
          </VStack>
        </Card>
      ))}
    </Grid>
  );
}

/** Active services from the catalogue, linking to the full services page. */
export function ServicesPreview() {
  return (
    <Section variant="muted" padding={10}>
      <VStack gap={6}>
        <VStack gap={2}>
          <Heading level={2}>Our services</Heading>
          <Text color="accent" weight="bold">
            Weekend appointments add a 25% premium.
          </Text>
        </VStack>
        <Suspense fallback={<Skeleton height={240} />}>
          <ServiceCards />
        </Suspense>
        <Button href="/services" variant="secondary" label="See all services" />
      </VStack>
    </Section>
  );
}
