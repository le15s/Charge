// The strength-level tables: each lift's ratios must rise with the level, and the lookups must behave. Run: npm run check:strength
import assert from "node:assert/strict";
import { LEVELS, LIFT_FOR, RATIOS, standingFor, standingIn } from "../src/lib/strength-standards";
import { EXERCISE_BY_ID } from "../src/lib/exercises";

for (const t of ["male", "female"] as const) for (const [lift, r] of Object.entries(RATIOS[t])) {
  assert.equal(r.length, LEVELS.length, `${t} ${lift}: one ratio per level`);
  for (let i = 1; i < r.length; i++) assert.ok(r[i] > r[i - 1], `${t} ${lift}: ratios must rise with the level`);
}
for (const l of Object.keys(RATIOS.male) as (keyof typeof RATIOS.male)[]) for (let i = 0; i < 5; i++) assert.ok(RATIOS.male[l][i] > RATIOS.female[l][i], `${l}: men's ratio above women's at level ${i} (as in the source tables)`);
for (const id of Object.keys(LIFT_FOR)) assert.ok(EXERCISE_BY_ID[id], `${id} must be an exercise of the library`);

// the examples the README quotes
const s = standingIn("male", "bench", 100, 80)!; // 1.25 times bodyweight = Intermediate
assert.equal(s.levelName, "Intermediate"); assert.equal(s.next?.name, "Advanced"); assert.equal(Math.round(s.next!.kg), 124);
assert.equal(standingIn("male", "squat", 40, 80)!.levelName, "Just starting");
assert.equal(standingIn("female", "deadlift", 200, 60)!.next, null);
assert.equal(standingIn("male", "bench", 100, 150)!.rough, true);
assert.equal(standingIn("male", "bench", 0, 80), null);
assert.equal(standingFor("Barbell_Squat", 100, 80, "other")!.standings.length, 2);
assert.equal(standingFor("Barbell_Squat", 100, 80, "male")!.standings.length, 1);
assert.equal(standingFor("Dumbbell_Bench_Press", 100, 80, "male"), null);
console.log("ok   strength standards");
