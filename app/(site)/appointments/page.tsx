import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerAppointmentsTable } from "@/components/CustomerAppointmentsTable";
import { listAppointmentsForCustomer } from "@/lib/appointments";
import { requireCustomer } from "@/lib/auth/dal";
import { todayLocal } from "@/lib/calendar";
import { getDb } from "@/lib/db";
import { appointmentRows, customerAppointmentList } from "@/lib/status";

export const metadata: Metadata = { title: "My appointments" };

async function Appointments() {
  const customer = await requireCustomer();
  const now = new Date();
  const appointments = customerAppointmentList(await listAppointmentsForCustomer(getDb(), customer.id), todayLocal(now));
  if (appointments.length === 0) {
    return (
      <EmptyState
        title="No appointments yet"
        description="Book a trim, removal or consultation and it will show up here."
        actions={<Button href="/book" variant="primary" label="Book an appointment" />}
      />
    );
  }
  const rows = appointmentRows(appointments);
  return <CustomerAppointmentsTable rows={rows} />;
}

export default function AppointmentsPage() {
  return (
    <Section padding={10}>
      <VStack gap={6}>
        <Heading level={1}>My appointments</Heading>
        <Suspense fallback={<Skeleton height={240} />}>
          <Appointments />
        </Suspense>
      </VStack>
    </Section>
  );
}
