import type { Db, DbConnection } from "@/lib/db";
import { ValidationError } from "@/lib/services";

export type Technician = {
  id: number;
  name: string;
  email: string;
  phone: string;
  active: boolean;
  serviceIds: number[];
};

export type TechnicianInput = { name: string; email: string; phone: string; serviceIds: number[] };

type TechnicianRow = { id: number; name: string; email: string; phone: string; active: number };

async function serviceIdsFor(db: DbConnection, technicianId: number): Promise<number[]> {
  const rows = await db.prepare("SELECT service_id FROM technician_services WHERE technician_id = ? ORDER BY service_id")
    .all<{ service_id: number }>(technicianId);
  return rows.map((r) => r.service_id);
}

const toTechnician = async (db: DbConnection, r: TechnicianRow): Promise<Technician> => ({
  id: r.id,
  name: r.name,
  email: r.email,
  phone: r.phone,
  active: r.active === 1,
  serviceIds: await serviceIdsFor(db, r.id),
});

function validate(input: TechnicianInput): TechnicianInput {
  const name = input.name.trim();
  if (!name) throw new ValidationError("Name is required");
  return { name, email: input.email.trim(), phone: input.phone.trim(), serviceIds: [...new Set(input.serviceIds)].sort((a, b) => a - b) };
}

async function setQualifications(db: DbConnection, technicianId: number, serviceIds: number[]) {
  await db.prepare("DELETE FROM technician_services WHERE technician_id = ?").run(technicianId);
  const insert = db.prepare("INSERT INTO technician_services (technician_id, service_id) VALUES (?, ?)");
  for (const serviceId of serviceIds) await insert.run(technicianId, serviceId);
}

export async function listTechnicians(db: DbConnection): Promise<Technician[]> {
  const rows = await db.prepare("SELECT * FROM technicians ORDER BY name").all<TechnicianRow>();
  return Promise.all(rows.map((r) => toTechnician(db, r)));
}

export async function getTechnician(db: DbConnection, id: number): Promise<Technician | null> {
  const row = await db.prepare("SELECT * FROM technicians WHERE id = ?").get<TechnicianRow>(id);
  return row ? toTechnician(db, row) : null;
}

export async function createTechnician(db: Db, input: TechnicianInput): Promise<Technician> {
  const t = validate(input);
  const id = await db.transaction(async (tx) => {
    const { lastInsertRowid } = await tx.prepare("INSERT INTO technicians (name, email, phone) VALUES (?, ?, ?)").run(t.name, t.email, t.phone);
    await setQualifications(tx, Number(lastInsertRowid), t.serviceIds);
    return Number(lastInsertRowid);
  });
  return (await getTechnician(db, id))!;
}

export async function updateTechnician(db: Db, id: number, input: TechnicianInput): Promise<Technician> {
  const t = validate(input);
  await db.transaction(async (tx) => {
    await tx.prepare("UPDATE technicians SET name = ?, email = ?, phone = ? WHERE id = ?").run(t.name, t.email, t.phone, id);
    await setQualifications(tx, id, t.serviceIds);
  });
  const updated = await getTechnician(db, id);
  if (!updated) throw new ValidationError("Technician not found");
  return updated;
}

export async function setTechnicianActive(db: DbConnection, id: number, active: boolean): Promise<void> {
  await db.prepare("UPDATE technicians SET active = ? WHERE id = ?").run(active ? 1 : 0, id);
}
