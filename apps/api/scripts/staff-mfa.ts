// Turns two-step sign-in (authenticator app) on or off for a staff account.
//   node scripts/staff-mfa.ts --email you@protrackgps.co.ke --enable
//   node scripts/staff-mfa.ts --email you@protrackgps.co.ke --disable
// "--enable" prints a setup key and link ONCE. Scan or type it into the person's
// authenticator app in front of them; do not send it by email or chat.
// Either way, that person's open sessions are signed out.
import { disableMfa, enableMfa } from "../src/auth.ts";
import { pool } from "../src/db.ts";
import { migrate } from "../src/migrate.ts";

const i = process.argv.indexOf("--email");
const email = i > 0 ? process.argv[i + 1] : undefined;
const enable = process.argv.includes("--enable");
const disable = process.argv.includes("--disable");
if (!email || enable === disable) {
  console.error("Usage: --email you@example.com --enable | --disable");
  process.exit(1);
}
try {
  await migrate(() => {});
  if (enable) {
    const r = await enableMfa(email);
    console.log(`Two-step sign-in is ON for ${email}. Add this to their authenticator app now (shown once):`);
    console.log(`  Setup key: ${r.secret}`);
    console.log(`  Link:      ${r.uri}`);
  } else {
    await disableMfa(email);
    console.log(`Two-step sign-in is OFF for ${email}.`);
  }
} catch (e) {
  console.error(`Could not change two-step sign-in: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
