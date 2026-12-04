// Checks for the list of one-arm / one-leg versions (src/data/one-sided.json, src/lib/one-sided.ts). Run: npm run check:sides
import assert from "node:assert/strict";
import { EXERCISE_BY_ID, EXERCISE_BY_NAME, EXERCISES } from "../src/lib/exercises";
import { ONE_SIDED_PAIRS, sideLinks } from "../src/lib/one-sided";
import { looksOneSided } from "../src/lib/sides";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const id = (name: string) => { const e = EXERCISE_BY_NAME[name.toLowerCase()]; assert.ok(e, `not found: ${name}`); return e.id; };

test("every id in the list is a real exercise and no pair points at itself", () => {
  for (const [base, ones] of Object.entries(ONE_SIDED_PAIRS)) {
    assert.ok(EXERCISE_BY_ID[base], `unknown exercise ${base}`);
    assert.ok(ones.length >= 1 && new Set(ones).size === ones.length, `${base}: empty or repeated list`);
    for (const o of ones) { assert.ok(EXERCISE_BY_ID[o], `unknown exercise ${o}`); assert.notEqual(o, base, `${base} lists itself`); }
  }
});
test("a one-sided exercise is never shown as the two-sided base of another", () => {
  const ones = new Set(Object.values(ONE_SIDED_PAIRS).flat());
  for (const base of Object.keys(ONE_SIDED_PAIRS)) assert.ok(!ones.has(base), `${EXERCISE_BY_ID[base].name} is both a base and a one-sided version`);
});
test("the examples that were asked for are there", () => {
  assert.ok(sideLinks(id("Cable High-to-Low Fly")).oneSide.some((x) => x.name === "Single-Arm Cable High-to-Low Fly"));
  assert.ok(sideLinks(id("Single-Arm Cable Lateral Raise")).bothSides.some((x) => x.name === "Cable Seated Lateral Raise"));
  assert.ok(sideLinks(id("Triceps Pushdown")).oneSide.some((x) => x.name === "Single-Arm Cable Triceps Pushdown"));
  assert.ok(sideLinks(id("Dumbbell Bench Press")).oneSide.some((x) => x.name === "One Arm Dumbbell Bench Press"));
  assert.ok(sideLinks(id("Leg Extensions")).oneSide.length >= 1);
  assert.deepEqual(sideLinks("nope"), { oneSide: [], bothSides: [] });
});
test("every new single-arm / single-leg exercise can be logged per side", () => {
  for (const e of EXERCISES) if (/^(Single-(Arm|Leg)|One-Arm|One Arm)/.test(e.name)) assert.ok(looksOneSided(e.name), `${e.name} is not offered per side`);
  for (const nm of ["Pistol Squat", "Shrimp Squat", "Suitcase Carry", "Cossack Squat", "Dumbbell Bulgarian Split Squat"]) assert.ok(looksOneSided(nm), nm);
});
test("most single-limb names in the library are in the list as one side of something, or stand alone on purpose", () => {
  const ones = new Set(Object.values(ONE_SIDED_PAIRS).flat());
  const named = EXERCISES.filter((e) => /\b(single|one)[- ](arm|leg|hand)/i.test(e.name));
  const linked = named.filter((e) => ones.has(e.id)).length;
  console.log(`      ${linked} of ${named.length} exercises named one-arm / one-leg are linked to a two-sided exercise`);
  assert.ok(linked / named.length > 0.6);
});
console.log(`\n${n} checks passed`);
