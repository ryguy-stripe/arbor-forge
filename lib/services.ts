import type { Db } from "@/lib/db";

export type Service = {
  id: number;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  active: boolean;
};

export type ServiceInput = { name: string; description: string; priceCents: number; durationMinutes: number };

type ServiceRow = { id: number; name: string; description: string; price_cents: number; duration_minutes: number; active: number };

const toService = (r: ServiceRow): Service => ({
  id: r.id,
  name: r.name,
  description: r.description,
  priceCents: r.price_cents,
  durationMinutes: r.duration_minutes,
  active: r.active === 1,
});

export class ValidationError extends Error {}

function validate(input: ServiceInput): ServiceInput {
  const name = input.name.trim();
  if (!name) throw new ValidationError("Name is required");
  // Stripe's minimum USD charge is $0.50.
  if (!Number.isInteger(input.priceCents) || input.priceCents < 50) throw new ValidationError("Price must be at least $0.50");
  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 30 || input.durationMinutes > 120) {
    throw new ValidationError("Duration must be between 30 and 120 minutes");
  }
  return { ...input, name, description: input.description.trim() };
}

export function listServices(db: Db, { activeOnly }: { activeOnly: boolean }): Service[] {
  const sql = `SELECT * FROM services ${activeOnly ? "WHERE active = 1" : ""} ORDER BY id`;
  return (db.prepare(sql).all() as ServiceRow[]).map(toService);
}

export function getService(db: Db, id: number): Service | null {
  const row = db.prepare("SELECT * FROM services WHERE id = ?").get(id) as ServiceRow | undefined;
  return row ? toService(row) : null;
}

export function createService(db: Db, input: ServiceInput): Service {
  const s = validate(input);
  const { lastInsertRowid } = db
    .prepare("INSERT INTO services (name, description, price_cents, duration_minutes) VALUES (?, ?, ?, ?)")
    .run(s.name, s.description, s.priceCents, s.durationMinutes);
  return getService(db, Number(lastInsertRowid))!;
}

export function updateService(db: Db, id: number, input: ServiceInput): Service {
  const s = validate(input);
  db.prepare("UPDATE services SET name = ?, description = ?, price_cents = ?, duration_minutes = ? WHERE id = ?").run(
    s.name,
    s.description,
    s.priceCents,
    s.durationMinutes,
    id,
  );
  const updated = getService(db, id);
  if (!updated) throw new ValidationError("Service not found");
  return updated;
}

export function setServiceActive(db: Db, id: number, active: boolean): void {
  db.prepare("UPDATE services SET active = ? WHERE id = ?").run(active ? 1 : 0, id);
}
