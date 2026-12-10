"use client";

import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { HStack } from "@astryxdesign/core/HStack";
import { MultiSelector } from "@astryxdesign/core/MultiSelector";
import { Switch } from "@astryxdesign/core/Switch";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useActionState, useEffect, useState } from "react";
import { saveTechnician, toggleTechnician, type SaveState } from "@/app/admin/technicians/actions";
import type { Service } from "@/lib/services";
import type { Technician } from "@/lib/technicians";

interface TechnicianRow extends Record<string, unknown> {
  id: number;
  technician: Technician;
}

type Option = { value: string; label: string };

function TechnicianForm({ technician, serviceOptions, onDone }: { technician: Technician | null; serviceOptions: Option[]; onDone: () => void }) {
  const [name, setName] = useState(technician?.name ?? "");
  const [email, setEmail] = useState(technician?.email ?? "");
  const [phone, setPhone] = useState(technician?.phone ?? "");
  const [serviceIds, setServiceIds] = useState<string[]>(technician?.serviceIds.map(String) ?? []);
  const [state, formAction, pending] = useActionState((prev: SaveState, form: FormData) => {
    form.set("id", String(technician?.id ?? ""));
    form.set("name", name);
    form.set("email", email);
    form.set("phone", phone);
    for (const id of serviceIds) form.append("serviceIds", id);
    return saveTechnician(prev, form);
  }, {});
  useEffect(() => {
    if (state.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={formAction}>
      <VStack gap={4}>
        <FormLayout defaultOptionality="required">
          <TextInput label="Name" value={name} onChange={setName} />
          <TextInput label="Email" type="email" value={email} onChange={setEmail} isOptional />
          <TextInput label="Phone" type="tel" value={phone} onChange={setPhone} isOptional />
          <MultiSelector label="Qualified services" options={serviceOptions} value={serviceIds} onChange={setServiceIds} triggerDisplay="labels" isOptional />
        </FormLayout>
        {state.error ? <Banner status="error" title={state.error} /> : null}
        <HStack gap={3} hAlign="end">
          <Button variant="ghost" label="Cancel" onClick={onDone} />
          <Button type="submit" variant="primary" label="Save technician" isLoading={pending} />
        </HStack>
      </VStack>
    </form>
  );
}

export function TechniciansAdmin({ technicians, services }: { technicians: Technician[]; services: Service[] }) {
  const [editing, setEditing] = useState<Technician | "new" | null>(null);
  const close = () => setEditing(null);
  const serviceName = new Map(services.map((s) => [s.id, s.name]));
  const serviceOptions = services.map((s) => ({ value: String(s.id), label: s.name }));
  const columns: TableColumn<TechnicianRow>[] = [
    { key: "name", header: "Name", renderCell: (r) => <Text>{r.technician.name}</Text> },
    { key: "email", header: "Email", renderCell: (r) => <Text>{r.technician.email || "—"}</Text> },
    { key: "phone", header: "Phone", renderCell: (r) => <Text>{r.technician.phone || "—"}</Text> },
    {
      key: "services",
      header: "Qualified services",
      renderCell: (r) => <Text>{r.technician.serviceIds.map((id) => serviceName.get(id)).filter(Boolean).join(", ") || "—"}</Text>,
    },
    {
      key: "active",
      header: "Active",
      renderCell: (r) => (
        <Switch label="Active" isLabelHidden value={r.technician.active} changeAction={(on) => toggleTechnician(r.technician.id, on)} />
      ),
    },
    { key: "id", header: "", renderCell: (r) => <Button size="sm" variant="secondary" label="Edit" onClick={() => setEditing(r.technician)} /> },
  ];
  return (
    <VStack gap={4}>
      <HStack hAlign="end">
        <Button variant="primary" label="New technician" onClick={() => setEditing("new")} />
      </HStack>
      <Table data={technicians.map((t) => ({ id: t.id, technician: t }))} columns={columns} idKey="id" />
      <Dialog isOpen={editing !== null} onOpenChange={(open) => !open && close()} purpose="form" width={520}>
        <VStack gap={4}>
          <DialogHeader title={editing === "new" ? "New technician" : "Edit technician"} onOpenChange={(open) => !open && close()} />
          {editing !== null ? (
            <TechnicianForm key={editing === "new" ? "new" : editing.id} technician={editing === "new" ? null : editing} serviceOptions={serviceOptions} onDone={close} />
          ) : null}
        </VStack>
      </Dialog>
    </VStack>
  );
}
