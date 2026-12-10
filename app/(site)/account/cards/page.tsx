import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import { Suspense } from "react";
import { SavedCards } from "@/components/stripe/SavedCards";
import { requireCustomer } from "@/lib/auth/dal";
import { getStripe } from "@/lib/stripe/client";
import { listSavedCards } from "@/lib/stripe/payments";

export const metadata: Metadata = { title: "Saved cards" };

async function Cards() {
  const customer = await requireCustomer();
  const cards = customer.stripeCustomerId ? await listSavedCards(getStripe(), customer.stripeCustomerId) : [];
  return <SavedCards cards={cards} />;
}

export default function SavedCardsPage() {
  return (
    <Section padding={10}>
      <VStack gap={6} maxWidth={640}>
        <Heading level={1}>Saved cards</Heading>
        <Suspense fallback={<Skeleton height={200} />}>
          <Cards />
        </Suspense>
      </VStack>
    </Section>
  );
}
