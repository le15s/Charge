// Turns src/db/schema.ts into src/db/schema.sql.json: the list of tables, columns and indexes the site uses to build or repair its own database.
// Run on its own it rewrites the file (npm run build does this too). db-setup.mjs and check:schema import buildSchemaSql().
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
export const OUT = join(root, "src/db/schema.sql.json");

/** Asks drizzle-kit for the CREATE statements of src/db/schema.ts (no database needed) and sorts them out. */
export function buildSchemaSql() {
  const sql = execFileSync(process.execPath, [join(root, "node_modules/drizzle-kit/bin.cjs"), "export", "--sql"], {
    cwd: root,
    encoding: "utf8",
    // drizzle-kit only needs to read the schema file, so point it at a throwaway local path instead of the real database
    env: { ...process.env, DATABASE_URL: "file:./data/local.db", DATABASE_AUTH_TOKEN: "" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const tables = [];
  const indexes = [];
  for (const raw of sql.split(/;\s*\n/)) {
    const s = raw.trim().replace(/;$/, "");
    if (!s) continue;
    const t = s.match(/^CREATE TABLE `([^`]+)` \(([\s\S]*)\)\s*$/i);
    if (t) {
      const columns = [];
      for (const line of t[2].split(/,\s*\n/).map((l) => l.trim())) {
        const c = line.match(/^`([^`]+)`\s+(.*)$/);
        if (!c || /^(FOREIGN|PRIMARY|UNIQUE|CONSTRAINT)/i.test(line)) continue;
        const def = line.replace(/,$/, "");
        // A column added later can only go into a table that already has rows if it may be empty or has a default.
        const canAdd = !/PRIMARY KEY|UNIQUE/i.test(c[2]) && !(/NOT NULL/i.test(c[2]) && !/DEFAULT/i.test(c[2]));
        columns.push({ name: c[1], add: canAdd ? def : null });
      }
      tables.push({ name: t[1], create: s.replace(/^CREATE TABLE /i, "CREATE TABLE IF NOT EXISTS "), columns });
      continue;
    }
    const i = s.match(/^CREATE (?:UNIQUE )?INDEX `([^`]+)`/i);
    if (i) { indexes.push({ name: i[1], create: s.replace(/^CREATE (UNIQUE )?INDEX /i, "CREATE $1INDEX IF NOT EXISTS ") }); continue; }
    throw new Error(`schema-sql: did not understand this statement from drizzle-kit: ${s.slice(0, 80)}`);
  }
  if (!tables.length) throw new Error("schema-sql: drizzle-kit returned no tables");
  return { tables, indexes };
}

export const toJson = (schema) => JSON.stringify(schema, null, 1) + "\n";

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const text = toJson(buildSchemaSql());
    let old = "";
    try { old = readFileSync(OUT, "utf8"); } catch {}
    if (text !== old) { mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, text); console.log("Updated src/db/schema.sql.json"); }
    else console.log("src/db/schema.sql.json is up to date");
  } catch (e) {
    // A build must not fail only because this refresh did not work: the committed file is used instead (npm run check:schema tells if it is out of date).
    console.warn("Could not refresh src/db/schema.sql.json, keeping the one in the project:", e instanceof Error ? e.message.split("\n")[0] : e);
    if (process.argv.includes("--strict")) process.exit(1);
  }
}
