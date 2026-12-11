import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Suspense } from "react";
import { BookingWizard } from "@/components/booking/BookingWizard";
import { TreeBackdrop } from "@/components/booking/TreeBackdrop";
import { requireCustomer } from "@/lib/auth/dal";
import { addDays, todayLocal } from "@/lib/calendar";
import { getDb } from "@/lib/db";
import { listServices } from "@/lib/services";

export const metadata: Metadata = { title: "Book an appointment" };

// A positioned frame so the tree backdrop can sit behind the content.
const frame: CSSProperties = { position: "relative", isolation: "isolate", minHeight: "100%" };

async function Booking() {
  await requireCustomer();
  const services = await listServices(getDb(), { activeOnly: true });
  return <BookingWizard services={services} minDate={addDays(todayLocal(new Date()), 1)} />;
}

export default function BookPage() {
  return (
    <VStack style={frame}>
      <TreeBackdrop />
      <Section padding={10} variant="transparent">
        <VStack gap={6}>
          <Heading level={1}>Book an appointment</Heading>
          <Suspense fallback={<Skeleton height={480} />}>
            <Booking />
          </Suspense>
        </VStack>
      </Section>
    </VStack>
  );
}
