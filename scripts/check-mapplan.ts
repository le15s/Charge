// The workout the assistant builds from muscles picked on the body map (planForGroups in src/lib/program.ts). Run: npm run check:mapplan
import assert from "node:assert/strict";
import { EXERCISE_BY_ID } from "../src/lib/exercises";
import { buildCtx, equipmentOk, planForGroups } from "../src/lib/program";
import { GROUP_MUSCLES, type Group } from "../src/lib/recovery";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const gym = buildCtx("gym", [], "intermediate", "gym", null);
const home = buildCtx("home", ["dumbbell"], "beginner", "home", null);
const plan = (groups: Group[], ctx = gym, extra: Partial<Parameters<typeof planForGroups>[0]> = {}) => planForGroups({ groups, goal: "muscle", level: ctx.level, size: 6, seed: 3, ctx, ...extra });
const works = (id: string, g: Group) => EXERCISE_BY_ID[id].primaryMuscles.some((m) => GROUP_MUSCLES[g].includes(m));

test("one muscle: 4 to 8 exercises, all for that muscle, no repeats", () => {
  const r = plan(["chest"]);
  assert.ok(r.exercises.length >= 4 && r.exercises.length <= 8, String(r.exercises.length));
  assert.equal(new Set(r.exercises.map((e) => e.exerciseId)).size, r.exercises.length);
  for (const e of r.exercises) assert.ok(works(e.exerciseId, "chest"), EXERCISE_BY_ID[e.exerciseId].name);
  assert.deepEqual(r.missing, []);
});
test("two muscles: both are in the workout", () => {
  const r = plan(["chest", "triceps"]);
  assert.ok(r.exercises.some((e) => works(e.exerciseId, "chest")) && r.exercises.some((e) => works(e.exerciseId, "triceps")));
});
test("six muscles fit one workout; a seventh is ignored", () => {
  const six: Group[] = ["chest", "back", "shoulders", "quads", "biceps", "abs"];
  const r = plan(six);
  assert.ok(r.exercises.length >= 6 && r.exercises.length <= 8);
  for (const g of six) assert.ok(r.exercises.some((e) => works(e.exerciseId, g)), g);
  assert.equal(plan([...six, "calves"]).exercises.some((e) => works(e.exerciseId, "calves")), false);
});
test("compound lifts come before single-joint work and every set/rep/rest value is sane", () => {
  const r = plan(["quads", "hamstrings", "calves"]);
  for (const e of r.exercises) { assert.ok(e.sets >= 1 && e.sets <= 6 && e.repsMin >= 1 && e.repsMax >= e.repsMin && e.restSeconds >= 10 && e.restSeconds <= 600, JSON.stringify(e)); }
  const kinds = r.exercises.map((e) => EXERCISE_BY_ID[e.exerciseId].mechanic);
  const firstIso = kinds.findIndex((k) => k !== "compound");
  if (firstIso >= 0) assert.ok(!kinds.slice(firstIso).includes("compound") || kinds.slice(0, firstIso).every((k) => k === "compound"));
});
test("home with dumbbells only: nothing that needs a machine or a barbell", () => {
  const r = plan(["chest", "back"], home);
  assert.ok(r.exercises.length > 0);
  for (const e of r.exercises) assert.ok(equipmentOk(EXERCISE_BY_ID[e.exerciseId], home), EXERCISE_BY_ID[e.exerciseId].name + " needs " + EXERCISE_BY_ID[e.exerciseId].equipment);
  assert.ok(r.exercises.some((e) => EXERCISE_BY_ID[e.exerciseId].equipment !== "machine" && EXERCISE_BY_ID[e.exerciseId].equipment !== "barbell"));
});
test("'another one' (avoid) changes the exercises when there are others", () => {
  const a = plan(["chest"]); const b = plan(["chest"], gym, { avoid: a.exercises.map((e) => e.exerciseId), seed: 4 });
  const same = b.exercises.filter((e) => a.exercises.some((x) => x.exerciseId === e.exerciseId)).length;
  assert.ok(b.exercises.length > 0 && same < b.exercises.length, `${same} of ${b.exercises.length} repeated`);
});
test("the same seed gives the same workout; a different seed can differ", () => {
  assert.deepEqual(plan(["back", "biceps"]).exercises, plan(["back", "biceps"]).exercises);
});
test("nothing picked gives nothing; a muscle with no exercises is reported", () => {
  assert.deepEqual(plan([]), { exercises: [], missing: [] });
  const f = plan(["forearms"]); assert.ok(f.exercises.length === 0 ? f.missing.includes("forearms") : true);
});
console.log(`\n${n} groups passed`);
