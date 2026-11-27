// Checks for the automatic rest times. Run: npm run check:rest
// The rest suggestions must (a) follow the kind of exercise, (b) follow the goal, and (c) never contradict the workout check (goals.ts okRest).
import assert from "node:assert/strict";
import { EXERCISES, EXERCISE_BY_NAME } from "../src/lib/exercises";
import { GOAL_IDS, PROFILES, type Role } from "../src/lib/goals";
import { REST_TABLE, fmtRest, restAfterReplace, restClass, restFor, restForClass, restForGroup, sayRest, type RestClass } from "../src/lib/rest";

const ex = (n: string) => { const e = EXERCISE_BY_NAME[n.toLowerCase()]; assert.ok(e, `exercise not found: ${n}`); return e; };
let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };

/** The workout check calls an exercise "main" (the first big lift), "support" (another big lift) or "accessory" (anything else). A class can land in these roles: */
const ROLES: Record<RestClass, Role[]> = { heavy: ["main", "support"], compound: ["main", "support", "accessory"], isolation: ["accessory"], small: ["accessory"], power: ["main", "support", "accessory"] };

test("every suggestion sits inside the 'no warning' rest band for every role it can have", () => {
  for (const g of GOAL_IDS) for (const c of Object.keys(REST_TABLE[g]) as RestClass[]) for (const role of ROLES[c]) {
    const [lo, hi] = PROFILES[g].okRest[role], v = REST_TABLE[g][c];
    assert.ok(v >= lo && v <= hi, `${g} ${c} ${v}s is outside ${lo}-${hi}s for the ${role} role`);
  }
});

test("heavier kinds of exercise never get less rest than lighter ones, in any goal", () => {
  for (const g of GOAL_IDS) {
    const t = REST_TABLE[g];
    assert.ok(t.heavy >= t.compound && t.compound >= t.isolation && t.isolation >= t.small, `${g}: ${JSON.stringify(t)}`);
  }
});

test("for each kind of exercise the rest follows the goal: strength longest, endurance shortest", () => {
  const order = ["strength", "muscle", "recomp", "maintain", "lose", "endurance"] as const;
  for (const c of ["heavy", "compound", "isolation", "small", "power"] as RestClass[]) {
    for (let i = 1; i < order.length; i++) assert.ok(REST_TABLE[order[i - 1]][c] >= REST_TABLE[order[i]][c], `${c}: ${order[i - 1]} < ${order[i]}`);
    assert.ok(REST_TABLE.strength[c] > REST_TABLE.endurance[c]);
  }
});

test("well-known exercises land in the right class", () => {
  const want: [string, RestClass][] = [
    ["Barbell Squat", "heavy"], ["Barbell Bench Press", "heavy"], ["Barbell Bench Press - Medium Grip", "heavy"], ["Barbell Deadlift", "heavy"], ["Romanian Deadlift", "heavy"],
    ["Leg Press", "heavy"], ["Bent Over Barbell Row", "heavy"], ["Barbell Shoulder Press", "heavy"],
    ["Dumbbell Bench Press", "compound"], ["Pullups", "compound"], ["Wide-Grip Lat Pulldown", "compound"], ["Bodyweight Squat", "compound"], ["Pushups", "compound"], ["Close-Grip Barbell Bench Press", "compound"],
    ["Dumbbell Flyes", "isolation"], ["Leg Extensions", "isolation"], ["Lying Leg Curls", "isolation"], ["Barbell Shrug", "isolation"],
    ["Dumbbell Bicep Curl", "small"], ["Hammer Curl", "small"], ["Triceps Pushdown", "small"], ["Side Lateral Raise", "small"], ["Standing Calf Raises", "small"], ["Cable Crunch", "small"], ["Plank", "small"],
    ["Clean and Jerk", "power"], ["Box Jump (Multiple Response)", "power"],
  ];
  for (const [name, cls] of want) assert.equal(restClass(ex(name)), cls, `${name}`);
});

test("the rest time follows the goal for one exercise (a squat: 3:30 for strength, 1:00 for endurance)", () => {
  assert.equal(restFor(ex("Barbell Squat"), "strength").seconds, 210);
  assert.equal(restFor(ex("Barbell Squat"), "muscle").seconds, 150);
  assert.equal(restFor(ex("Barbell Squat"), "endurance").seconds, 60);
  assert.equal(restFor(ex("Dumbbell Bicep Curl"), "muscle").seconds, 60);
  assert.equal(restFor(ex("Dumbbell Bicep Curl"), null).seconds, 60, "a missing goal counts as muscle");
});

test("every exercise in the library gets a sensible rest in every goal", () => {
  const counts: Record<string, number> = {};
  for (const e of EXERCISES) {
    counts[restClass(e)] = (counts[restClass(e)] ?? 0) + 1;
    for (const g of GOAL_IDS) { const r = restFor(e, g); assert.ok(Number.isInteger(r.seconds) && r.seconds >= 10 && r.seconds <= 900, `${e.name} ${g} ${r.seconds}`); assert.ok(r.why.length > 20); }
  }
  console.log("      classes:", JSON.stringify(counts));
});

test("formatting", () => {
  assert.equal(fmtRest(150), "2:30"); assert.equal(fmtRest(45), "0:45"); assert.equal(fmtRest(60), "1:00");
  assert.equal(sayRest(150), "2 min 30 s"); assert.equal(sayRest(120), "2 min"); assert.equal(sayRest(45), "45 s");
});

test("the browser's shortcut (the kind of exercise) gives the same rest as the full exercise", () => {
  for (const e of EXERCISES.slice(0, 300)) for (const g of GOAL_IDS) assert.equal(restForClass(restClass(e), g), restFor(e, g).seconds);
});

test("replacing an exercise: 'auto' stays auto, a rest the person chose is kept", () => {
  const squat = ex("Barbell Squat"), curl = ex("Dumbbell Bicep Curl");
  assert.equal(restAfterReplace(squat, curl, restFor(squat, "muscle").seconds, "muscle"), restFor(curl, "muscle").seconds, "an automatic rest follows the new exercise");
  assert.equal(restAfterReplace(squat, curl, null, "muscle"), restFor(curl, "muscle").seconds, "no rest yet: the automatic one");
  assert.equal(restAfterReplace(squat, curl, 200, "muscle"), 200, "a rest the person set stays");
});

test("after a superset the rest is the longest of its exercises' rests (the hardest lift decides)", () => {
  const row = ex("Bent Over Barbell Row"), curl = ex("Dumbbell Bicep Curl");
  for (const g of GOAL_IDS) {
    assert.equal(restForGroup([restClass(row), restClass(curl)], g), Math.max(restFor(row, g).seconds, restFor(curl, g).seconds));
    assert.equal(restForGroup([restClass(curl)], g), restFor(curl, g).seconds, "a group of one is just the exercise");
  }
  assert.equal(restForGroup([restClass(curl), restClass(row)], "muscle"), 150, "order does not matter");
});

console.log(`\n${n} checks passed`);
