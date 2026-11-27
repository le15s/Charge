// Creates any missing tables, columns and indexes in the database. Safe to run as often as you like: it only adds, it never touches data that is already there.
// Local:      npm run db:push          (the file ./data/local.db)
// Online:     npm run db:push:prod     (reads DATABASE_URL and DATABASE_AUTH_TOKEN from the file .env.production; needs Node 20.6 or newer)
// The site also does this by itself when it starts (src/instrumentation.ts), so this command is a manual way to do the same thing.
import { createClient } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { ensureSchema, planSchema } from "../src/db/ensure-schema.mjs";
import { buildSchemaSql } from "./schema-sql.mjs";

const online = process.argv.includes("--online");
const url = process.env.DATABASE_URL || (online ? "" : "file:./data/local.db");
const isFile = url.startsWith("file:");

if (online && (!url || isFile)) {
  console.error("This command is for the online database, but DATABASE_URL in .env.production is missing or points to a file.\nPut these two lines in the file .env.production (next to package.json):\n  DATABASE_URL=libsql://your-database-name.turso.io\n  DATABASE_AUTH_TOKEN=your-token");
  process.exit(1);
}
let where = url;
try { where = isFile ? url : new URL(url.replace(/^libsql:/, "https:")).host; } catch {}
console.log(`Database: ${isFile ? "local file " + url.slice(5) : "online, " + where}`);
if (isFile) mkdirSync("data", { recursive: true });

const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
try {
  const schema = buildSchemaSql();
  const done = await ensureSchema(client, schema);
  const left = (await planSchema(client, schema)).statements.length;
  for (const c of done.columns) console.log(`Added column ${c}`);
  for (const c of done.skipped) console.warn(`Skipped adding ${c}: it needs a default value.`);
  console.log(`${done.tables.length ? `Created ${done.tables.length} tables. ` : ""}${done.indexes.length && !done.tables.length ? `Created ${done.indexes.length} indexes. ` : ""}${left ? `Still missing ${left} things, run the command again.` : `Database is up to date: all ${schema.tables.length} tables are there.`}`);
  if (left) process.exitCode = 1;
} catch (e) {
  const why = e instanceof Error ? (e.cause instanceof Error ? e.cause.message : e.message) : String(e);
  console.error(`Could not set up the database: ${why}\nCheck DATABASE_URL and DATABASE_AUTH_TOKEN. The token must be allowed to write (not a read-only token).`);
  process.exitCode = 1;
} finally {
  client.close();
}
