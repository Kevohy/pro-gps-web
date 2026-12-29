import "./setup.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { after, before, describe, test } from "node:test";
import { hashPassword } from "../src/auth.ts";
import { parseFlag } from "../src/config.ts";
import { closeEvents } from "../src/events.ts";
import { migrate } from "../src/migrate.ts";
import { pool, resetDb, STAFF } from "./helpers.ts";

/*
 * Regression tests for the PR #4 review:
 *  1. Migration 006 could be recorded as applied without the one-administrator index.
 *     Migration 007 must create it, or stop with clear steps and run again once fixed.
 *  2. MFA_REQUIRED=true used to turn two-step sign-in OFF. Settings are now parsed strictly.
 */

const M006 = "006_single_admin.sql";
const M007 = "007_single_admin_enforce.sql";
const quiet = () => {};

const indexExists = async () => (await pool.query("select 1 from pg_indexes where indexname = 'staff_users_one_admin'")).rowCount === 1;
const recorded = async (name: string) => (await pool.query("select 1 from schema_migrations where name = $1", [name])).rowCount === 1;
const staffFingerprint = async () =>
  (await pool.query("select md5(string_agg(id::text || email || role || active::text, ',' order by id)) f, count(*)::int n from staff_users")).rows[0];

/** Puts the database back to "006 ran, did not add the index, 007 not applied yet". */
async function as006LeftIt() {
  await pool.query("drop index if exists staff_users_one_admin");
  await pool.query("delete from schema_migrations where name = $1", [M007]);
  assert.equal(await recorded(M006), true);
}
async function addAdmin(email: string) {
  await pool.query("insert into staff_users (email, name, role, password_hash, active) values ($1, 'Extra Admin', 'super_admin', $2, true)", [
    email,
    await hashPassword("not-used-anywhere-2026"),
  ]);
}

before(resetDb);
after(async () => {
  await resetDb();
  await closeEvents();
  await pool.end();
});

describe("one-administrator index (migration 007)", () => {
  test("a fresh database gets the index and records both migrations", async () => {
    assert.equal(await indexExists(), true);
    assert.equal(await recorded(M006), true);
    assert.equal(await recorded(M007), true);
  });

  test("one active administrator, 006 recorded without the index: 007 creates it", async () => {
    await as006LeftIt();
    await migrate(quiet);
    assert.equal(await indexExists(), true);
    assert.equal(await recorded(M007), true);
  });

  test("zero active administrators: 007 creates the index and changes no account", async () => {
    await as006LeftIt();
    await pool.query("update staff_users set active = false where email = $1", [STAFF.owner.email]);
    const before = await staffFingerprint();
    await migrate(quiet);
    assert.equal(await indexExists(), true);
    assert.equal(await recorded(M007), true);
    assert.deepEqual(await staffFingerprint(), before);
    await pool.query("update staff_users set active = true where email = $1", [STAFF.owner.email]);
  });

  test("several active administrators: 007 stops with clear steps, changes nothing, and completes after the fix", async () => {
    await as006LeftIt();
    await addAdmin("extra-admin@test.protrack.test");
    const before = await staffFingerprint();

    await assert.rejects(migrate(quiet), (e: Error) => {
      assert.match(e.message, /2 active super_admin accounts/);
      assert.match(e.message, new RegExp(STAFF.owner.email.replace(/[.]/g, "\\.")));
      assert.match(e.message, /extra-admin@test\.protrack\.test/);
      assert.match(e.message, /update staff_users set active = false where email = '<email>'/);
      assert.match(e.message, /Nothing is deleted/);
      return true;
    });
    // Rolled back and not recorded, so it runs again next time. No account was touched.
    assert.equal(await recorded(M007), false);
    assert.equal(await indexExists(), false);
    assert.deepEqual(await staffFingerprint(), before);

    // Running again without fixing it still stops (it is not skipped).
    await assert.rejects(migrate(quiet), /active super_admin accounts/);

    // The administrator resolves it by hand; the record stays.
    await pool.query("update staff_users set active = false where email = 'extra-admin@test.protrack.test'");
    await migrate(quiet);
    assert.equal(await indexExists(), true);
    assert.equal(await recorded(M007), true);
    assert.equal((await pool.query("select count(*)::int n from staff_users where email = 'extra-admin@test.protrack.test'")).rows[0].n, 1);
    await assert.rejects(pool.query("update staff_users set active = true where email = 'extra-admin@test.protrack.test'"), /staff_users_one_admin/);
  });

  test("a database that had several administrators before 006: 006 is recorded, 007 stops, then completes", async () => {
    await as006LeftIt();
    await pool.query("delete from schema_migrations where name = $1", [M006]);
    await pool.query("update staff_users set active = true where email = 'extra-admin@test.protrack.test'");

    await assert.rejects(migrate(quiet), /2 active super_admin accounts/);
    assert.equal(await recorded(M006), true, "006 still records itself without the index (the reported gap)");
    assert.equal(await recorded(M007), false);
    assert.equal(await indexExists(), false);

    await pool.query("update staff_users set active = false where email = 'extra-admin@test.protrack.test'");
    await migrate(quiet);
    assert.equal(await indexExists(), true);
    assert.equal(await recorded(M007), true);
  });
});

/** Loads the settings in a fresh process, as the API does when it starts. */
function settings(env: Record<string, string | undefined>) {
  const configUrl = new URL("../src/config.ts", import.meta.url).href;
  const r = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `const m = await import(${JSON.stringify(configUrl)}); console.log(JSON.stringify({ mfa: m.config.mfaRequired, problems: m.configProblems() }));`],
    { env: { ...process.env, MFA_REQUIRED: undefined, ...env }, encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim()) as { mfa: boolean; problems: string[] };
}
const mfaProblem = (p: string[]) => p.some((x) => x.startsWith("MFA_REQUIRED"));

describe("MFA_REQUIRED setting", () => {
  test("parseFlag accepts 1/true/0/false in any case, uses the default when empty, flags anything else", () => {
    for (const v of ["1", "true", "TRUE", " True "]) assert.deepEqual(parseFlag(v, false), { value: true, valid: true }, v);
    for (const v of ["0", "false", "FALSE", " False "]) assert.deepEqual(parseFlag(v, true), { value: false, valid: true }, v);
    assert.deepEqual(parseFlag(undefined, true), { value: true, valid: true });
    assert.deepEqual(parseFlag("", false), { value: false, valid: true });
    assert.deepEqual(parseFlag("  ", true), { value: true, valid: true });
    for (const v of ["yes", "no", "on", "2", "truee", "enabled", "-1"]) assert.equal(parseFlag(v, true).valid, false, v);
  });

  test("MFA_REQUIRED=true turns it ON (the reported bug)", () => {
    assert.deepEqual(settings({ MFA_REQUIRED: "true" }), { mfa: true, problems: [] });
    assert.deepEqual(settings({ MFA_REQUIRED: "1" }), { mfa: true, problems: [] });
  });

  test("0 and false turn it off", () => {
    assert.deepEqual(settings({ MFA_REQUIRED: "false" }), { mfa: false, problems: [] });
    assert.deepEqual(settings({ MFA_REQUIRED: "0" }), { mfa: false, problems: [] });
  });

  test("empty means on in production, off in development", () => {
    const prod = settings({ NODE_ENV: "production", MFA_REQUIRED: "" });
    assert.equal(prod.mfa, true);
    assert.equal(mfaProblem(prod.problems), false);
    assert.equal(settings({ NODE_ENV: "production" }).mfa, true);
    assert.equal(settings({ NODE_ENV: "development", MFA_REQUIRED: "" }).mfa, false);
  });

  test("an invalid value is reported, keeps two-step sign-in ON, and stops the API from starting", () => {
    for (const v of ["yes", "2", "off"]) {
      const s = settings({ MFA_REQUIRED: v, NODE_ENV: "development" });
      assert.equal(s.mfa, true, `${v} fails closed`);
      assert.ok(mfaProblem(s.problems), `${v} is reported`);
    }
    const main = fileURLToPath(new URL("../src/main.ts", import.meta.url));
    const r = spawnSync(process.execPath, [main], { env: { ...process.env, MFA_REQUIRED: "yes", RUN_MIGRATIONS: "0" }, encoding: "utf8", timeout: 20000 });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Cannot start: .*MFA_REQUIRED must be 1, true, 0 or false/);
  });
});
