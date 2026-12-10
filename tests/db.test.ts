import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createDb, transaction } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";

const TABLES = ["users", "sessions", "services", "technicians", "technician_services", "appointments"];

function tableNames(db: ReturnType<typeof createDb>) {
  return (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map(
    (r) => r.name,
  );
}

test("createDb creates every table", () => {
  const db = createDb(":memory:");
  expect(tableNames(db)).toEqual(expect.arrayContaining(TABLES));
});

test("createDb can open the same file twice", () => {
  const file = join(mkdtempSync(join(tmpdir(), "af-")), "test.db");
  createDb(file).close();
  expect(() => createDb(file).close()).not.toThrow();
});

const seedOpts = { adminEmail: "admin@example.com", adminPassword: "admin-password" };

function count(db: ReturnType<typeof createDb>, table: string) {
  return (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}

test("seedDatabase creates the admin, 6 services and 4 technicians", async () => {
  const db = createDb(":memory:");
  await seedDatabase(db, seedOpts);
  expect(db.prepare("SELECT role FROM users").all()).toEqual([{ role: "admin" }]);
  expect(count(db, "services")).toBe(6);
  expect(count(db, "technicians")).toBe(4);
});

test("seedDatabase is idempotent", async () => {
  const db = createDb(":memory:");
  await seedDatabase(db, seedOpts);
  await seedDatabase(db, seedOpts);
  expect(count(db, "users")).toBe(1);
  expect(count(db, "services")).toBe(6);
  expect(count(db, "technicians")).toBe(4);
});

test("Arborist Consultation has exactly one qualified technician", async () => {
  const db = createDb(":memory:");
  await seedDatabase(db, seedOpts);
  const row = db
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
  const uncovered = db
    .prepare(`SELECT id FROM services WHERE id NOT IN (SELECT service_id FROM technician_services)`)
    .all();
  expect(uncovered).toEqual([]);
});

test("an invalid appointment status is rejected", async () => {
  const db = createDb(":memory:");
  await seedDatabase(db, seedOpts);
  expect(() =>
    db
      .prepare(
        `INSERT INTO appointments (customer_id, service_id, technician_id, date, slot, address, status,
           base_price_cents, premium_cents, amount_cents, created_at)
         VALUES (1, 1, 1, '2026-12-07', '10-12', 'x', 'bogus', 100, 0, 100, 'now')`,
      )
      .run(),
  ).toThrow();
});

test("transaction rolls back when the callback throws", () => {
  const db = createDb(":memory:");
  expect(() =>
    transaction(db, () => {
      db.prepare("INSERT INTO services (name, description, price_cents, duration_minutes) VALUES ('X', '', 100, 60)").run();
      throw new Error("boom");
    }),
  ).toThrow("boom");
  expect(count(db, "services")).toBe(0);
});
