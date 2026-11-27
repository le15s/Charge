// Checks for logging each side separately (one arm or one leg at a time). Run: npm run check:sides
// A set logged per side keeps the LEFT side in weight_kg / reps and the RIGHT side in weight_kg_r / reps_r. Everything that adds numbers up goes through src/lib/sides.ts.
import assert from "node:assert/strict";
import { EXERCISES, EXERCISE_BY_NAME } from "../src/lib/exercises";
import { suggestNext } from "../src/lib/plate-calc";
import { isSided, looksOneSided, setVolume, sideNumbers, sidesDiffer, sidesOf, startFrom, wasSided, weakerSide } from "../src/lib/sides";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const set = (weightKg: number | null, reps: number | null, weightKgR?: number | null, repsR?: number | null) => ({ weightKg, reps, weightKgR, repsR });
const kg = (v: number | null) => v;

test("an ordinary set (no right side) reads exactly as before", () => {
  const s = set(20, 10);
  assert.equal(isSided(s), false);
  assert.deepEqual(sidesOf(s), [{ side: null, weightKg: 20, reps: 10 }]);
  assert.equal(setVolume(s), 200);
  assert.deepEqual(weakerSide(s), { weightKg: 20, reps: 10 });
  assert.equal(sidesDiffer(s), false);
});

test("a set logged per side lists the left side first, and its volume counts both sides", () => {
  const s = set(20, 10, 18, 8);
  assert.equal(isSided(s), true);
  assert.deepEqual(sidesOf(s), [{ side: "L", weightKg: 20, reps: 10 }, { side: "R", weightKg: 18, reps: 8 }]);
  assert.equal(setVolume(s), 20 * 10 + 18 * 8);
  assert.equal(sidesDiffer(s), true);
});

test("a bodyweight set per side (no weights, only reps) still counts as per side", () => {
  const s = set(null, 8, null, 6);
  assert.equal(isSided(s), true);
  assert.deepEqual(sidesOf(s).map((x) => x.reps), [8, 6]);
  assert.equal(setVolume(s), 0);
  assert.deepEqual(weakerSide(s), { weightKg: null, reps: 6 }); // fewer reps is the weaker side
  assert.equal(sidesDiffer(s), true);
});

test("both sides the same: not different, and either side is the weaker one", () => {
  const s = set(20, 10, 20, 10);
  assert.equal(sidesDiffer(s), false);
  assert.deepEqual(weakerSide(s), { weightKg: 20, reps: 10 });
  assert.equal(setVolume(s), 400);
});

test("the weaker side is the one with the lower estimated strength, whichever side it is", () => {
  assert.deepEqual(weakerSide(set(20, 10, 18, 10)), { weightKg: 18, reps: 10 }); // right is weaker
  assert.deepEqual(weakerSide(set(16, 10, 20, 10)), { weightKg: 16, reps: 10 }); // left is weaker
  assert.deepEqual(weakerSide(set(20, 12, 20, 8)), { weightKg: 20, reps: 8 }); // same weight, fewer reps
  assert.deepEqual(weakerSide(set(20, 10, 22.5, 6)), { weightKg: 20, reps: 10 }); // heavier but far fewer reps can still be the stronger side
});

test("sideNumbers: a set that was not per side counts as the same for both sides", () => {
  const plain = set(20, 10), sided = set(20, 10, 18, 8);
  assert.deepEqual(sideNumbers(plain, "L"), { weightKg: 20, reps: 10 });
  assert.deepEqual(sideNumbers(plain, "R"), { weightKg: 20, reps: 10 });
  assert.deepEqual(sideNumbers(sided, "L"), { weightKg: 20, reps: 10 });
  assert.deepEqual(sideNumbers(sided, "R"), { weightKg: 18, reps: 8 });
  assert.deepEqual(sideNumbers(sided, null), { weightKg: 18, reps: 8 }); // the whole set = the weaker side
});

test("wasSided: any set per side is enough", () => {
  assert.equal(wasSided([]), false);
  assert.equal(wasSided([set(20, 10), set(20, 10)]), false);
  assert.equal(wasSided([set(20, 10), set(20, 10, 18, 8)]), true);
});

test("startFrom: what a new set starts with", () => {
  assert.deepEqual(startFrom(null, true), { weightKg: null, reps: null, weightKgR: null, repsR: null });
  assert.deepEqual(startFrom(undefined, false), { weightKg: null, reps: null, weightKgR: null, repsR: null });
  // per side, last time per side: each side from its own numbers
  assert.deepEqual(startFrom(set(20, 10, 18, 8), true), { weightKg: 20, reps: 10, weightKgR: 18, repsR: 8 });
  // per side, last time one number: both sides start from it
  assert.deepEqual(startFrom(set(20, 10), true), { weightKg: 20, reps: 10, weightKgR: 20, repsR: 10 });
  // not per side, last time per side: starts from the weaker side, no right side
  assert.deepEqual(startFrom(set(20, 10, 18, 8), false), { weightKg: 18, reps: 8, weightKgR: null, repsR: null });
  // not per side, last time one number: unchanged
  assert.deepEqual(startFrom(set(20, 10), false), { weightKg: 20, reps: 10, weightKgR: null, repsR: null });
});

test("progress follows the weaker side: a strong side never hides a lagging one", () => {
  const toDisplay = kg;
  const kind = "normal";
  // 3 sets: left hit the top of the range (12) at 20 kg every time, right only managed 9-10 at 16 kg
  const sided = [0, 1, 2].map(() => ({ ...set(20, 12, 16, 10), kind }));
  const s = suggestNext(sided, 8, 12, "kg", toDisplay, "dumbbell");
  assert.ok(s, "a suggestion");
  assert.notEqual(s!.kind, "up", "the right side did not reach 12, so no increase");
  assert.equal(s!.weight, 16, "it stays at the weaker side's weight");
  // the same 3 sets with the right side also at the top: now it goes up
  const even = [0, 1, 2].map(() => ({ ...set(20, 12, 20, 12), kind }));
  const up = suggestNext(even, 8, 12, "kg", toDisplay, "dumbbell");
  assert.equal(up!.kind, "up");
  assert.equal(up!.weight, 21); // dumbbell step is 1 kg
  // an old workout (no right side) gives the same advice it always did
  const old = [0, 1, 2].map(() => ({ ...set(20, 12), kind }));
  assert.equal(suggestNext(old, 8, 12, "kg", toDisplay, "dumbbell")!.kind, "up");
});

test("looksOneSided offers the option for one-arm and one-leg moves, not for plain two-sided ones", () => {
  for (const name of ["One-Arm Dumbbell Row", "Concentration Curls", "Dumbbell Lunges", "Single-Leg Press", "Kettlebell Pistol Squat", "Split Squats", "Dumbbell Step Ups", "Standing One-Arm Cable Curl"]) {
    assert.ok(looksOneSided(name), name);
  }
  for (const name of ["Barbell Squat", "Barbell Bench Press - Medium Grip", "Leg Press", "Dumbbell Bicep Curl", "Pullups", "Plank"]) {
    assert.ok(!looksOneSided(name), name);
  }
  const hits = EXERCISES.filter((e) => looksOneSided(e.name));
  assert.ok(hits.length > 50 && hits.length < 160, `${hits.length} library names look one-sided`);
  for (const name of ["one-arm dumbbell row", "concentration curls", "split squats"]) assert.ok(EXERCISE_BY_NAME[name], `${name} is in the library`);
});

console.log(`\n${n} checks passed`);
