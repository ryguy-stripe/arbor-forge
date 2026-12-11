import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminAppointmentsTable } from "@/components/admin/AdminAppointmentsTable";
import { AppointmentFilters } from "@/components/admin/AppointmentFilters";
import { listAppointmentsForAdmin, type AppointmentStatus } from "@/lib/appointments";
import { requireAdmin } from "@/lib/auth/dal";
import { isValidDate, SLOTS } from "@/lib/calendar";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { formatCents } from "@/lib/pricing";
import { appointmentStatus } from "@/lib/status";
import { listTechnicians } from "@/lib/technicians";

export const metadata: Metadata = { title: "Appointments" };

const STATUSES: AppointmentStatus[] = ["booked", "confirmed", "completed", "cancelled"];

async function Appointments({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const status = STATUSES.find((s) => s === params.status);
  const date = typeof params.date === "string" && isValidDate(params.date) ? params.date : undefined;
  const db = getDb();
  const [technicians, appointments] = await Promise.all([
    listTechnicians(db),
    listAppointmentsForAdmin(db, { status, date }),
  ]);

  const rows = appointments.map((a) => {
    const display = appointmentStatus(a);
    const qualified = technicians.filter((t) => t.serviceIds.includes(a.serviceId) && (t.active || t.id === a.technicianId));
    return {
      id: a.id,
      date: formatDate(a.date),
      slot: SLOTS[a.slot].label,
      customer: a.customerEmail,
      service: a.serviceName,
      technicianId: a.technicianId ? String(a.technicianId) : "",
      technicianOptions: qualified.map((t) => ({ value: String(t.id), label: t.active ? t.name : `${t.name} (inactive)` })),
      status: display,
      isOpen: a.status === "booked" || a.status === "confirmed",
      canComplete: a.status === "confirmed",
      paymentStatus: a.paymentStatus ?? "—",
      total: formatCents(a.amountCents),
      needsAttention: a.needsAttention,
    };
  });

  return (
    <VStack gap={4}>
      <AppointmentFilters status={status} date={date} />
      {rows.length === 0 ? (
        <EmptyState title="No appointments" description="Nothing matches these filters yet." />
      ) : (
        <AdminAppointmentsTable rows={rows} />
      )}
    </VStack>
  );
}

export default function AdminAppointmentsPage({ searchParams }: PageProps<"/admin">) {
  return (
    <VStack gap={6}>
      <Heading level={1}>Appointments</Heading>
      <Suspense fallback={<Skeleton height={320} />}>
        <Appointments searchParams={searchParams} />
      </Suspense>
    </VStack>
  );
}
