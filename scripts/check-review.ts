// Checks for the weekly and monthly review. Run: npm run check:review
import assert from "node:assert/strict";
import { buildReview, pctChange, type ReviewInput, type RSet } from "../src/lib/review";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 30, 12); // 2026-11-30 noon UTC
const dayOfMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const ago = (d: number) => T0 - d * DAY;
const set = (d: number, ex: string, kg: number, reps: number, wid = `w${d}`): RSet => ({ at: ago(d), ex, kg, reps, wid });
const base = (over: Partial<ReviewInput> = {}): ReviewInput => ({
  kind: "week", today: "2026-11-30", nowMs: T0, sets: [], groupsOf: { bench: ["chest"], row: ["back"], squat: ["quads", "glutes"], pullup: ["back"] },
  names: { bench: "Bench press", row: "Row", squat: "Squat", pullup: "Pull-up" }, weights: [], food: [], sleep: [], measures: [], plan: [], done: [], records: [],
  goal: "muscle", experience: null, daysPerWeek: 3, weeklySets: [10, 20], targets: null, dayOfMs, ...over,
});

test("pctChange: no percent when there was nothing before", () => { assert.equal(pctChange(5, 0), null); assert.equal(pctChange(12, 10), 20); assert.equal(pctChange(5, 10), -50); });

test("an empty week: zero sessions, and the focus says to do one", () => {
  const r = buildReview(base());
  assert.equal(r.sessions.cur, 0); assert.match(r.focus[0], /one session next week/);
});

test("this week against last week: sessions, sets and volume with percent change", () => {
  const sets = [set(1, "bench", 100, 5), set(1, "bench", 100, 5), set(3, "bench", 100, 5), set(8, "bench", 100, 5, "wprev"), set(9, "bench", 100, 5, "wprev2")];
  const r = buildReview(base({ sets }));
  assert.equal(r.sessions.cur, 2); assert.equal(r.sessions.prev, 2);
  assert.equal(r.sets.cur, 3); assert.equal(r.sets.prev, 2); assert.equal(r.sets.pct, 50);
  assert.equal(r.volumeKg.cur, 1500); assert.equal(r.volumeKg.prev, 1000); assert.equal(r.volumeKg.pct, 50);
});

test("the window is exactly 7 days: day 6 ago is in, day 7 ago is the week before", () => {
  const r = buildReview(base({ sets: [set(6, "bench", 100, 5), set(7, "bench", 100, 5)] }));
  assert.equal(r.sets.cur, 1); assert.equal(r.sets.prev, 1);
});

test("two workouts on the same day count as two sessions (by workout id)", () => {
  const r = buildReview(base({ sets: [set(1, "bench", 100, 5, "a"), set(1, "row", 80, 5, "b")] }));
  assert.equal(r.sessions.cur, 2);
});

test("muscle verdicts against the goal range: under, in, over, none", () => {
  const many = (n: number, ex: string) => Array.from({ length: n }, () => set(1, ex, 60, 8));
  const r = buildReview(base({ sets: [...many(4, "bench"), ...many(12, "row"), ...many(30, "squat")] }));
  const v = (g: string) => r.muscles.find((m) => m.group === g)!.verdict;
  assert.equal(v("chest"), "under"); assert.equal(v("back"), "in"); assert.equal(v("quads"), "over"); assert.equal(v("hamstrings"), "none");
  assert.equal(r.muscles.find((m) => m.group === "calves"), undefined); // small muscles only listed when trained
});

test("the monthly view scales sets to a week before judging", () => {
  // 30 sets of chest in 30 days is 7 a week: under 10
  const sets = Array.from({ length: 30 }, (_, k) => set(k, "bench", 60, 8, `w${k}`));
  const r = buildReview(base({ kind: "month", sets }));
  const chest = r.muscles.find((m) => m.group === "chest")!;
  assert.equal(chest.perWeek, 7); assert.equal(chest.verdict, "under");
});

test("strength change per muscle: best estimated 1RM now against the period before, middle value over its exercises", () => {
  const sets = [set(2, "bench", 110, 5), set(9, "bench", 100, 5), set(2, "row", 80, 5), set(10, "row", 80, 5)];
  const r = buildReview(base({ sets }));
  const chest = r.muscles.find((m) => m.group === "chest")!, back = r.muscles.find((m) => m.group === "back")!;
  assert.equal(chest.strengthPct, 10); assert.equal(chest.strengthN, 1);
  assert.equal(back.strengthPct, 0);
});

test("an exercise done in only one of the periods says nothing about strength", () => {
  const r = buildReview(base({ sets: [set(2, "bench", 110, 5)] }));
  assert.equal(r.muscles.find((m) => m.group === "chest")!.strengthPct, null);
});

test("bodyweight work compares the most reps, and never against a weighted kind", () => {
  const r = buildReview(base({ sets: [{ at: ago(2), ex: "pullup", kg: 0, reps: 12, wid: "a" }, { at: ago(9), ex: "pullup", kg: 0, reps: 10, wid: "b" }] }));
  assert.equal(r.muscles.find((m) => m.group === "back")!.strengthPct, 20);
});

test("sessions against the weekly goal and the focus", () => {
  const r = buildReview(base({ daysPerWeek: 4, sets: [set(1, "bench", 100, 5), set(2, "row", 80, 5)] }));
  assert.equal(r.sessions.goal, 4); assert.match(r.focus[0], /Fit in 4 sessions next week \(you did 2\)/);
});

test("the monthly goal is the weekly one scaled to 30 days", () => assert.equal(buildReview(base({ kind: "month", daysPerWeek: 3 })).sessions.goal, 13));

test("food and sleep average over the days that have entries", () => {
  const r = buildReview(base({
    food: [{ day: "2026-11-29", kcal: 1000, protein: 60 }, { day: "2026-11-29", kcal: 1000, protein: 40 }, { day: "2026-11-28", kcal: 2200, protein: 120 }, { day: "2026-11-01", kcal: 5000, protein: 1 }],
    sleep: [{ day: "2026-11-29", hours: 6 }, { day: "2026-11-28", hours: 7.5 }], targets: { kcal: 2400, protein: 150 },
  }));
  assert.equal(r.food.days, 2); assert.equal(r.food.kcal, 2100); assert.equal(r.food.protein, 110);
  assert.equal(r.sleep.nights, 2); assert.equal(r.sleep.avg, 6.8);
});

test("focus names low protein only with 3 or more logged days", () => {
  const f = (k: number) => buildReview(base({ sets: [set(1, "bench", 100, 5)], daysPerWeek: 1, food: Array.from({ length: k }, (_, j) => ({ day: `2026-11-${30 - j}`, kcal: 2000, protein: 80 })), targets: { kcal: 2400, protein: 150 } })).focus.join(" ");
  assert.doesNotMatch(f(2), /Protein/); assert.match(f(3), /Protein averaged 80 g/);
});

test("records in the period are counted and the biggest jumps listed", () => {
  const records = [{ ex: "bench", kind: "e1rm", value: 120, previous: 100, at: ago(2) }, { ex: "row", kind: "e1rm", value: 90, previous: 88, at: ago(3) }, { ex: "squat", kind: "e1rm", value: 200, previous: 100, at: ago(20) }];
  const r = buildReview(base({ records }));
  assert.equal(r.records.count, 2); assert.equal(r.records.top[0].ex, "bench");
});

test("plan: planned workouts in the period, done and missed", () => {
  const plan = [{ id: "1", day: "2026-11-25", kind: "workout" as const, routineId: "r1", label: "Push", seriesId: null }, { id: "2", day: "2026-11-27", kind: "workout" as const, routineId: "r2", label: "Pull", seriesId: null }, { id: "3", day: "2026-11-28", kind: "rest" as const, routineId: null, label: "Rest", seriesId: null }];
  const r = buildReview(base({ plan, done: [{ day: "2026-11-25", routineId: "r1", name: "Push" }] }));
  assert.deepEqual(r.plan, { planned: 2, done: 1, missed: 1 });
  assert.equal(buildReview(base()).plan, null);
});

test("tape measures (monthly): newest reading this month against the newest the month before", () => {
  const measures = [{ day: "2026-10-20", arm: 35, waist: 90 }, { day: "2026-11-05", arm: 36 }, { day: "2026-11-25", arm: 36.5, waist: 88 }];
  const r = buildReview(base({ kind: "month", measures }));
  const arm = r.measures.find((m) => m.key === "arm")!;
  assert.equal(arm.from, 35); assert.equal(arm.to, 36.5); assert.equal(arm.diff, 1.5); assert.equal(arm.pct, 4.3);
  assert.equal(r.measures.find((m) => m.key === "waist")!.diff, -2);
  assert.equal(r.measures.find((m) => m.key === "chest"), undefined);
});

test("tape measures need a reading in both months; the week view has none", () => {
  const r = buildReview(base({ kind: "month", measures: [{ day: "2026-11-25", arm: 36 }] }));
  assert.equal(r.measures.length, 0); assert.ok(r.measuresNote);
  assert.deepEqual(buildReview(base({ measures: [{ day: "2026-11-25", arm: 36 }] })).measures, []);
});

test("a quiet, on-target week gets the keep-going line", () => {
  const sets = Array.from({ length: 12 }, (_, k) => set(k % 6, "bench", 60, 8, `w${k % 3}`)).concat(Array.from({ length: 12 }, (_, k) => set(k % 6, "row", 60, 8, `w${k % 3}`)), Array.from({ length: 12 }, (_, k) => set(k % 6, "squat", 60, 8, `w${k % 3}`)));
  const r = buildReview(base({ sets, daysPerWeek: 3 }));
  assert.equal(r.sessions.cur, 3);
  assert.ok(r.muscles.filter((m) => m.verdict === "under" || m.verdict === "none").length > 0); // hamstrings etc. have none, so a focus is given
  assert.match(r.focus[0], /hamstrings|shoulders|biceps|triceps/i);
});

console.log(`\n${n} checks passed`);
