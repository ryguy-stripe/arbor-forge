"use client";

import { Button } from "@astryxdesign/core/Button";
import type { ISODateString } from "@astryxdesign/core/Calendar";
import { DateInput } from "@astryxdesign/core/DateInput";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { usePathname, useRouter } from "next/navigation";

const STATUS_OPTIONS = [
  { value: "all", label: "All" },
  { value: "booked", label: "Booked" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export function AppointmentFilters({ status, date }: { status?: string; date?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const apply = (next: { status?: string; date?: string }) => {
    const params = new URLSearchParams();
    if (next.status && next.status !== "all") params.set("status", next.status);
    if (next.date) params.set("date", next.date);
    router.push(params.size ? `${pathname}?${params}` : pathname);
  };
  return (
    <HStack gap={4} vAlign="end" wrap="wrap">
      <Selector label="Status" options={STATUS_OPTIONS} value={status ?? "all"} onChange={(value: string) => apply({ status: value, date })} />
      <DateInput label="Date" value={date as ISODateString | undefined} onChange={(value) => apply({ status, date: value })} />
      {status || date ? <Button variant="ghost" label="Clear filters" onClick={() => apply({})} /> : null}
    </HStack>
  );
}
