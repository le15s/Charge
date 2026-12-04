// Puts a backup made by db:backup back into a database. It ONLY ADDS rows that are missing ("insert or ignore"): it never changes or deletes a row that is already there.
// Local:   npm run db:restore -- backups/charge-....json
// Online:  npm run db:restore:prod -- backups/charge-....json
// Use it on an empty database (a new Turso database after a mishap) or on the same one: running it twice does nothing the second time.
import { createClient } from "@libsql/client";
import { mkdirSync, readFileSync } from "node:fs";
import { ensureSchema } from "../src/db/ensure-schema.mjs";
import { buildSchemaSql } from "./schema-sql.mjs";

const online = process.argv.includes("--online");
const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!file) { console.error("Say which backup: npm run db:restore -- backups/charge-....json"); process.exit(1); }
const url = process.env.DATABASE_URL || (online ? "" : "file:./data/local.db");
if (online && (!url || url.startsWith("file:"))) { console.error("DATABASE_URL in .env.production is missing or points to a file."); process.exit(1); }
if (url.startsWith("file:")) mkdirSync("data", { recursive: true });

const dump = JSON.parse(readFileSync(file, "utf8"));
if (dump.app !== "Charge" || !dump.tables) { console.error("This does not look like a Charge backup."); process.exit(1); }
const dec = (v) => (v && typeof v === "object" && "$blob" in v ? Buffer.from(v.$blob, "base64") : v);
const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });

try {
  await ensureSchema(client, buildSchemaSql());
  // parents before children, so every row finds the row it points to
  const present = new Set((await client.execute("select name from sqlite_master where type = 'table'")).rows.map((r) => String(r.name)));
  const names = Object.keys(dump.tables).filter((t) => present.has(t));
  const deps = new Map();
  for (const t of names) deps.set(t, new Set((await client.execute(`pragma foreign_key_list(\`${t}\`)`)).rows.map((r) => String(r.table)).filter((p) => p !== t && names.includes(p))));
  const order = [];
  const visit = (t, seen = new Set()) => { if (order.includes(t) || seen.has(t)) return; seen.add(t); for (const p of deps.get(t) ?? []) visit(p, seen); order.push(t); };
  names.forEach((t) => visit(t));
  let added = 0, kept = 0;
  for (const t of order) {
    const rows = dump.tables[t];
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100);
      const res = await client.batch(chunk.map((r) => { const cols = Object.keys(r); return { sql: `insert or ignore into \`${t}\` (${cols.map((c) => `\`${c}\``).join(",")}) values (${cols.map(() => "?").join(",")})`, args: cols.map((c) => dec(r[c])) }; }), "write");
      for (const r of res) { added += r.rowsAffected; }
      kept += chunk.length - res.reduce((a, r) => a + r.rowsAffected, 0);
    }
  }
  console.log(`Restored ${added} rows; ${kept} were already there and were left alone. Tables: ${order.length}.`);
} catch (e) {
  console.error("Could not restore:", e instanceof Error ? (e.cause instanceof Error ? e.cause.message : e.message) : e);
  process.exitCode = 1;
} finally { client.close(); }
