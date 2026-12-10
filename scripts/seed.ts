import { existsSync } from "node:fs";
import { getDb } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;
if (!adminEmail || !adminPassword) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env.local first (see .env.example).");
  process.exit(1);
}

async function main(email: string, password: string) {
  const db = getDb();
  await seedDatabase(db, { adminEmail: email, adminPassword: password });
  const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
  console.log(
    `admin: ${(db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get() as { n: number }).n}, ` +
    `services: ${count("services")}, technicians: ${count("technicians")}`,
);
}

main(adminEmail, adminPassword).catch((error) => {
  console.error(error);
  process.exit(1);
});
