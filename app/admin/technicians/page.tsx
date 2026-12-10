import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import { Suspense } from "react";
import { TechniciansAdmin } from "@/components/admin/TechniciansAdmin";
import { requireAdmin } from "@/lib/auth/dal";
import { getDb } from "@/lib/db";
import { listServices } from "@/lib/services";
import { listTechnicians } from "@/lib/technicians";

export const metadata: Metadata = { title: "Technicians" };

async function Technicians() {
  await requireAdmin();
  const db = getDb();
  return <TechniciansAdmin technicians={listTechnicians(db)} services={listServices(db, { activeOnly: false })} />;
}

export default function AdminTechniciansPage() {
  return (
    <VStack gap={6}>
      <Heading level={1}>Technicians</Heading>
      <Suspense fallback={<Skeleton height={320} />}>
        <Technicians />
      </Suspense>
    </VStack>
  );
}
