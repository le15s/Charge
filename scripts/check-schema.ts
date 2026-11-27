// Checks that the site can build and repair its own database. Run: npm run check:schema
// It uses throwaway database files only (never data/local.db), so it is safe to run any time.
import assert from "node:assert/strict";
import { createClient, type Client } from "@libsql/client";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSchemaSql, toJson, OUT } from "./schema-sql.mjs";
import { ensureSchema, planSchema } from "../src/db/ensure-schema.mjs";

type Schema = { tables: { name: string; create: string; columns: { name: string; add: string | null }[] }[]; indexes: { name: string; create: string }[] };

let n = 0;
const dir = mkdtempSync(join(tmpdir(), "charge-schema-"));
let k = 0;
const fresh = () => createClient({ url: `file:${join(dir, `db${++k}.db`)}` });
const test = async (name: string, fn: () => Promise<void>) => { await fn(); n++; console.log("ok  ", name); };
const tables = async (c: Client) => (await c.execute("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name")).rows.map((r) => String(r.name));
const columns = async (c: Client, t: string) => (await c.execute(`PRAGMA table_info(\`${t}\`)`)).rows.map((r) => String(r.name));
const indexes = async (c: Client) => (await c.execute("select name from sqlite_master where type = 'index' and name not like 'sqlite_%' order by name")).rows.map((r) => String(r.name));

(async () => {
  const schema = buildSchemaSql() as Schema;

  await test("the committed src/db/schema.sql.json matches src/db/schema.ts (run `node scripts/schema-sql.mjs` if this fails)", async () => {
    assert.equal(readFileSync(OUT, "utf8"), toJson(schema));
  });

  await test("an empty database gets every table and index, and the sign-up table is among them", async () => {
    const c = fresh();
    assert.deepEqual(await tables(c), []);
    const plan = await ensureSchema(c, schema);
    assert.equal(plan.tables.length, schema.tables.length);
    assert.equal(plan.indexes.length, schema.indexes.length);
    assert.deepEqual(await tables(c), schema.tables.map((t) => t.name).sort());
    assert.deepEqual(await indexes(c), schema.indexes.map((i) => i.name).sort());
    assert.ok((await tables(c)).includes("rate_limit") && (await tables(c)).includes("user") && (await tables(c)).includes("session"));
    // the table the sign-up form failed on works
    await c.execute({ sql: "insert into rate_limit (id, key, count, last_request) values (?, ?, ?, ?)", args: ["a", "1.2.3.4|/sign-up/email", 1, 1] });
    assert.equal((await c.execute("select count(*) as n from rate_limit")).rows[0].n, 1);
  });

  await test("the column list in the JSON is exactly the columns the tables really get", async () => {
    const c = fresh();
    await ensureSchema(c, schema);
    for (const t of schema.tables) assert.deepEqual((await columns(c, t.name)).sort(), t.columns.map((x) => x.name).sort(), t.name);
  });

  await test("running it again changes nothing (no statements, no output)", async () => {
    const c = fresh();
    await ensureSchema(c, schema);
    const again = await ensureSchema(c, schema);
    assert.deepEqual(again, { tables: [], columns: [], indexes: [], skipped: [] });
    assert.equal((await planSchema(c, schema)).statements.length, 0);
  });

  await test("a database from an older version gets the new columns and keeps every row", async () => {
    const c = fresh();
    await ensureSchema(c, schema);
    await c.execute("insert into user (id, name, email, email_verified, created_at, updated_at) values ('u1', 'Old User', 'old@example.com', 0, 1, 1)");
    await c.execute("insert into routine (id, user_id, name, position, created_at) values ('r1', 'u1', 'Push', 0, 1)");
    await c.execute("insert into routine_exercise (id, routine_id, exercise_id, position, sets, reps_min, reps_max, rest_seconds) values ('re1', 'r1', 'Barbell_Squat', 0, 3, 5, 8, 120)");
    const before = (await c.execute("select * from routine_exercise")).rows[0];
    // make it look like version 14: take away the four columns version 15 added
    for (const [t, col] of [["routine_exercise", "per_side"], ["workout_exercise", "per_side"], ["workout_set", "weight_kg_r"], ["workout_set", "reps_r"]]) await c.execute(`ALTER TABLE \`${t}\` DROP COLUMN \`${col}\``);
    assert.ok(!(await columns(c, "workout_set")).includes("reps_r"));
    const plan = await ensureSchema(c, schema);
    assert.deepEqual(plan.columns.sort(), ["routine_exercise.per_side", "workout_exercise.per_side", "workout_set.reps_r", "workout_set.weight_kg_r"]);
    assert.deepEqual(plan.tables, []);
    const after = (await c.execute("select * from routine_exercise")).rows[0];
    assert.equal(after.id, before.id);
    assert.equal(after.sets, before.sets);
    assert.equal(after.per_side, 0, "the new yes/no column starts as no");
    assert.equal((await c.execute("select count(*) as n from user")).rows[0].n, 1);
  });

  await test("a missing table or index is made again, next to tables that are fine, and their rows stay", async () => {
    const c = fresh();
    await ensureSchema(c, schema);
    await c.execute("insert into user (id, name, email, email_verified, created_at, updated_at) values ('u1', 'A', 'a@example.com', 0, 1, 1)");
    await c.execute("drop table rate_limit");
    await c.execute("drop index account_user_idx");
    const plan = await ensureSchema(c, schema);
    assert.deepEqual(plan.tables, ["rate_limit"]);
    assert.deepEqual([...plan.indexes].sort(), ["account_user_idx", "rate_limit_key_unique"]); // the dropped table took its own unique index with it
    assert.equal((await c.execute("select count(*) as n from user")).rows[0].n, 1);
  });

  await test("two servers starting at the same moment on an empty database both end up fine", async () => {
    const file = `file:${join(dir, "race.db")}`;
    const a = createClient({ url: file }), b = createClient({ url: file });
    const [pa, pb] = await Promise.all([ensureSchema(a, schema), ensureSchema(b, schema)]);
    assert.ok(pa.tables.length + pb.tables.length >= schema.tables.length);
    assert.equal((await tables(a)).length, schema.tables.length);
    assert.equal((await planSchema(b, schema)).statements.length, 0);
  });

  await test("two servers adding the same new column at the same moment do not fail", async () => {
    const file = `file:${join(dir, "race2.db")}`;
    const a = createClient({ url: file }), b = createClient({ url: file });
    await ensureSchema(a, schema);
    await a.execute("ALTER TABLE `workout_set` DROP COLUMN `reps_r`");
    const [pa, pb] = await Promise.all([ensureSchema(a, schema), ensureSchema(b, schema)]);
    assert.ok(pa.columns.length + pb.columns.length >= 1);
    assert.ok((await columns(a, "workout_set")).includes("reps_r"));
    assert.equal((await planSchema(b, schema)).statements.length, 0);
  });

  await test("it works when the database does not offer pragma_table_info inside a query (the fallback path)", async () => {
    const c = fresh();
    await ensureSchema(c, schema);
    await c.execute("ALTER TABLE `workout_set` DROP COLUMN `reps_r`");
    const real = c.batch.bind(c);
    // pretend the server refuses the first kind of query
    (c as unknown as { batch: Client["batch"] }).batch = (async (stmts: Parameters<Client["batch"]>[0], mode?: Parameters<Client["batch"]>[1]) => {
      if (mode === "read" && typeof stmts[0] === "string" && stmts[0].includes("pragma_table_info")) throw new Error("no such table-valued function");
      return real(stmts, mode);
    }) as Client["batch"];
    const plan = await ensureSchema(c, schema);
    assert.deepEqual(plan.columns, ["workout_set.reps_r"]);
  });

  await test("a column that cannot be added to a table that already has rows is reported, not forced", async () => {
    const c = fresh();
    const custom: Schema = { tables: [{ name: "t", create: "CREATE TABLE IF NOT EXISTS `t` (`id` text PRIMARY KEY NOT NULL, `must` text NOT NULL)", columns: [{ name: "id", add: null }, { name: "must", add: null }] }], indexes: [] };
    await c.execute("CREATE TABLE `t` (`id` text PRIMARY KEY NOT NULL)");
    const plan = await ensureSchema(c, custom);
    assert.deepEqual(plan.skipped, ["t.must"]);
    assert.deepEqual(plan.columns, []);
  });

  await test("a failing database is reported and never throws out of prepareDatabase", async () => {
    const logs: string[] = [];
    const err = console.error;
    console.error = (...a: unknown[]) => { logs.push(a.join(" ")); };
    // import the real module with a database that refuses to open
    process.env.DATABASE_URL = "libsql://127.0.0.1:1"; // nothing listens there
    process.env.DATABASE_AUTH_TOKEN = "x";
    const started = Date.now();
    try {
      const { prepareDatabase } = await import("../src/db/prepare");
      const first = await prepareDatabase();
      assert.equal(first.ok, false);
      assert.ok(logs.join("\n").includes("[db] Could not set up the database tables"), logs.join("\n"));
      assert.ok(Date.now() - started < 12_000, "gives up within the wait limit");
      const t = Date.now();
      assert.equal((await prepareDatabase()).ok, false);
      assert.ok(Date.now() - t < 50, "after a failure the next request does not wait again");
    } finally { console.error = err; }
  });

  rmSync(dir, { recursive: true, force: true });
  console.log(`\n${n} checks passed`);
  process.exit(0);
})().catch((e) => { try { rmSync(dir, { recursive: true, force: true }); } catch {} console.error("FAIL", e instanceof Error ? e.message : e); process.exit(1); });
