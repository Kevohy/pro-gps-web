import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { pool } from "./db.ts";

const dir = fileURLToPath(new URL("../migrations/", import.meta.url));

/** Applies new .sql files in order, once each. Safe to run from several containers at once. */
export async function migrate(log = console.log) {
  // MIGRATION_DATABASE_URL: an owner account that may change tables. The running API can then
  // use DATABASE_URL with a limited account that cannot drop or alter anything (docs/db-roles.sql).
  const owner = process.env.MIGRATION_DATABASE_URL ? new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL, max: 1, application_name: "protrack-migrate" }) : null;
  const c = await (owner ?? pool).connect();
  try {
    await c.query("select pg_advisory_lock(727001)");
    await c.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
    const done = new Set((await c.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name));
    const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
    for (const f of files) {
      if (done.has(f)) continue;
      const sql = await readFile(dir + f, "utf8");
      await c.query("begin");
      try {
        await c.query(sql);
        await c.query("insert into schema_migrations (name) values ($1)", [f]);
        await c.query("commit");
        log(`[migrate] Applied ${f}`);
      } catch (e) {
        await c.query("rollback");
        throw e;
      }
    }
  } finally {
    await c.query("select pg_advisory_unlock(727001)").catch(() => {});
    c.release();
    await owner?.end();
  }
}
