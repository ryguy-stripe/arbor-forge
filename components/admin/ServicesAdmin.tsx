"use client";

import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { HStack } from "@astryxdesign/core/HStack";
import { Switch } from "@astryxdesign/core/Switch";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useActionState, useEffect, useState } from "react";
import { saveService, toggleService, type SaveState } from "@/app/admin/services/actions";
import { formatCents } from "@/lib/pricing";
import type { Service } from "@/lib/services";

interface ServiceRow extends Record<string, unknown> {
  id: number;
  service: Service;
}

function ServiceForm({ service, onDone }: { service: Service | null; onDone: () => void }) {
  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [price, setPrice] = useState(service ? (service.priceCents / 100).toFixed(2) : "");
  const [duration, setDuration] = useState(String(service?.durationMinutes ?? 120));
  const [state, formAction, pending] = useActionState((prev: SaveState, form: FormData) => {
    form.set("id", String(service?.id ?? ""));
    form.set("name", name);
    form.set("description", description);
    form.set("price", price);
    form.set("durationMinutes", duration);
    return saveService(prev, form);
  }, {});
  useEffect(() => {
    if (state.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={formAction}>
      <VStack gap={4}>
        <FormLayout defaultOptionality="required">
          <TextInput label="Name" value={name} onChange={setName} />
          <TextArea label="Description" value={description} onChange={setDescription} isOptional />
          <TextInput label="Price (USD)" value={price} onChange={setPrice} inputMode="decimal" placeholder="275.00" />
          <TextInput label="Duration (minutes)" value={duration} onChange={setDuration} inputMode="numeric" description="30 to 120" />
        </FormLayout>
        {state.error ? <Banner status="error" title={state.error} /> : null}
        <HStack gap={3} hAlign="end">
          <Button variant="ghost" label="Cancel" onClick={onDone} />
          <Button type="submit" variant="primary" label="Save service" isLoading={pending} />
        </HStack>
      </VStack>
    </form>
  );
}

export function ServicesAdmin({ services }: { services: Service[] }) {
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const close = () => setEditing(null);
  const columns: TableColumn<ServiceRow>[] = [
    { key: "name", header: "Name", renderCell: (r) => <Text>{r.service.name}</Text> },
    { key: "price", header: "Price", renderCell: (r) => <Text type="code">{formatCents(r.service.priceCents)}</Text> },
    { key: "duration", header: "Duration", renderCell: (r) => <Text>{r.service.durationMinutes} min</Text> },
    {
      key: "active",
      header: "Active",
      renderCell: (r) => (
        <Switch label="Active" isLabelHidden value={r.service.active} changeAction={(on) => toggleService(r.service.id, on)} />
      ),
    },
    { key: "id", header: "", renderCell: (r) => <Button size="sm" variant="secondary" label="Edit" onClick={() => setEditing(r.service)} /> },
  ];
  return (
    <VStack gap={4}>
      <HStack hAlign="end">
        <Button variant="primary" label="New service" onClick={() => setEditing("new")} />
      </HStack>
      <Table data={services.map((s) => ({ id: s.id, service: s }))} columns={columns} idKey="id" />
      <Dialog isOpen={editing !== null} onOpenChange={(open) => !open && close()} purpose="form" width={520}>
        <VStack gap={4}>
          <DialogHeader title={editing === "new" ? "New service" : "Edit service"} onOpenChange={(open) => !open && close()} />
          {editing !== null ? <ServiceForm key={editing === "new" ? "new" : editing.id} service={editing === "new" ? null : editing} onDone={close} /> : null}
        </VStack>
      </Dialog>
    </VStack>
  );
}
