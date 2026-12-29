// Development and test data ONLY. Creates the administrator with a development password.
// Refuses to run unless the database is on this computer and its name ends in _dev or _test,
// so it can never touch real business records.
//   npm run seed:dev -w @protrack/api
import { saveAdmin } from "../src/auth.ts";
import { config } from "../src/config.ts";
import { pool } from "../src/db.ts";
import { migrate } from "../src/migrate.ts";

/** Development-only password. Never use it anywhere else. */
export const DEV_PASSWORD = process.env.DEV_SEED_PASSWORD || "protrack-dev-2026";

export const DEV_ADMIN = { email: "owner@dev.protrack.test", name: "Dev Owner" };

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
    await saveAdmin({ ...DEV_ADMIN, password: DEV_PASSWORD });
    console.log(`Seeded the development administrator ${DEV_ADMIN.email} (see scripts/dev-seed.ts).`);
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
