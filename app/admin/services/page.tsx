import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ServicesAdmin } from "@/components/admin/ServicesAdmin";
import { requireAdmin } from "@/lib/auth/dal";
import { getDb } from "@/lib/db";
import { listServices } from "@/lib/services";

export const metadata: Metadata = { title: "Services" };

async function Services() {
  await requireAdmin();
  return <ServicesAdmin services={await listServices(getDb(), { activeOnly: false })} />;
}

export default function AdminServicesPage() {
  return (
    <VStack gap={6}>
      <Heading level={1}>Services</Heading>
      <Suspense fallback={<Skeleton height={320} />}>
        <Services />
      </Suspense>
    </VStack>
  );
}
