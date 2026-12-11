import type { DbConnection } from "@/lib/db";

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

export async function listServices(db: DbConnection, { activeOnly }: { activeOnly: boolean }): Promise<Service[]> {
  const sql = `SELECT * FROM services ${activeOnly ? "WHERE active = 1" : ""} ORDER BY id`;
  return (await db.prepare(sql).all<ServiceRow>()).map(toService);
}

export async function getService(db: DbConnection, id: number): Promise<Service | null> {
  const row = await db.prepare("SELECT * FROM services WHERE id = ?").get<ServiceRow>(id);
  return row ? toService(row) : null;
}

export async function createService(db: DbConnection, input: ServiceInput): Promise<Service> {
  const s = validate(input);
  const { lastInsertRowid } = await db
    .prepare("INSERT INTO services (name, description, price_cents, duration_minutes) VALUES (?, ?, ?, ?)")
    .run(s.name, s.description, s.priceCents, s.durationMinutes);
  return (await getService(db, Number(lastInsertRowid)))!;
}

export async function updateService(db: DbConnection, id: number, input: ServiceInput): Promise<Service> {
  const s = validate(input);
  await db.prepare("UPDATE services SET name = ?, description = ?, price_cents = ?, duration_minutes = ? WHERE id = ?").run(
    s.name,
    s.description,
    s.priceCents,
    s.durationMinutes,
    id,
  );
  const updated = await getService(db, id);
  if (!updated) throw new ValidationError("Service not found");
  return updated;
}

export async function setServiceActive(db: DbConnection, id: number, active: boolean): Promise<void> {
  await db.prepare("UPDATE services SET active = ? WHERE id = ?").run(active ? 1 : 0, id);
}
