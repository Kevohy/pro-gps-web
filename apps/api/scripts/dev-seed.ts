// Development and test data ONLY. Creates staff accounts with a shared development password.
// Refuses to run unless the database is on this computer and its name ends in _dev or _test,
// so it can never touch real business records.
//   npm run seed:dev -w @protrack/api
import { createStaff } from "../src/auth.ts";
import { config } from "../src/config.ts";
import { pool } from "../src/db.ts";
import { migrate } from "../src/migrate.ts";

/** Development-only password. Never use it anywhere else. */
export const DEV_PASSWORD = process.env.DEV_SEED_PASSWORD || "protrack-dev-2026";

export const DEV_STAFF = [
  { email: "owner@dev.protrack.test", name: "Dev Owner", role: "super_admin" },
  { email: "sales@dev.protrack.test", name: "Dev Sales", role: "sales_admin" },
  { email: "finance@dev.protrack.test", name: "Dev Finance", role: "finance" },
  { email: "support@dev.protrack.test", name: "Dev Support", role: "support" },
  { email: "tech1@dev.protrack.test", name: "Test Technician One", role: "technician" },
  { email: "tech2@dev.protrack.test", name: "Test Technician Two", role: "technician" },
];

export function assertDevDatabase() {
  const u = new URL(config.databaseUrl);
  const db = u.pathname.slice(1);
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(u.hostname);
  if (config.isProd || !local || !/_(dev|test)$/.test(db)) {
    throw new Error("Refusing to seed: only a local database whose name ends in _dev or _test may hold development data.");
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` || process.argv[1]?.endsWith("dev-seed.ts")) {
  try {
    assertDevDatabase();
    await migrate();
    for (const s of DEV_STAFF) await createStaff({ ...s, password: DEV_PASSWORD });
    console.log(`Seeded ${DEV_STAFF.length} development staff accounts (see scripts/dev-seed.ts).`);
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
