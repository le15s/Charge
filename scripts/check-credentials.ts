// Rules for username, email and password (src/lib/credentials.ts). Run: npm run check:credentials
import assert from "node:assert/strict";
import { emailProblem, passwordProblem, usernameProblem } from "../src/lib/credentials";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };

test("good usernames pass", () => { for (const u of ["alice", "Bob_99", "mehdi.k", "a1", "x".repeat(20)].filter((x) => x.length >= 3)) assert.equal(usernameProblem(u), "", u); });
test("bad usernames are refused", () => {
  for (const u of ["", "ab", "x".repeat(21), "has space", "emoji😀", "_alice", "alice_", ".bob", "a__b", "a..b", "12345", "___", "admin", "Admin", "root", "charge", "undefined"]) assert.notEqual(usernameProblem(u), "", `"${u}" should be refused`);
});
test("good emails pass", () => { for (const e of ["a@b.co", "name.surname+tag@example.com", "x_y@sub.domain.org", "o'neil@example.ie"]) assert.equal(emailProblem(e), "", e); });
test("impossible emails are refused", () => {
  for (const e of ["", "plain", "@x.com", "a@", "a@b", "a@b.", "a@.com", "a b@x.com", "a@@x.com", "a@x..com", ".a@x.com", "a.@x.com", "a..b@x.com", "a@-x.com", "a@x.c", "a@x.123", "a@x_y.com", "a".repeat(65) + "@x.com", "a@" + "b".repeat(64) + ".com"]) assert.notEqual(emailProblem(e), "", `"${e}" should be refused`);
});
test("passwords: length, repeats, common ones, sequences, spaces", () => {
  assert.match(passwordProblem("short"), /8 characters/);
  assert.match(passwordProblem("x".repeat(129)), /128/);
  assert.notEqual(passwordProblem("        "), "");
  assert.notEqual(passwordProblem("aaaaaaaaa"), "");
  for (const p of ["password", "Password1", "12345678", "123456789", "qwertyuiop", "abcdefgh", "87654321", "iloveyou", "PASSWORD123"]) assert.notEqual(passwordProblem(p), "", p);
  for (const p of ["Passw0rd!long", "correct horse battery", "pa55 word phrase"]) assert.equal(passwordProblem(p), "", p);
});
test("a password cannot be the email or the username", () => {
  assert.notEqual(passwordProblem("mehdikarim", { email: "mehdikarim@example.com" }), "");
  assert.notEqual(passwordProblem("mehdikarim@example.com", { email: "mehdikarim@example.com" }), "");
  assert.notEqual(passwordProblem("lifter_one", { username: "Lifter_One" }), "");
  assert.equal(passwordProblem("lifter_one!2", { username: "Lifter_One" }), "");
});
console.log(`\n${n} groups passed`);
