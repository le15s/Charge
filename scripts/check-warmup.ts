// Checks for the warm-up helper. Run: npm run check:warmup
import assert from "node:assert/strict";
import { canWarmUp, isWarmupLift, movementPrep, nextStyle, suggestWarmup, warmedMuscles, warmupSets } from "../src/lib/warmup";
import { toLite } from "../src/lib/exercises";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const L = (rc: string, equipment: string, muscles: string, timed = false) => ({ rc: rc as never, equipment, muscles, timed });
const w = (a: ReturnType<typeof warmupSets>) => a.map((s) => `${s.weight}x${s.reps}`).join(" ");

test("barbell bench at 100 kg: empty bar, then 40, 60, 80 percent", () => assert.equal(w(warmupSets({ workingWeight: 100, equipment: "Barbell", units: "kg", style: "standard" })), "20x10 40x8 60x5 80x3"));
test("barbell at 60 kg: bar, then 25, 35... never the working weight itself", () => {
  const s = warmupSets({ workingWeight: 60, equipment: "Barbell", units: "kg", style: "standard" });
  assert.equal(s[0].weight, 20); assert.ok(s.every((x) => x.weight! < 60 * 0.95));
  assert.ok(s.every((x) => x.weight! % 2.5 === 0));
});
test("a light barbell lift (25 kg) is just the bar for 8", () => assert.equal(w(warmupSets({ workingWeight: 25, equipment: "Barbell", units: "kg", style: "standard" })), "20x8"));
test("pounds round to 5 and the bar is 45", () => {
  const s = warmupSets({ workingWeight: 225, equipment: "Barbell", units: "lb", style: "standard" });
  assert.equal(s[0].weight, 45); assert.ok(s.every((x) => x.weight! % 5 === 0)); assert.equal(w(s), "45x10 90x8 135x5 180x3");
});
test("dumbbells use 30, 50, 70 percent and round to what they come in (2.5 kg from 30 kg up)", () => {
  assert.equal(w(warmupSets({ workingWeight: 30, equipment: "Dumbbell", units: "kg", style: "standard" })), "10x8 15x5 20x3");
});
test("the quick ramp is two sets and skips the empty bar", () => {
  const s = warmupSets({ workingWeight: 100, equipment: "Barbell", units: "kg", style: "quick" });
  assert.equal(w(s), "50x5 75x3");
});
test("the long ramp adds a single at 85 percent", () => {
  const s = warmupSets({ workingWeight: 200, equipment: "Barbell", units: "kg", style: "long" });
  assert.equal(s.at(-1)!.reps, 1); assert.equal(s.at(-1)!.weight, 170); assert.ok(s.length >= 5);
});
test("every ramp rises and ends under the working weight", () => {
  for (const style of ["standard", "quick", "long"] as const) for (const eq of ["Barbell", "Dumbbell", "Machine", "Cable"]) for (const W of [12, 20, 32.5, 50, 82.5, 140, 220]) {
    const s = warmupSets({ workingWeight: W, equipment: eq, units: "kg", style });
    for (let i = 1; i < s.length; i++) assert.ok(s[i].weight! > s[i - 1].weight!, `${style} ${eq} ${W}: ${w(s)}`);
    assert.ok(s.every((x) => x.weight! < W), `${style} ${eq} ${W}: ${w(s)}`);
  }
});
test("no known working weight: sets without a weight and a hint instead", () => {
  const s = warmupSets({ workingWeight: null, equipment: "Barbell", units: "kg", style: "standard" });
  assert.equal(s.length, 2); assert.ok(s.every((x) => x.weight == null && x.note));
});
test("which lifts get a suggestion by themselves", () => {
  assert.ok(isWarmupLift(L("heavy", "Barbell", "Chest, Triceps")));
  assert.ok(isWarmupLift(L("compound", "Dumbbell", "Chest")));
  assert.ok(!isWarmupLift(L("isolation", "Cable", "Triceps")));
  assert.ok(!isWarmupLift(L("compound", "Bodyweight", "Lats")));
  assert.ok(!isWarmupLift(L("small", "Dumbbell", "Biceps")));
  assert.ok(!isWarmupLift(L("heavy", "Barbell", "Quads", true)));
});
test("on request, any lift with a weight can have one, but not a bodyweight move or a jump", () => {
  assert.ok(canWarmUp(L("isolation", "Cable", "Triceps"))); assert.ok(!canWarmUp(L("compound", "Bodyweight", "Lats"))); assert.ok(!canWarmUp(L("power", "Barbell", "Quads")));
});
test("the real library: bench press, squat and deadlift are suggested, a curl and a push-up are not", () => {
  const get = (id: string) => toLite(id);
  assert.ok(isWarmupLift(get("Barbell_Bench_Press_-_Medium_Grip")), "bench");
  assert.ok(isWarmupLift(get("Barbell_Squat")), "squat");
  assert.ok(isWarmupLift(get("Barbell_Deadlift")), "deadlift");
  assert.ok(!isWarmupLift(get("Barbell_Curl")), "curl");
  assert.ok(!isWarmupLift(get("Pushups")), "push-up");
});
test("a muscle is warm after a set was done on an exercise that works it", () => {
  const warm = warmedMuscles([{ lite: { muscles: "Chest, Triceps" }, sets: [{ done: true }] }, { lite: { muscles: "Lats" }, sets: [{ done: false }] }]);
  assert.ok(warm.has("Chest") && warm.has("Triceps") && !warm.has("Lats"));
});
test("a second chest lift is not suggested once chest is warm; a back lift is", () => {
  const warm = warmedMuscles([{ lite: { muscles: "Chest" }, sets: [{ done: true }] }]);
  assert.equal(suggestWarmup(L("heavy", "Barbell", "Chest, Triceps"), warm, false), false);
  assert.equal(suggestWarmup(L("compound", "Barbell", "Middle back, Lats"), warm, false), true);
});
test("'every time' suggests for every heavy lift anyway, and never for a non-heavy one", () => {
  const warm = new Set(["Chest"]);
  assert.equal(suggestWarmup(L("heavy", "Barbell", "Chest"), warm, true), true);
  assert.equal(suggestWarmup(L("isolation", "Cable", "Chest"), warm, true), false);
});
test("another warm-up cycles standard, quick, long, standard", () => {
  assert.equal(nextStyle("standard"), "quick"); assert.equal(nextStyle("quick"), "long"); assert.equal(nextStyle("long"), "standard");
});
test("movement prep: legs get leg swings and squats, upper body gets arm circles and pull-aparts", () => {
  assert.deepEqual(movementPrep(["Quads", "Glutes"]), ["Leg swings, 10 each leg", "Bodyweight squats, 10"]);
  assert.deepEqual(movementPrep(["Chest"]), ["Arm circles, 10 each way", "Band pull-aparts, 15"]);
  assert.equal(movementPrep(["Quads", "Chest"]).length, 4);
});
console.log(`\n${n} checks passed`);
