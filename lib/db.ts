import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;

const APPOINTMENT_COLUMNS = `
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  technician_id INTEGER REFERENCES technicians(id),
  date TEXT NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('08-10', '10-12', '12-14', '14-16')),
  address TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('booked', 'confirmed', 'completed', 'cancelled')),
  hold_expires_at TEXT,
  base_price_cents INTEGER NOT NULL,
  premium_cents INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  payment_key TEXT,
  stripe_payment_intent_id TEXT UNIQUE,
  payment_status TEXT,
  last_payment_error TEXT,
  needs_attention INTEGER NOT NULL DEFAULT 0 CHECK (needs_attention IN (0, 1)),
  paid_at TEXT,
  created_at TEXT NOT NULL
`;

const APPOINTMENT_INDEXES = `
CREATE INDEX IF NOT EXISTS appointments_slot ON appointments (date, slot);
CREATE INDEX IF NOT EXISTS appointments_customer ON appointments (customer_id);
`;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'admin')),
  name TEXT NOT NULL,
  stripe_customer_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  duration_minutes INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS technicians (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS technician_services (
  technician_id INTEGER NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  PRIMARY KEY (technician_id, service_id)
);

CREATE TABLE IF NOT EXISTS appointments (${APPOINTMENT_COLUMNS});
${APPOINTMENT_INDEXES}`;

/** Adds columns introduced after a database was first created. */
function migrate(db: Db) {
  const columns = (db.prepare("PRAGMA table_info(appointments)").all() as { name: string }[]).map((c) => c.name);
  if (!columns.includes("payment_key")) db.exec("ALTER TABLE appointments ADD COLUMN payment_key TEXT");
  migrateToBookedStatus(db);
}

/**
 * Databases created before the booked status still have the old status
 * CHECK, which SQLite can't alter in place, so the table is rebuilt once.
 * Pending bookings that still held a slot (or had a payment started) become
 * booked; abandoned ones become cancelled, since their slot was released.
 */
function migrateToBookedStatus(db: Db) {
  const table = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'appointments'").get() as
    | { sql: string }
    | undefined;
  if (!table?.sql.includes("pending_payment")) return;

  const columns = (db.prepare("PRAGMA table_info(appointments)").all() as { name: string }[]).map((c) => c.name);
  const copied = columns.filter((c) => c !== "status").join(", ");
  // foreign_keys can only be changed outside a transaction.
  db.exec("PRAGMA foreign_keys = OFF");
  try {
    transaction(db, () => {
      db.exec(`CREATE TABLE appointments_new (${APPOINTMENT_COLUMNS})`);
      db.prepare(
        `INSERT INTO appointments_new (${copied}, status)
         SELECT ${copied},
           CASE
             WHEN status != 'pending_payment' THEN status
             WHEN stripe_payment_intent_id IS NOT NULL OR hold_expires_at > :now THEN 'booked'
             ELSE 'cancelled'
           END
         FROM appointments`,
      ).run({ now: new Date().toISOString() });
      db.exec("DROP TABLE appointments");
      db.exec("ALTER TABLE appointments_new RENAME TO appointments");
      db.exec(APPOINTMENT_INDEXES);
    });
  } finally {
    db.exec("PRAGMA foreign_keys = ON");
  }
}

/** Opens (and if needed creates) the database and applies the schema. */
export function createDb(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON");
  if (path !== ":memory:") db.exec("PRAGMA journal_mode = WAL");
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

const globalForDb = globalThis as unknown as { arborForgeDb?: Db };

/** The app's shared database. Kept on globalThis so dev hot reloads reuse it. */
export function getDb(): Db {
  if (!globalForDb.arborForgeDb) {
    globalForDb.arborForgeDb = createDb(process.env.DATABASE_PATH || "data/arborforge.db");
  }
  return globalForDb.arborForgeDb;
}

/** Runs `fn` in a write transaction, rolling back if it throws. */
export function transaction<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
