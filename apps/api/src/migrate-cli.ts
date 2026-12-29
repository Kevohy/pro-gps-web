import { migrate } from "./migrate.ts";
import { pool } from "./db.ts";

try {
  await migrate();
  console.log("[migrate] Database is up to date");
} catch (e) {
  console.error(`[migrate] Failed: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
