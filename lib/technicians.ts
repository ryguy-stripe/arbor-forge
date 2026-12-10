import { transaction, type Db } from "@/lib/db";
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

function serviceIdsFor(db: Db, technicianId: number): number[] {
  return (
    db.prepare("SELECT service_id FROM technician_services WHERE technician_id = ? ORDER BY service_id").all(technicianId) as {
      service_id: number;
    }[]
  ).map((r) => r.service_id);
}

const toTechnician = (db: Db, r: TechnicianRow): Technician => ({
  id: r.id,
  name: r.name,
  email: r.email,
  phone: r.phone,
  active: r.active === 1,
  serviceIds: serviceIdsFor(db, r.id),
});

function validate(input: TechnicianInput): TechnicianInput {
  const name = input.name.trim();
  if (!name) throw new ValidationError("Name is required");
  return { name, email: input.email.trim(), phone: input.phone.trim(), serviceIds: [...new Set(input.serviceIds)].sort((a, b) => a - b) };
}

function setQualifications(db: Db, technicianId: number, serviceIds: number[]) {
  db.prepare("DELETE FROM technician_services WHERE technician_id = ?").run(technicianId);
  const insert = db.prepare("INSERT INTO technician_services (technician_id, service_id) VALUES (?, ?)");
  for (const serviceId of serviceIds) insert.run(technicianId, serviceId);
}

export function listTechnicians(db: Db): Technician[] {
  return (db.prepare("SELECT * FROM technicians ORDER BY name").all() as TechnicianRow[]).map((r) => toTechnician(db, r));
}

export function getTechnician(db: Db, id: number): Technician | null {
  const row = db.prepare("SELECT * FROM technicians WHERE id = ?").get(id) as TechnicianRow | undefined;
  return row ? toTechnician(db, row) : null;
}

export function createTechnician(db: Db, input: TechnicianInput): Technician {
  const t = validate(input);
  const id = transaction(db, () => {
    const { lastInsertRowid } = db.prepare("INSERT INTO technicians (name, email, phone) VALUES (?, ?, ?)").run(t.name, t.email, t.phone);
    setQualifications(db, Number(lastInsertRowid), t.serviceIds);
    return Number(lastInsertRowid);
  });
  return getTechnician(db, id)!;
}

export function updateTechnician(db: Db, id: number, input: TechnicianInput): Technician {
  const t = validate(input);
  transaction(db, () => {
    db.prepare("UPDATE technicians SET name = ?, email = ?, phone = ? WHERE id = ?").run(t.name, t.email, t.phone, id);
    setQualifications(db, id, t.serviceIds);
  });
  const updated = getTechnician(db, id);
  if (!updated) throw new ValidationError("Technician not found");
  return updated;
}

export function setTechnicianActive(db: Db, id: number, active: boolean): void {
  db.prepare("UPDATE technicians SET active = ? WHERE id = ?").run(active ? 1 : 0, id);
}
