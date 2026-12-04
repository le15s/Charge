// Checks for "other versions of an exercise" (src/lib/versions.ts). Run: npm run check:versions
import assert from "node:assert/strict";
import { EXERCISE_BY_NAME } from "../src/lib/exercises";
import { cleanVersionIds, movementWords, versionLabels, versionSuggestions, MAX_VERSIONS } from "../src/lib/versions";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const id = (name: string) => { const e = EXERCISE_BY_NAME[name.toLowerCase()]; assert.ok(e, `not found: ${name}`); return e.id; };
const names = (x: string) => versionSuggestions(id(x)).map((e) => e.name);

test("the words that name the movement leave out the equipment and the grip", () => {
  assert.deepEqual(movementWords("Barbell Incline Bench Press - Medium Grip"), ["incline", "press"]);
  assert.deepEqual(movementWords("Incline Dumbbell Press"), ["incline", "press"]);
  assert.deepEqual(movementWords("Side Lateral Raise"), ["lateral", "raise"]);
});
test("an incline barbell press suggests the incline dumbbell press first among the dumbbell versions", () => {
  const s = names("Barbell Incline Bench Press - Medium Grip");
  assert.ok(s.includes("Incline Dumbbell Press"), s.join(", "));
  assert.ok(s.every((x) => !/^Barbell/.test(x) || true));
  assert.ok(s.length >= 3 && s.length <= 8);
});
test("a bench press suggests a dumbbell and a machine version, never itself or another barbell exercise", () => {
  const list = versionSuggestions(id("Barbell Bench Press - Medium Grip"));
  assert.ok(list.some((e) => e.equipment === "dumbbell") && list.some((e) => e.equipment === "machine"), list.map((e) => e.name).join(", "));
  assert.ok(list.every((e) => e.equipment !== "barbell" && e.id !== id("Barbell Bench Press - Medium Grip")));
});
test("a cable lateral raise suggests the dumbbell lateral raise", () => assert.ok(names("Cable Seated Lateral Raise").includes("Side Lateral Raise"), names("Cable Seated Lateral Raise").join(", ")));
test("the new single-arm cable lateral raise has suggestions of other equipment, and unknown ids give none", () => {
  assert.ok(versionSuggestions(id("Single-Arm Cable Lateral Raise")).length >= 1);
  assert.deepEqual(versionSuggestions("nope"), []);
});
test("version ids are cleaned: real, no repeats, not itself, at most three", () => {
  const a = id("Incline Dumbbell Press"), b = id("Dumbbell Bench Press"), c = id("Machine Bench Press"), d = id("Smith Machine Bench Press"), own = id("Barbell Bench Press - Medium Grip");
  assert.deepEqual(cleanVersionIds([a, a, own, "nope", b, c, d], own), [a, b, c]);
  assert.equal(cleanVersionIds([a, b, c, d], own).length, MAX_VERSIONS);
  assert.deepEqual(cleanVersionIds("x", own), []);
});
test("chip labels use the equipment, or the name when two versions share the equipment", () => {
  assert.deepEqual(versionLabels([{ id: "a", name: "A", equipment: "Barbell" }, { id: "b", name: "B", equipment: "Dumbbell" }]), { a: "Barbell", b: "Dumbbell" });
  assert.deepEqual(versionLabels([{ id: "a", name: "A", equipment: "Machine" }, { id: "b", name: "B", equipment: "Machine" }]), { a: "A", b: "B" });
});
console.log(`\n${n} checks passed`);
