import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createDb } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";

const TABLES = ["users", "sessions", "services", "technicians", "technician_services", "appointments"];

async function tableNames(db: ReturnType<typeof createDb>) {
  return (await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map(
    (r) => r.name,
  );
}

test("createDb creates every table", async () => {
  const db = createDb(":memory:");
  expect(await tableNames(db)).toEqual(expect.arrayContaining(TABLES));
});

test("createDb can open the same file twice", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "af-")), "test.db");
  await createDb(file).close();
  await expect(createDb(file).close()).resolves.toBeUndefined();
});

const seedOpts = { adminEmail: "admin@example.com", adminPassword: "admin-password" };

async function count(db: ReturnType<typeof createDb>, table: string) {
  return (await db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}

test("seedDatabase creates the admin, 6 services and 4 technicians", async () => {
  const db = createDb(":memory:");
  await seedDatabase(db, seedOpts);
  expect(await db.prepare("SELECT role FROM users").all()).toEqual([{ role: "admin" }]);
  expect(await count(db, "services")).toBe(6);
  expect(await count(db, "technicians")).toBe(4);
});

test("seedDatabase is idempotent", async () => {
  const db = createDb(":memory:");
  await seedDatabase(db, seedOpts);
  await seedDatabase(db, seedOpts);
  expect(await count(db, "users")).toBe(1);
  expect(await count(db, "services")).toBe(6);
  expect(await count(db, "technicians")).toBe(4);
});

test("Arborist Consultation has exactly one qualified technician", async () => {
  const db = createDb(":memory:");
  await seedDatabase(db, seedOpts);
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM technician_services ts JOIN services s ON s.id = ts.service_id
       WHERE s.name = 'Arborist Consultation'`,
    )
    .get() as { n: number };
  expect(row.n).toBe(1);
});

test("every seeded service has a qualified technician", async () => {
  const db = createDb(":memory:");
  await seedDatabase(db, seedOpts);
  const uncovered = await db
    .prepare(`SELECT id FROM services WHERE id NOT IN (SELECT service_id FROM technician_services)`)
    .all();
  expect(uncovered).toEqual([]);
});

test("an invalid appointment status is rejected", async () => {
  const db = createDb(":memory:");
  await seedDatabase(db, seedOpts);
  await expect(
    db
      .prepare(
        `INSERT INTO appointments (customer_id, service_id, technician_id, date, slot, address, status,
           base_price_cents, premium_cents, amount_cents, created_at)
         VALUES (1, 1, 1, '2026-12-07', '10-12', 'x', 'bogus', 100, 0, 100, 'now')`,
      )
      .run(),
  ).rejects.toThrow();
});

test("transaction rolls back when the callback throws", async () => {
  const db = createDb(":memory:");
  await expect(
    db.transaction(async (tx) => {
      await tx.prepare("INSERT INTO services (name, description, price_cents, duration_minutes) VALUES ('X', '', 100, 60)").run();
      throw new Error("boom");
    }),
  ).rejects.toThrow("boom");
  expect(await count(db, "services")).toBe(0);
});
