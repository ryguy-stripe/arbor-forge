import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { getDb } from "@/lib/db";
import { formatCents } from "@/lib/pricing";
import { listServices } from "@/lib/services";

export const metadata: Metadata = { title: "Services" };

async function ServiceList() {
  // node:sqlite is synchronous; io() keeps this query out of the prerendered shell.
  await io();
  const services = await listServices(getDb(), { activeOnly: true });
  return (
    <List hasDividers>
      {services.map((s) => (
        <ListItem
          key={s.id}
          label={s.name}
          description={s.description}
          endContent={<Text type="code">{formatCents(s.priceCents)}</Text>}
        />
      ))}
    </List>
  );
}

export default function ServicesPage() {
  return (
    <Section padding={10}>
      <VStack gap={4} maxWidth={720}>
        <Heading level={1}>Services</Heading>
        <Text color="accent" weight="bold">Weekend appointments add a 25% premium.</Text>
        <Suspense fallback={<Skeleton height={240} />}>
          <ServiceList />
        </Suspense>
      </VStack>
    </Section>
  );
}
