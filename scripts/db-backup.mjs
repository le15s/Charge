// Saves every table of the database into one JSON file, so you always have a copy of the accounts and everyone's data.
// Local:   npm run db:backup           (the file ./data/local.db)
// Online:  npm run db:backup:prod      (reads DATABASE_URL and DATABASE_AUTH_TOKEN from .env.production; needs Node 20.6 or newer)
// The file goes in the folder "backups" and is never uploaded to GitHub (it is in .gitignore).
// WARNING: it contains password hashes and everyone's private data. Keep it private.
// To put a backup back: npm run db:restore -- backups/the-file.json (it only adds rows that are missing, it never changes or deletes anything).
import { createClient } from "@libsql/client";
import { mkdirSync, writeFileSync } from "node:fs";

const online = process.argv.includes("--online");
const url = process.env.DATABASE_URL || (online ? "" : "file:./data/local.db");
if (online && (!url || url.startsWith("file:"))) { console.error("DATABASE_URL in .env.production is missing or points to a file."); process.exit(1); }
const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });

const enc = (v) => (v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? { $blob: Buffer.from(v instanceof ArrayBuffer ? new Uint8Array(v) : new Uint8Array(v.buffer, v.byteOffset, v.byteLength)).toString("base64") } : typeof v === "bigint" ? Number(v) : v);

try {
  const names = (await client.execute("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name")).rows.map((r) => String(r.name));
  const out = { app: "Charge", kind: "database backup", createdAt: new Date().toISOString(), tables: {} };
  const meta = await client.execute("select value from app_meta where key = 'database_id'").catch(() => null);
  if (meta?.rows[0]) out.databaseId = String(meta.rows[0].value);
  let total = 0;
  for (const t of names) {
    const rows = [];
    for (let offset = 0; ; offset += 500) {
      const page = await client.execute({ sql: `select * from \`${t}\` limit 500 offset ?`, args: [offset] });
      for (const r of page.rows) rows.push(Object.fromEntries(page.columns.map((c, i) => [c, enc(r[i])])));
      if (page.rows.length < 500) break;
    }
    out.tables[t] = rows; total += rows.length;
  }
  mkdirSync("backups", { recursive: true });
  const file = `backups/charge-${new Date().toISOString().replace(/[:T]/g, "-").slice(0, 16)}.json`;
  writeFileSync(file, JSON.stringify(out));
  const users = out.tables.user?.length ?? 0;
  console.log(`Saved ${total} rows from ${names.length} tables (${users} account${users === 1 ? "" : "s"}) to ${file}\nKeep this file private: it holds password hashes and personal data.`);
} catch (e) {
  console.error("Could not make the backup:", e instanceof Error ? (e.cause instanceof Error ? e.cause.message : e.message) : e);
  process.exitCode = 1;
} finally { client.close(); }
