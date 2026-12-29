import pg from "pg";
import { config } from "./config.ts";

// Dates stay as YYYY-MM-DD strings (no time zone shifts); counts become numbers.
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(20, (v) => Number(v));

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: Number(process.env.DATABASE_POOL_MAX || 10),
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000,
  application_name: "protrack-api",
});

pool.on("error", (e) => console.error(`[db] Idle client error: ${(e as { code?: string }).code ?? "unknown"}`));

export type Db = pg.PoolClient | pg.Pool;

export async function q<T extends pg.QueryResultRow = Record<string, unknown>>(db: Db, text: string, values: unknown[] = []): Promise<T[]> {
  const r = await db.query<T>(text, values);
  return r.rows;
}

export async function one<T extends pg.QueryResultRow = Record<string, unknown>>(db: Db, text: string, values: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(db, text, values))[0];
}

/** Runs fn inside one transaction: all of it is saved, or none of it. */
export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("begin");
    const out = await fn(c);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
