import { client } from "@/db";
import { ensureSchema } from "@/db/ensure-schema.mjs";
import schemaSql from "@/db/schema.sql.json";
import { explainDbError } from "@/db/explain";

/**
 * Makes sure the database has every table the site needs, so a new (empty) Turso database works on the first visit.
 * It only adds what is missing and never touches existing data (see ensure-schema.mjs).
 * Runs once per server instance when it starts (src/instrumentation.ts), and once more before sign-up or sign-in as a safety net.
 * Never throws: if the database cannot be reached or may not be changed, it logs why and the site carries on.
 */
export type DbState = { ok: true; created: string[]; added: string[] } | { ok: false; /** what went wrong, in plain words (no secrets) */ why: string };

let lastWhy = "";
/** The database's own id and the day it was first set up (see app_meta in schema.ts). Shown on /api/health. */
let identity: { id: string; since: string } | null = null;
export const databaseIdentity = () => identity;

async function readIdentity() {
  // "or ignore": the first server to arrive writes the id, any other keeps what is already there. Nothing is ever overwritten.
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  await client.batch([
    { sql: "insert or ignore into app_meta (key, value) values ('database_id', ?)", args: [id] },
    { sql: "insert or ignore into app_meta (key, value) values ('first_seen', ?)", args: [new Date().toISOString().slice(0, 10)] },
  ], "write");
  const rows = (await client.execute("select key, value from app_meta where key in ('database_id', 'first_seen')")).rows;
  const get = (k: string) => String(rows.find((r) => r.key === k)?.value ?? "");
  identity = { id: get("database_id"), since: get("first_seen") };
}

const WAIT_MS = 8_000; // longest wait for the database
const RETRY_AFTER_MS = 30_000; // after a failure, requests do not wait again for this long
const RECHECK_EVERY_MS = 10_000; // /api/health looks again at most this often
let ready = false;
let pending: Promise<DbState> | null = null;
let failedAt = 0;
let checkedAt = 0;

/** `recheck` asks the database again even if it was fine before (used by /api/health). */
export function prepareDatabase(recheck = false): Promise<DbState> {
  const again = recheck && Date.now() - checkedAt > RECHECK_EVERY_MS;
  if (ready && !again) return Promise.resolve({ ok: true, created: [], added: [] });
  if (!again && failedAt && Date.now() - failedAt < RETRY_AFTER_MS) return Promise.resolve({ ok: false, why: lastWhy });
  pending ??= run().finally(() => { pending = null; });
  return pending;
}

async function run(): Promise<DbState> {
  checkedAt = Date.now();
  try {
    const plan = await withTimeout(ensureSchema(client, schemaSql), WAIT_MS);
    ready = true;
    failedAt = 0;
    try { await readIdentity(); } catch (e) { console.warn("[db] Could not read the database id:", e instanceof Error ? e.message : e); }
    if (plan.tables.length || plan.columns.length) console.log(`[db] Set up the database: ${plan.tables.length} tables created, ${plan.columns.length} columns added.`);
    if (plan.skipped.length) console.warn(`[db] Could not add these columns to existing tables (they need a default value): ${plan.skipped.join(", ")}`);
    return { ok: true, created: plan.tables, added: plan.columns };
  } catch (e) {
    ready = false;
    failedAt = Date.now();
    const why = e instanceof Error ? (e.cause instanceof Error ? e.cause.message : e.message) : String(e);
    lastWhy = explainDbError(why);
    console.error(`[db] Could not set up the database tables: ${why}\n[db] ${lastWhy}\n[db] Check DATABASE_URL and DATABASE_AUTH_TOKEN (the token must allow writing), or run "npm run db:push:prod" once on your computer.`);
    return { ok: false, why: lastWhy };
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`no answer from the database after ${ms / 1000} seconds`)), ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}
