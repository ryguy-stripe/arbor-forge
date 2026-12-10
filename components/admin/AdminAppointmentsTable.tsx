"use client";

import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { useState, useTransition } from "react";
import { assignTechnicianAction, setStatusAction } from "@/app/admin/actions";
import { StatusCell } from "@/components/StatusCell";
import type { StatusDisplay } from "@/lib/status";

export interface AdminAppointmentRow extends Record<string, unknown> {
  id: number;
  date: string;
  slot: string;
  customer: string;
  service: string;
  technicianId: string;
  technicianOptions: { value: string; label: string }[];
  status: StatusDisplay;
  isOpen: boolean;
  canComplete: boolean;
  paymentStatus: string;
  total: string;
  needsAttention: boolean;
}

function TechnicianCell({ row }: { row: AdminAppointmentRow }) {
  const showToast = useToast();
  const [pending, startTransition] = useTransition();
  if (!row.isOpen) return <Text>{row.technicianOptions.find((o) => o.value === row.technicianId)?.label ?? "—"}</Text>;
  return (
    <Selector
      label="Technician"
      isLabelHidden
      size="sm"
      options={row.technicianOptions}
      value={row.technicianId}
      isDisabled={pending}
      onChange={(value: string) =>
        startTransition(async () => {
          const result = await assignTechnicianAction(row.id, Number(value));
          showToast(result.error ? { body: result.error, type: "error" } : { body: "Technician assigned", type: "info" });
        })
      }
    />
  );
}

export function AdminAppointmentsTable({ rows }: { rows: AdminAppointmentRow[] }) {
  const [cancelling, setCancelling] = useState<AdminAppointmentRow | null>(null);
  const [pending, startTransition] = useTransition();

  const columns: TableColumn<AdminAppointmentRow>[] = [
    { key: "date", header: "Date" },
    { key: "slot", header: "Time" },
    { key: "customer", header: "Customer" },
    { key: "service", header: "Service" },
    { key: "technicianId", header: "Technician", renderCell: (row) => <TechnicianCell row={row} /> },
    {
      key: "status",
      header: "Status",
      renderCell: (row) => (
        <VStack gap={1}>
          <StatusCell status={row.status} />
          {row.needsAttention ? <Token label="Needs attention" color="orange" size="sm" /> : null}
        </VStack>
      ),
    },
    { key: "paymentStatus", header: "Payment" },
    { key: "total", header: "Total", align: "end", renderCell: (row) => <Text type="code">{row.total}</Text> },
    {
      key: "id",
      header: "Actions",
      renderCell: (row) =>
        row.isOpen ? (
          <HStack gap={2}>
            {row.canComplete ? (
              <Button size="sm" variant="secondary" label="Mark completed" clickAction={() => setStatusAction(row.id, "completed").then(() => undefined)} />
            ) : null}
            <Button size="sm" variant="ghost" label="Cancel" onClick={() => setCancelling(row)} />
          </HStack>
        ) : null,
    },
  ];

  return (
    <>
      <Table data={rows} columns={columns} idKey="id" density="compact" />
      <AlertDialog
        isOpen={cancelling !== null}
        onOpenChange={(open) => !open && setCancelling(null)}
        title="Cancel this appointment?"
        description="This does not refund the customer."
        actionLabel="Cancel appointment"
        cancelLabel="Keep it"
        isActionLoading={pending}
        onAction={() =>
          startTransition(async () => {
            if (cancelling) await setStatusAction(cancelling.id, "cancelled");
            setCancelling(null);
          })
        }
      />
    </>
  );
}
