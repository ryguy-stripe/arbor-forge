import { hashPassword } from "@/lib/auth/password";
import type { Db, DbConnection } from "@/lib/db";

const SERVICES = [
  { name: "Tree Trimming", description: "Crown thinning, raising and deadwood removal to keep trees healthy and clear of structures.", priceCents: 35000, durationMinutes: 120 },
  { name: "Arborist Consultation", description: "A certified arborist walks your property and assesses tree health, risk and care options.", priceCents: 15000, durationMinutes: 60 },
  { name: "Tree Removal", description: "Safe sectional felling and haul-away for dead, hazardous or unwanted trees.", priceCents: 90000, durationMinutes: 120 },
  { name: "Stump Grinding", description: "Grind stumps below grade and backfill with the chips.", priceCents: 25000, durationMinutes: 120 },
  { name: "Hedge Shaping", description: "Formal and natural shaping for hedges and shrub borders.", priceCents: 18000, durationMinutes: 120 },
  { name: "Storm Cleanup", description: "Clear fallen limbs and storm debris, and make damaged trees safe.", priceCents: 45000, durationMinutes: 120 },
];

// Arborist Consultation is deliberately covered by one technician so a full
// slot is easy to demonstrate.
const TECHNICIANS = [
  { name: "Maya Okafor", email: "maya@example.com", phone: "555-0101", services: ["Arborist Consultation", "Tree Trimming", "Tree Removal"] },
  { name: "Ben Lindqvist", email: "ben@example.com", phone: "555-0102", services: ["Tree Trimming", "Hedge Shaping", "Storm Cleanup"] },
  { name: "Rosa Delgado", email: "rosa@example.com", phone: "555-0103", services: ["Tree Removal", "Stump Grinding", "Storm Cleanup"] },
  { name: "Theo Park", email: "theo@example.com", phone: "555-0104", services: ["Stump Grinding", "Hedge Shaping", "Tree Trimming"] },
];

export type SeedOptions = { adminEmail: string; adminPassword: string };

/** Creates the sample catalogue and, if provided, an admin account. Safe to run repeatedly. */
export async function seedDatabase(db: Db, admin?: SeedOptions): Promise<void> {
  const email = admin?.adminEmail.trim().toLowerCase();
  const passwordHash = admin && await hashPassword(admin.adminPassword);
  await db.transaction(async (tx) => {
    if (email && passwordHash) {
      await tx.prepare(
        `INSERT INTO users (email, password_hash, role, name, created_at) VALUES (?, ?, 'admin', 'Arbor Forge Admin', ?)
         ON CONFLICT(email) DO NOTHING`,
      ).run(email, passwordHash, new Date().toISOString());
    }
    await seedCatalog(tx);
  });
}

async function seedCatalog(tx: DbConnection): Promise<void> {
  if (await tx.prepare("SELECT 1 FROM services LIMIT 1").get()) return;

  const serviceIds = new Map<string, number>();
  const insertService = tx.prepare(
    "INSERT INTO services (name, description, price_cents, duration_minutes) VALUES (?, ?, ?, ?)",
  );
  for (const s of SERVICES) {
    const { lastInsertRowid } = await insertService.run(s.name, s.description, s.priceCents, s.durationMinutes);
    serviceIds.set(s.name, Number(lastInsertRowid));
  }

  const insertTech = tx.prepare("INSERT INTO technicians (name, email, phone) VALUES (?, ?, ?)");
  const qualify = tx.prepare("INSERT INTO technician_services (technician_id, service_id) VALUES (?, ?)");
  for (const t of TECHNICIANS) {
    const { lastInsertRowid } = await insertTech.run(t.name, t.email, t.phone);
    for (const name of t.services) await qualify.run(Number(lastInsertRowid), serviceIds.get(name)!);
  }
}
