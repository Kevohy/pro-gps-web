// The shop pages show prices from the website's catalog; orders are priced from
// the database. This test fails if the two ever disagree.
import "./setup.ts";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { after, before, test } from "node:test";
import { closeEvents } from "../src/events.ts";
import { pool, resetDb } from "./helpers.ts";

const web = fileURLToPath(new URL("../../web/", import.meta.url));
// Lets Node load the website's TypeScript files, which import with the "@/" shortcut.
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@/")) {
      const base = web + spec.slice(2);
      for (const ext of [".ts", ".tsx", "/index.ts"]) if (existsSync(base + ext)) return next(pathToFileURL(base + ext).href, ctx);
    }
    return next(spec, ctx);
  },
});

before(resetDb);
after(async () => { await closeEvents(); await pool.end(); });

test("website prices and options match the database catalog", async () => {
  const { products } = (await import(pathToFileURL(web + "lib/shop/products.ts").href)) as {
    products: { slug: string; price?: number; options?: { id: string; delta: number }[] }[];
  };
  const db = (await pool.query<{ slug: string; price: number }>("select slug, price from products where active")).rows;
  const opts = (await pool.query<{ product_slug: string; option_id: string; price_delta: number }>("select product_slug, option_id, price_delta from product_options")).rows;

  const site = products.map((p) => [p.slug, p.price]).sort();
  const server = db.map((p) => [p.slug, p.price]).sort();
  assert.deepEqual(site, server);

  const siteOpts = products.flatMap((p) => (p.options ?? []).map((o) => [p.slug, o.id, o.delta])).sort();
  const serverOpts = opts.map((o) => [o.product_slug, o.option_id, o.price_delta]).sort();
  assert.deepEqual(siteOpts, serverOpts);
});
