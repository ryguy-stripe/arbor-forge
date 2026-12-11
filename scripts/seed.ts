import { existsSync } from "node:fs";
import { getDb, initializeDatabase } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (existsSync(".env")) process.loadEnvFile(".env");

const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;
const vercelBuild = process.argv.includes("--vercel-build");
const catalogOnly = process.argv.includes("--catalog-only");
const admin = !catalogOnly && adminEmail && adminPassword ? { adminEmail, adminPassword } : undefined;

if (vercelBuild && (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN)) {
  if (process.env.VERCEL_ENV === "production") {
    console.error("Connect a Turso database to the Vercel Production environment before deploying.");
    process.exit(1);
  }
  console.log("Skipping database initialization for this preview; Turso is not configured.");
  process.exit(0);
}
if (!vercelBuild && !catalogOnly && !admin) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (see .env.example), or pass --catalog-only.");
  process.exit(1);
}

async function main() {
  const db = getDb();
  try {
    await initializeDatabase(db);
    await seedDatabase(db, admin);
    const count = (sql: string) => db.prepare(sql).get<{ n: number }>();
    const [admins, services, technicians] = await Promise.all([
      count("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'"),
      count("SELECT COUNT(*) AS n FROM services"),
      count("SELECT COUNT(*) AS n FROM technicians"),
    ]);
    console.log(`admin: ${admins?.n}, services: ${services?.n}, technicians: ${technicians?.n}`);
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
