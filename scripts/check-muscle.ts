// Checks for the muscle-balance engine and the swap suggestions. Run: npm run check:muscle
// They use the exercise library, so they fail if a rule drifts (for example a lower-body tip on an upper-body day).
import assert from "node:assert/strict";
import { fitReport } from "../src/lib/fit-report";
import { EXERCISE_BY_NAME } from "../src/lib/exercises";
import { muscleReport, type WIn } from "../src/lib/muscle-load";
import { buildCtx } from "../src/lib/program";
import { swapOptions } from "../src/lib/swap";

const id = (n: string) => { const e = EXERCISE_BY_NAME[n.toLowerCase()]; assert.ok(e, `exercise not found: ${n}`); return e.id; };
const w = (name: string, list: [string, number, number, number, boolean?][]): WIn => ({ name, exercises: list.map(([n, s, a, b, l]) => ({ exerciseId: id(n), sets: s, repsMin: a, repsMax: b, restSeconds: null, linkNext: !!l })) });
const gym = buildCtx("gym", ["dumbbells", "barbell", "bench", "pullup_bar", "machines", "cables"], "intermediate", "any", null);
const home = buildCtx("home", ["dumbbells", "bench"], "beginner", "any", null);
const ids = (r: ReturnType<typeof muscleReport>, i = 0) => r.workouts[i].findings.map((f) => f.id);
let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };

const upper = w("Upper", [["Barbell Bench Press - Medium Grip", 4, 6, 10], ["Bent Over Barbell Row", 4, 6, 10], ["Dumbbell Shoulder Press", 3, 8, 12], ["Dumbbell Bicep Curl", 3, 10, 12], ["Triceps Pushdown", 3, 10, 12]]);
test("an upper-body day is not told it has no leg work", () => {
  const r = muscleReport({ goal: "muscle", ctx: gym, workouts: [upper] });
  assert.ok(!ids(r).some((x) => x.startsWith("m-none")), ids(r).join());
});

const fullNoBack = w("Full", [["Barbell Squat", 4, 6, 10], ["Barbell Bench Press - Medium Grip", 3, 6, 10], ["Dumbbell Shoulder Press", 3, 8, 12], ["Romanian Deadlift", 3, 8, 10], ["Dumbbell Bicep Curl", 2, 10, 12]]);
test("a full-body workout without a back exercise says so and suggests one", () => {
  const r = muscleReport({ goal: "muscle", ctx: gym, workouts: [fullNoBack] });
  const f = r.workouts[0].findings.find((x) => x.id === "m-none-back");
  assert.ok(f, ids(r).join());
  assert.ok(f!.picks && f!.picks.length > 0 && f!.picks.every((p) => p.muscles.toLowerCase().includes("back")));
});

test("19 chest sets in one workout is flagged as too much", () => {
  const r = muscleReport({ goal: "muscle", ctx: gym, workouts: [w("Chest", [["Barbell Bench Press - Medium Grip", 5, 6, 10], ["Incline Dumbbell Press", 5, 8, 12], ["Dumbbell Flyes", 5, 10, 15], ["Pushups", 4, 10, 20]])] });
  assert.ok(ids(r).includes("m-over-chest"), ids(r).join());
});

test("two exercises with the same movement for one muscle get a swap suggestion", () => {
  const r = muscleReport({ goal: "muscle", ctx: gym, workouts: [w("Push", [["Barbell Bench Press - Medium Grip", 4, 6, 10], ["Pushups", 3, 10, 15], ["Dumbbell Shoulder Press", 3, 8, 12]])] });
  const f = r.workouts[0].findings.find((x) => x.id === "m-dupe-chest");
  assert.ok(f, ids(r).join());
  const p = f!.picks![0];
  assert.equal(p.kind, "swap");
  assert.ok(p.replaceId && p.exerciseId !== p.replaceId);
});

test("sets per week follow the pace: 3 workouts done 6 times a week doubles the sets", () => {
  const plan = [w("Push", [["Barbell Bench Press - Medium Grip", 4, 6, 10]]), w("Pull", [["Bent Over Barbell Row", 4, 6, 10]]), w("Legs", [["Barbell Squat", 4, 6, 10]])];
  const one = muscleReport({ goal: "muscle", ctx: gym, workouts: plan, picks: false }).plan!;
  const two = muscleReport({ goal: "muscle", ctx: gym, workouts: plan, picks: false, perWeek: { days: 6, source: "test" } }).plan!;
  assert.equal(one.unit, "round"); assert.equal(two.unit, "week");
  const chest = (p: typeof one) => p.stats.find((s) => s.group === "chest")!.direct;
  assert.equal(chest(one), 4); assert.equal(chest(two), 8);
});

test("a muscle note turns 'fits' into 'mostly fits', never into a warning", () => {
  const ok = fitReport({ goal: "muscle", level: "intermediate", ctx: gym, workouts: [fullNoBack] });
  assert.notEqual(ok.verdict, "off");
  assert.ok(ok.workouts[0].muscleTips > 0);
});

test("swap options keep the muscles, skip what is already in the workout, and never swap into the wrong shape", () => {
  const push = w("Push", [["Barbell Bench Press - Medium Grip", 4, 6, 10], ["Pushups", 3, 10, 15], ["Dumbbell Shoulder Press", 3, 8, 12], ["Side Lateral Raise", 3, 12, 15], ["Triceps Pushdown", 3, 10, 15]]);
  const have = new Set(push.exercises.map((e) => e.exerciseId));
  const o = swapOptions({ goal: "muscle", level: "intermediate", ctx: gym, workout: push.exercises, index: 1 });
  assert.ok(o.length >= 2);
  for (const x of o) for (const it of x.items) assert.ok(!have.has(it.exerciseId), `${it.name} is already in the workout`);
  const lateral = swapOptions({ goal: "muscle", level: "intermediate", ctx: gym, workout: push.exercises, index: 3 });
  for (const x of lateral) if (x.kind === "single") assert.ok(!/press/i.test(x.title), `a press should not replace a lateral raise: ${x.title}`);
});

test("the first big lift is never offered as part of a superset, and a strength plan keeps free-weight main lifts", () => {
  const push = w("Push", [["Barbell Bench Press - Medium Grip", 4, 3, 6], ["Dumbbell Shoulder Press", 3, 8, 12], ["Triceps Pushdown", 3, 10, 15]]);
  const o = swapOptions({ goal: "strength", level: "intermediate", ctx: gym, workout: push.exercises, index: 0 });
  assert.ok(o.every((x) => x.kind === "single"));
  assert.ok(o.every((x) => !/push-?up/i.test(x.title)), o.map((x) => x.title).join());
});

test("a row already in a superset is not offered another", () => {
  const rows = w("Arms", [["Barbell Bench Press - Medium Grip", 4, 6, 10], ["Dumbbell Bicep Curl", 3, 10, 12, true], ["Triceps Pushdown", 3, 10, 12]]);
  const o = swapOptions({ goal: "muscle", level: "intermediate", ctx: gym, workout: rows.exercises, index: 1 });
  assert.ok(o.every((x) => x.kind === "single"));
});

test("a swap between a timed and a rep-based exercise uses the right numbers", () => {
  const rows = w("Core", [["Plank", 3, 30, 60], ["Barbell Squat", 3, 6, 10]]);
  const o = swapOptions({ goal: "muscle", level: "intermediate", ctx: home, workout: rows.exercises, index: 0 });
  for (const x of o) for (const it of x.items) if (!it.timed) assert.ok(it.repsMax <= 60 && it.repsMin >= 5, `${it.name} ${it.repsMin}-${it.repsMax}`);
});

// ---- v14: the parts of a muscle (src/lib/heads.ts) and the rest that follows the exercise (src/lib/rest.ts) ----
import { HEADS, headsOf, mainHeads, type HeadKey } from "../src/lib/heads";
import { restClass, restFor } from "../src/lib/rest";
import { EXERCISE_BY_ID } from "../src/lib/exercises";

const planIds = (r: ReturnType<typeof muscleReport>) => (r.plan?.findings ?? []).map((f) => f.id);
const partsOf = (r: ReturnType<typeof muscleReport>, group: string) => r.plan!.stats.find((s) => s.group === group)!.heads!.heads;

test("a bench press and an incline press are counted as two different parts of the chest", () => {
  const a = w("A", [["Barbell Bench Press - Medium Grip", 4, 6, 10], ["Dumbbell Flyes", 3, 10, 12]]);
  const b = w("B", [["Incline Dumbbell Press", 4, 8, 12], ["Cable Crossover", 3, 10, 15]]);
  const r = muscleReport({ goal: "muscle", ctx: gym, workouts: [a, b] });
  const [upper, mid] = partsOf(r, "chest");
  assert.equal(upper.key, "chest.upper"); assert.equal(mid.key, "chest.mid");
  assert.ok(upper.main > 0 && mid.main > upper.main, JSON.stringify([upper.main, mid.main]));
  assert.ok(!planIds(r).includes("p-head-chest.upper"), "an incline press is in the plan, so no upper-chest tip");
});

test("a chest plan with no incline work is told about the upper chest, with an incline exercise to add", () => {
  const a = w("A", [["Barbell Bench Press - Medium Grip", 4, 6, 10], ["Dumbbell Flyes", 3, 10, 12]]);
  const b = w("B", [["Dumbbell Bench Press", 4, 8, 12], ["Cable Crossover", 3, 10, 15]]);
  const r = muscleReport({ goal: "muscle", ctx: gym, workouts: [a, b] });
  const f = r.plan!.findings.find((x) => x.id === "p-head-chest.upper");
  assert.ok(f, planIds(r).join());
  assert.ok(f!.picks && f!.picks.length > 0, "needs something to add");
  for (const p of f!.picks!) assert.ok(mainHeads(headsOf(EXERCISE_BY_ID[p.exerciseId])).includes("chest.upper"), `${p.name} is not an upper-chest exercise`);
});

test("triceps done only with the arm by the side are told about the long head; an overhead extension fixes it", () => {
  const base = [["Barbell Bench Press - Medium Grip", 4, 6, 10], ["Triceps Pushdown", 4, 10, 12]] as [string, number, number, number][];
  const none = muscleReport({ goal: "muscle", ctx: gym, workouts: [w("A", base), w("B", [...base, ["Dips - Triceps Version", 3, 8, 12]])] });
  assert.ok(planIds(none).includes("p-head-triceps.long"), planIds(none).join());
  const fixed = muscleReport({ goal: "muscle", ctx: gym, workouts: [w("A", base), w("B", [...base, ["Cable Rope Overhead Triceps Extension", 3, 10, 12]])] });
  assert.ok(!planIds(fixed).includes("p-head-triceps.long"), planIds(fixed).join());
});

test("a part is only mentioned when the muscle gets enough sets, and never more than two part tips at once", () => {
  const few = muscleReport({ goal: "muscle", ctx: gym, workouts: [w("A", [["Barbell Bench Press - Medium Grip", 2, 6, 10], ["Barbell Squat", 3, 6, 10]]), w("B", [["Dumbbell Bench Press", 2, 6, 10], ["Romanian Deadlift", 3, 8, 10]])] });
  assert.ok(!planIds(few).includes("p-head-chest.upper"), "4 chest sets are too few to talk about the upper chest");
  const lots = muscleReport({ goal: "muscle", ctx: gym, workouts: [w("A", [["Barbell Bench Press - Medium Grip", 4, 6, 10], ["Dumbbell Shoulder Press", 4, 8, 12], ["Triceps Pushdown", 4, 10, 12], ["Lying Leg Curls", 4, 10, 12], ["Standing Calf Raises", 4, 10, 15]]), w("B", [["Dumbbell Bench Press", 4, 8, 12], ["Barbell Shoulder Press", 4, 8, 12], ["Triceps Pushdown", 4, 10, 12], ["Romanian Deadlift", 4, 8, 10], ["Wide-Grip Lat Pulldown", 4, 8, 12]])] });
  assert.ok(planIds(lots).filter((x) => x.startsWith("p-head-")).length <= 2, planIds(lots).join());
});

test("a swap for an incline press keeps the upper chest first, and says so", () => {
  const rows = w("Push", [["Barbell Bench Press - Medium Grip", 4, 6, 10], ["Incline Dumbbell Press", 3, 8, 12], ["Dumbbell Shoulder Press", 3, 8, 12]]);
  const o = swapOptions({ goal: "muscle", level: "intermediate", ctx: gym, workout: rows.exercises, index: 1 });
  assert.ok(o.length > 0);
  const first = o.find((x) => x.kind === "single")!;
  assert.ok(mainHeads(headsOf(EXERCISE_BY_ID[first.items[0].exerciseId])).includes("chest.upper" as HeadKey), first.title);
  assert.ok(first.why.some((l) => /upper chest/i.test(l)), first.why.join(" | "));
});

test("a swap keeps the rest only when the new exercise needs the same kind of rest", () => {
  const rows = w("Mixed", [["Barbell Squat", 4, 6, 10], ["Dumbbell Bicep Curl", 3, 10, 12]]);
  rows.exercises[1].restSeconds = 45; // the person's own choice for a curl
  const o = swapOptions({ goal: "muscle", level: "intermediate", ctx: gym, workout: rows.exercises, index: 1 });
  for (const x of o.filter((y) => y.kind === "single")) {
    const e = EXERCISE_BY_ID[x.items[0].exerciseId];
    const same = restClass(e) === restClass(EXERCISE_BY_ID[rows.exercises[1].exerciseId]);
    assert.equal(x.items[0].restSeconds, same ? 45 : restFor(e, "muscle").seconds, `${e.name}`);
  }
});

test("every pick or swap that adds an exercise comes with the rest that suits it", () => {
  const r = muscleReport({ goal: "strength", ctx: gym, workouts: [fullNoBack] });
  const picks = r.workouts[0].findings.flatMap((f) => f.picks ?? []);
  assert.ok(picks.length > 0);
  for (const p of picks.filter((x) => x.kind === "add")) assert.equal(p.restSeconds, restFor(EXERCISE_BY_ID[p.exerciseId], "strength").seconds, p.name);
});

console.log(`\n${n} checks passed`);
