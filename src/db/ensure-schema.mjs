// Makes a SQLite / libSQL (Turso) database match the tables listed in schema.sql.json.
// It only ever ADDS: tables that are missing, columns that a later version added, and missing indexes.
// It never changes, moves or deletes data, so it is safe to run every time the site starts.
// Plain JavaScript on purpose: the site (src/db/prepare.ts) and the command line (scripts/db-setup.mjs) both use this one file.

/**
 * @typedef {{ name: string, create: string, columns: { name: string, add: string | null }[] }} TableSql
 * @typedef {{ name: string, create: string }} IndexSql
 * @typedef {{ tables: TableSql[], indexes: IndexSql[] }} SchemaSql
 * @typedef {{ tables: string[], columns: string[], indexes: string[], skipped: string[] }} Plan
 */

const q = (name) => "`" + name + "`";

/**
 * Looks at the database (one round trip) and lists what is missing, plus the statements that would add it.
 * @param {import("@libsql/client").Client} client
 * @param {SchemaSql} schema
 * @returns {Promise<{ plan: Plan, statements: string[] }>}
 */
export async function planSchema(client, schema) {
  /** @type {Map<string, Set<string>>} */
  const have = new Map();
  const add = (table, column) => { const t = String(table); if (!have.has(t)) have.set(t, new Set()); have.get(t).add(String(column)); };
  let indexRows;
  try {
    const [cols, idx] = await client.batch([
      "select m.name as t, p.name as c from sqlite_master m, pragma_table_info(m.name) p where m.type = 'table' and m.name not like 'sqlite_%'",
      "select name from sqlite_master where type = 'index'",
    ], "read");
    for (const r of cols.rows) add(r.t, r.c);
    indexRows = idx.rows;
  } catch {
    // Some servers do not offer pragma_table_info() inside a query: ask for each table on its own (still one round trip).
    const res = await client.batch([...schema.tables.map((t) => `PRAGMA table_info(${q(t.name)})`), "select name from sqlite_master where type = 'index'"], "read");
    schema.tables.forEach((t, i) => { for (const r of res[i].rows) add(t.name, r.name); });
    indexRows = res[res.length - 1].rows;
  }

  /** @type {Plan} */
  const plan = { tables: [], columns: [], indexes: [], skipped: [] };
  const statements = [];
  for (const t of schema.tables) {
    const cols = have.get(t.name);
    if (!cols) { plan.tables.push(t.name); statements.push(t.create); continue; }
    for (const c of t.columns) {
      if (cols.has(c.name)) continue;
      if (c.add) { plan.columns.push(`${t.name}.${c.name}`); statements.push(`ALTER TABLE ${q(t.name)} ADD COLUMN ${c.add}`); }
      else plan.skipped.push(`${t.name}.${c.name}`);
    }
  }
  const haveIndex = new Set(indexRows.map((r) => String(r.name)));
  for (const i of schema.indexes) if (!haveIndex.has(i.name)) { plan.indexes.push(i.name); statements.push(i.create); }
  return { plan, statements };
}

/**
 * Adds whatever is missing, all in one transaction, and says what it added.
 * @param {import("@libsql/client").Client} client
 * @param {SchemaSql} schema
 * @returns {Promise<Plan>}
 */
export async function ensureSchema(client, schema) {
  for (let attempt = 1; ; attempt++) {
    const { plan, statements } = await planSchema(client, schema);
    if (!statements.length) return plan;
    try {
      await client.batch(statements, "write");
      return plan;
    } catch (e) {
      // Two servers starting at the same moment can both try to add the same thing: look again before giving up.
      if (attempt >= 3) throw e;
    }
  }
}
