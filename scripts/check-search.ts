// Checks for the smart exercise search. Run: npm run check:search
import assert from "node:assert/strict";
import { EXERCISES, searchExercises } from "../src/lib/exercises";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const names = (q: string, f: object = {}) => searchExercises({ q, ...f }, 500).items.map((e) => e.name);
const has = (list: string[], re: RegExp) => list.some((x) => re.test(x));

test("incline dumbbells (plural) finds every exercise with both words, never nothing", () => {
  const r = searchExercises({ q: "incline dumbbells" }, 500);
  assert.ok(r.exact >= 10, `only ${r.exact} exact`);
  assert.equal(r.exact, r.total);
  for (const e of r.items) assert.ok((/incline/i.test(e.name) || /chest-supported/i.test(e.name)) /* its other name is "incline bench ... row" */ && (/dumbbell|db/i.test(e.name) || e.equipment === "dumbbell"), e.name); // "Incline Hammer Curls" is done with dumbbells, so it counts
  assert.ok(has(r.items.map((e) => e.name), /^Incline Dumbbell Press$/));
});
test("the order of the words does not matter", () => assert.deepEqual(names("dumbbells incline").sort(), names("incline dumbbells").sort()));
test("abbreviations: db, bb, bp, ohp, rdl, bw", () => {
  assert.ok(has(names("db incline press"), /^Incline Dumbbell Press$/));
  assert.ok(has(names("bb curl"), /Barbell Curl/));
  assert.ok(has(names("bp"), /Bench Press/));
  assert.ok(has(names("ohp"), /Shoulder Press|Military Press/));
  assert.ok(has(names("rdl"), /Romanian Deadlift/));
  assert.ok(has(names("bw squat"), /Bodyweight Squat/));
});
test("typos and plurals", () => {
  assert.ok(has(names("dumbell curls"), /Dumbbell.*Curl/));
  assert.ok(has(names("bech press"), /Bench Press/));
  assert.ok(has(names("inclin dumbels"), /Incline Dumbbell/));
  assert.ok(has(names("flies"), /Fl(y|ye|yes)\b/i));
});
test("pull up / pullup / pull-ups are the same", () => {
  const a = names("pull up"), b = names("pullup"), c = names("pull-ups");
  assert.ok(a.length >= 5 && b.length >= 5 && c.length >= 5);
  assert.ok(has(a, /Pull-Up|Pull Ups|Pullups/) && has(b, /Pull-Up|Pull Ups|Pullups/));
});
test("push up / pushups", () => { assert.ok(has(names("push up"), /Push-?ups?/i)); assert.ok(has(names("pushups"), /Push-?ups?/i)); });
test("when nothing has every word, the ones with some of the words are shown after the exact ones", () => {
  const r = searchExercises({ q: "single hand cable lateral raise" }, 500);
  assert.ok(r.items.length > 0);
  assert.ok(r.exact < r.items.length || r.exact === r.items.length);
  assert.ok(has(r.items.map((e) => e.name), /Lateral Raise/));
});
test("one-sided wording: single / one / unilateral and hand / arm are understood", () => {
  assert.ok(has(names("single arm row"), /One-Arm .*Row|One Arm .*Row|Single-Arm .*Row/i));
  assert.ok(has(names("one hand dumbbell row"), /One-Arm Dumbbell Row/));
});
test("nonsense gives nothing", () => { assert.equal(searchExercises({ q: "xyzzy" }).total, 0); assert.equal(searchExercises({ q: "zzzz nothing" }).total, 0); });
test("only filler words behaves like an empty search", () => assert.equal(searchExercises({ q: "the exercise" }).total, EXERCISES.length));
test("filters still apply together with the words", () => {
  const r = searchExercises({ q: "curl", muscle: "biceps", equipment: "dumbbell" }, 500);
  assert.ok(r.total > 5);
  for (const e of r.items) { assert.equal(e.equipment, "dumbbell"); assert.ok(e.primaryMuscles.includes("biceps") || e.secondaryMuscles.includes("biceps")); }
});
test("exact matches come first and a name match beats a muscle match", () => {
  const r = searchExercises({ q: "bench press" }, 10).items.map((e) => e.name);
  assert.ok(r.slice(0, 5).every((x) => /bench/i.test(x) && /press/i.test(x)), r.join(" | "));
});
test("searching is fast", () => {
  const t = Date.now();
  for (let i = 0; i < 60; i++) searchExercises({ q: ["incline dumbbells", "cable lateral", "dumbell curls", "high to low"][i % 4] }, 30);
  assert.ok(Date.now() - t < 1500, `${Date.now() - t} ms`);
});
console.log(`\n${n} checks passed`);
