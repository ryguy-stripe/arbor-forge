"use client";

import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { StatusCell } from "@/components/StatusCell";
import type { CustomerAppointmentRow } from "@/lib/status";

const columns: TableColumn<CustomerAppointmentRow>[] = [
  { key: "date", header: "Date" },
  { key: "slot", header: "Time" },
  { key: "service", header: "Service" },
  { key: "technician", header: "Technician" },
  {
    key: "status",
    header: "Status",
    renderCell: (row) => (
      <HStack gap={3} vAlign="center" wrap="wrap">
        <StatusCell status={row.status} />
        {row.payHref ? <Link href={row.payHref}>Pay now</Link> : null}
      </HStack>
    ),
  },
  { key: "total", header: "Total", align: "end", renderCell: (row) => <Text type="code">{row.total}</Text> },
];

export function CustomerAppointmentsTable({ rows }: { rows: CustomerAppointmentRow[] }) {
  return <Table data={rows} columns={columns} idKey="id" />;
}
