import { createUser } from "@/lib/auth/users";
import { createDb, type Db } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";

// Seeded ids: services 1 Tree Trimming, 2 Arborist Consultation, 3 Tree Removal,
// 4 Stump Grinding, 5 Hedge Shaping, 6 Storm Cleanup. Technicians 1 Maya (2,1,3),
// 2 Ben (1,5,6), 3 Rosa (3,4,6), 4 Theo (4,5,1).
export const SERVICE = { trimming: 1, consultation: 2, removal: 3, stump: 4, hedge: 5, storm: 6 } as const;
export const NOW = new Date("2026-12-04T12:00:00");
export const MONDAY = "2026-12-07";
export const SATURDAY = "2026-12-05";

export async function seededDb(): Promise<{ db: Db; customerId: number; otherCustomerId: number }> {
  const db = createDb(":memory:");
  await seedDatabase(db, { adminEmail: "admin@example.com", adminPassword: "pw" });
  const make = async (email: string) =>
    (await createUser(db, { email, name: "Customer", passwordHash: "x", role: "customer", stripeCustomerId: `cus_${email}` })).id;
  return { db, customerId: await make("test@example.com"), otherCustomerId: await make("test2@example.com") };
}

export function minutesAfter(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}
