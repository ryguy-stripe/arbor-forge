import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createClient, type Client, type Transaction } from "@libsql/client/web";

type SqlValue = string | number | bigint | null;

export type DbConnection = {
  prepare(sql: string): {
    get<T = Record<string, unknown>>(...args: SqlValue[]): Promise<T | undefined>;
    all<T = Record<string, unknown>>(...args: SqlValue[]): Promise<T[]>;
    run(...args: SqlValue[]): Promise<{ changes: number | bigint; lastInsertRowid?: number | bigint }>;
  };
};

export type Db = DbConnection & {
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (connection: DbConnection) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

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
function migrate(db: DatabaseSync) {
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
function migrateToBookedStatus(db: DatabaseSync) {
  const table = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'appointments'").get() as
    | { sql: string }
    | undefined;
  if (!table?.sql.includes("pending_payment")) return;

  const columns = (db.prepare("PRAGMA table_info(appointments)").all() as { name: string }[]).map((c) => c.name);
  const copied = columns.filter((c) => c !== "status").join(", ");
  // foreign_keys can only be changed outside a transaction.
  db.exec("PRAGMA foreign_keys = OFF");
  try {
    db.exec("BEGIN IMMEDIATE");
    try {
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
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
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

  // A transaction spans awaits with the shared interface. Queue other local
  // requests so they can't accidentally run on the connection mid-transaction.
  let pending = Promise.resolve();
  const enqueue = <T>(fn: () => T | Promise<T>): Promise<T> => {
    const result = pending.then(fn);
    pending = result.then(() => undefined, () => undefined);
    return result;
  };
  const tx = sqliteConnection(db, async (fn) => fn());
  return {
    ...sqliteConnection(db, enqueue),
    exec: (sql) => enqueue(() => db.exec(sql)),
    close: () => enqueue(() => db.close()),
    transaction: (fn) => enqueue(async () => {
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = await fn(tx);
        db.exec("COMMIT");
        return result;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }),
  };
}

function sqliteConnection(db: DatabaseSync, schedule: <T>(fn: () => T) => Promise<T>): DbConnection {
  return {
    prepare(sql) {
      return {
        get: <T>(...args: SqlValue[]) => schedule(() => db.prepare(sql).get(...args) as T | undefined),
        all: <T>(...args: SqlValue[]) => schedule(() => db.prepare(sql).all(...args) as T[]),
        run: (...args) => schedule(() => db.prepare(sql).run(...args)),
      };
    },
  };
}

function tursoConnection(client: Client | Transaction): DbConnection {
  return {
    prepare(sql) {
      const execute = (args: SqlValue[]) => client.execute({ sql, args });
      return {
        get: async <T>(...args: SqlValue[]) => (await execute(args)).rows[0] as T | undefined,
        all: async <T>(...args: SqlValue[]) => (await execute(args)).rows as T[],
        run: async (...args) => {
          const result = await execute(args);
          return { changes: result.rowsAffected, lastInsertRowid: result.lastInsertRowid };
        },
      };
    },
  };
}

export function createTursoDb(url: string, authToken: string): Db {
  const client = createClient({ url, authToken });
  return {
    ...tursoConnection(client),
    exec: (sql) => client.executeMultiple(sql),
    close: async () => client.close(),
    async transaction(fn) {
      const tx = await client.transaction("write");
      try {
        const result = await fn(tursoConnection(tx));
        await tx.commit();
        return result;
      } catch (error) {
        if (!tx.closed) await tx.rollback().catch(() => undefined);
        throw error;
      } finally {
        tx.close();
      }
    },
  };
}

/** Apply the current schema once before a new remote database is used. */
export function initializeDatabase(db: Db): Promise<void> {
  return db.exec(SCHEMA);
}

const globalForDb = globalThis as unknown as { arborForgeDb?: Db };

/** The app's shared database. Kept on globalThis so dev hot reloads reuse it. */
export function getDb(): Db {
  if (!globalForDb.arborForgeDb) {
    const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: token } = process.env;
    if ((url || token || process.env.VERCEL === "1") && (!url || !token)) {
      throw new Error("Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN to connect Arbor Forge to Turso.");
    }
    globalForDb.arborForgeDb = url && token ? createTursoDb(url, token) : createDb(process.env.DATABASE_PATH || "data/arborforge.db");
  }
  return globalForDb.arborForgeDb;
}
