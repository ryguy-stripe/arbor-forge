import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";
import { createDb, type Db } from "@/lib/db";

// The appointments table as it was before the booked status existed.
const LEGACY_APPOINTMENTS = `
CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL, stripe_customer_id TEXT, created_at TEXT NOT NULL DEFAULT '');
CREATE TABLE services (id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL, duration_minutes INTEGER NOT NULL DEFAULT 120, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE technicians (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE appointments (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  technician_id INTEGER REFERENCES technicians(id),
  date TEXT NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('08-10', '10-12', '12-14', '14-16')),
  address TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('pending_payment', 'confirmed', 'completed', 'cancelled')),
  hold_expires_at TEXT,
  base_price_cents INTEGER NOT NULL,
  premium_cents INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  stripe_payment_intent_id TEXT UNIQUE,
  payment_status TEXT,
  last_payment_error TEXT,
  needs_attention INTEGER NOT NULL DEFAULT 0 CHECK (needs_attention IN (0, 1)),
  paid_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX appointments_slot ON appointments (date, slot);
CREATE INDEX appointments_customer ON appointments (customer_id);
INSERT INTO users (id, email, name, password_hash, role) VALUES (1, 'a@example.com', 'A', 'x', 'customer');
INSERT INTO services (id, name, price_cents) VALUES (1, 'Tree Trimming', 35000);
INSERT INTO technicians (id, name) VALUES (1, 'Maya');
`;

const FUTURE = "2999-01-01T00:00:00.000Z";
const PAST = "2000-01-01T00:00:00.000Z";

function legacyDbPath() {
  const path = join(mkdtempSync(join(tmpdir(), "af-migrate-")), "legacy.db");
  const raw = new DatabaseSync(path);
  raw.exec("PRAGMA journal_mode = WAL");
  raw.exec(LEGACY_APPOINTMENTS);
  const insert = raw.prepare(
    `INSERT INTO appointments (id, customer_id, service_id, technician_id, date, slot, address, status, hold_expires_at,
       base_price_cents, premium_cents, amount_cents, stripe_payment_intent_id, created_at)
     VALUES (?, 1, 1, 1, '2026-12-14', '10-12', '1 Cedar Lane', ?, ?, 35000, 0, ?, ?, '2026-12-01')`,
  );
  insert.run(1, "pending_payment", FUTURE, 35001, null); // live hold
  insert.run(2, "pending_payment", PAST, 35002, "pi_started"); // payment started
  insert.run(3, "pending_payment", PAST, 35003, null); // abandoned
  insert.run(4, "confirmed", null, 35004, "pi_paid");
  raw.close();
  return path;
}

const rows = async (db: Db) =>
  await db.prepare("SELECT id, status, amount_cents FROM appointments ORDER BY id").all() as { id: number; status: string; amount_cents: number }[];

test("fresh database accepts booked and rejects pending_payment", async () => {
  const db = createDb(":memory:");
  await db.exec("INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (1, 'a@example.com', 'A', 'x', 'customer', 'now')");
  await db.exec("INSERT INTO services (id, name, description, price_cents, duration_minutes) VALUES (1, 'T', '', 100, 60)");
  const insert = async (status: string) =>
    await db
      .prepare(
        `INSERT INTO appointments (customer_id, service_id, date, slot, address, status, base_price_cents, premium_cents, amount_cents, created_at)
         VALUES (1, 1, '2026-12-14', '10-12', 'x', ?, 100, 0, 100, 'now')`,
      )
      .run(status);
  await expect(insert("booked")).resolves.toBeDefined();
  await expect(insert("pending_payment")).rejects.toThrow();
});

test("legacy pending rows become booked or cancelled", async () => {
  const db = createDb(legacyDbPath());
  expect(await rows(db)).toEqual([
    { id: 1, status: "booked", amount_cents: 35001 },
    { id: 2, status: "booked", amount_cents: 35002 },
    { id: 3, status: "cancelled", amount_cents: 35003 },
    { id: 4, status: "confirmed", amount_cents: 35004 },
  ]);
});

test("migration keeps indexes and foreign keys", async () => {
  const db = createDb(legacyDbPath());
  const indexes = (await db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'appointments'").all() as { name: string }[]).map(
    (i) => i.name,
  );
  expect(indexes).toEqual(expect.arrayContaining(["appointments_slot", "appointments_customer"]));
  expect((await db.prepare("PRAGMA foreign_keys").get() as { foreign_keys: number }).foreign_keys).toBe(1);
  expect(await db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
});

test("migration is idempotent", async () => {
  const path = legacyDbPath();
  const first = createDb(path);
  const before = await rows(first);
  await first.close();
  const second = createDb(path);
  expect(await rows(second)).toEqual(before);
  const sql = (await second.prepare("SELECT sql FROM sqlite_master WHERE name = 'appointments'").get() as { sql: string }).sql;
  expect(sql).not.toContain("pending_payment");
});
