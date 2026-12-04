// Checks that a database failure is explained in words a person can act on. Run: npm run check:dberror
import assert from "node:assert/strict";
import { explainDbError } from "../src/db/explain";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
test("a read-only token says so", () => {
  assert.match(explainDbError("SQL write operations are forbidden"), /can only read/);
  assert.match(explainDbError("SQLITE_READONLY: attempt to write a readonly database"), /can only read/);
});
test("a refused token says make a new one", () => assert.match(explainDbError("Server returned HTTP status 401"), /refused the token/));
test("an address that cannot be reached", () => {
  assert.match(explainDbError("fetch failed"), /could not be reached/);
  assert.match(explainDbError("no answer from the database after 8 seconds"), /could not be reached/);
});
test("anything else points to the logs", () => assert.match(explainDbError("something odd"), /Vercel logs/));
test("no explanation contains a secret-looking value", () => assert.ok(!/eyJ|libsql:\/\/[a-z0-9-]+\./i.test(explainDbError("token eyJhbGciOi libsql://db-name.turso.io 401"))));
console.log(`\n${n} checks passed`);
