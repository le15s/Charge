// Checks for personal records (src/lib/records.ts). Run: npm run check:records
// The one that matters most is the last: the "PR" marks shown while training and the "new records" shown after finishing must always agree.
import assert from "node:assert/strict";
import { KIND_ORDER, analyse, beats, bestOf, liveRecords, mergeBest, showValue, type Best, type RecordKind, type Row, type SetRow } from "../src/lib/records";
import { e1rm } from "../src/lib/units";
import { dayKey, monthCells, weekStart, weeklyTotals, weeksInARow } from "../src/lib/weeks";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const set = (weightKg: number | null, reps: number | null, kind = "normal", extra: Partial<SetRow> = {}): SetRow => ({ weightKg, reps, kind, ...extra });
const near = (a: number | undefined, b: number) => assert.ok(a != null && Math.abs(a - b) < 1e-9, `${a} should be ${b}`);

test("weighted sets give the heaviest weight and the estimated 1RM", () => {
  const b = bestOf([set(60, 10), set(80, 5), set(70, 8)], false);
  assert.equal(b.weight, 80);
  near(b.e1rm, Math.max(e1rm(60, 10), e1rm(80, 5), e1rm(70, 8)));
  assert.equal(b.reps, undefined, "a weighted exercise has no 'most reps' record");
  assert.equal(b.hold, undefined);
});

test("the estimate is the same as the rest of the site, and counts at most 12 reps", () => {
  near(bestOf([set(50, 30)], false).e1rm, 50 * (1 + 12 / 30));
  near(bestOf([set(100, 1)], false).e1rm, e1rm(100, 1));
});

test("bodyweight sets give the most reps; timed holds give the longest hold", () => {
  assert.deepEqual(bestOf([set(null, 12), set(0, 15), set(null, 9)], false), { reps: 15 });
  assert.deepEqual(bestOf([set(null, 45), set(null, 62)], true), { hold: 62 });
  // a pull-up done with added weight and without: both kinds are kept apart
  const mixed = bestOf([set(null, 12), set(10, 6)], false);
  assert.equal(mixed.reps, 12); assert.equal(mixed.weight, 10);
});

test("warm-ups, skipped sets, empty reps and assisted (minus) weights never count", () => {
  assert.deepEqual(bestOf([set(200, 5, "warmup"), set(null, null, "skipped")], false), {});
  assert.deepEqual(bestOf([set(100, 0), set(100, null)], false), {});
  assert.deepEqual(bestOf([set(-30, 10)], false), {}, "a bigger minus number is not a stronger lift");
  assert.equal(bestOf([set(60, 8), set(100, 5, "warmup")], false).weight, 60);
  // drop sets and sets to failure are working sets
  assert.equal(bestOf([set(60, 8, "failure"), set(50, 10, "drop")], false).weight, 60);
});

test("a set logged per side counts each side, and the better side shows", () => {
  const b = bestOf([set(20, 10, "normal", { weightKgR: 25, repsR: 8 })], false);
  assert.equal(b.weight, 25);
  near(b.e1rm, Math.max(e1rm(20, 10), e1rm(25, 8)));
  assert.deepEqual(bestOf([set(null, 10, "normal", { weightKgR: null, repsR: 12 })], false), { reps: 12 });
});

test("beats: higher only, kinds the person already had, equal is not a record", () => {
  const before: Best = { weight: 100, e1rm: 116.67 };
  assert.deepEqual(beats(before, { weight: 102.5, e1rm: 119 }), ["weight", "e1rm"]);
  assert.deepEqual(beats(before, { weight: 100, e1rm: 116.67 }), [], "equal");
  assert.deepEqual(beats(before, { weight: 100, e1rm: 118 }), ["e1rm"], "more reps at the same weight is an e1RM record only");
  assert.deepEqual(beats(before, { reps: 30 }), [], "a kind never logged before is a starting point, not a record");
  assert.deepEqual(beats(undefined, { weight: 500 }), [], "the first time ever is not a record");
  assert.deepEqual(beats(before, { weight: 100 + 1e-9 }), [], "float noise is not a record");
});

test("mergeBest keeps the better of each kind", () => {
  assert.deepEqual(mergeBest({ weight: 80, e1rm: 90 }, { weight: 85, reps: 5 }), { weight: 85, e1rm: 90, reps: 5 });
  assert.deepEqual(mergeBest(undefined, undefined), {});
});

test("live marks: a set that beats the past and the sets before it in the same workout", () => {
  const before: Best = { weight: 100, e1rm: 110 };
  const sets = [
    { id: "a", ...set(100, 3) },   // e1RM 110: equal to before, no record
    { id: "b", ...set(102.5, 3) }, // heavier: weight and e1RM
    { id: "c", ...set(102.5, 3) }, // the same again: not a record
    { id: "d", ...set(102.5, 5) }, // more reps at that weight: e1RM only
    { id: "e", ...set(80, 8, "warmup") },
  ];
  const m = liveRecords(before, sets, false);
  assert.deepEqual([...m.keys()], ["b", "d"]);
  assert.deepEqual(m.get("b"), ["weight", "e1rm"]);
  assert.deepEqual(m.get("d"), ["e1rm"]);
  assert.equal(liveRecords(undefined, sets, false).size, 0, "no past means no marks");
});

test("analyse: first time is the starting point, later improvements are events, one per workout", () => {
  const rows: Row[] = [];
  const add = (wid: string, at: number, ex: string, s: SetRow, timed = false) => rows.push({ ...s, wid, at, ex, timed });
  add("w1", 1000, "bench", set(60, 10)); add("w1", 1000, "bench", set(65, 8));
  add("w2", 2000, "bench", set(65, 8)); // same as before: nothing
  add("w3", 3000, "bench", set(70, 5)); add("w3", 3000, "bench", set(72.5, 3)); // two heavier sets in one workout: one event
  add("w3", 3000, "plank", set(null, 40), true);
  add("w4", 4000, "plank", set(null, 55), true);
  add("w4", 4000, "bench", set(100, 5, "warmup")); // only a warm-up: nothing
  const { byExercise, events } = analyse(rows.reverse()); // order of the rows must not matter
  const bench = byExercise.get("bench")!;
  assert.equal(bench.best.weight, 72.5); assert.equal(bench.when.weight, 3000);
  assert.equal(bench.sessions, 3, "the warm-up-only visit is not a session");
  assert.equal(bench.lastAt, 3000);
  // w3 was heavier (72.5 vs 65 kg) but for fewer reps: its estimated 1RM (81.7) is below the 82.3 of 65 kg x 8, so only the weight is a record
  const kinds = events.filter((e) => e.ex === "bench").map((e) => `${e.wid}:${e.kind}:${e.previous}->${e.value}`);
  assert.deepEqual(kinds, ["w3:weight:65->72.5"]);
  near(bench.best.e1rm, e1rm(65, 8));
  // more reps at the same weight is an estimated-1RM record and nothing else
  const more = analyse([{ ...set(50, 8), wid: "a", at: 1, ex: "row", timed: false }, { ...set(50, 10), wid: "b", at: 2, ex: "row", timed: false }]).events;
  assert.deepEqual(more.map((e) => e.kind), ["e1rm"]);
  const plank = events.filter((e) => e.ex === "plank");
  assert.equal(plank.length, 1); assert.equal(plank[0].kind, "hold"); assert.equal(plank[0].previous, 40); assert.equal(plank[0].value, 55);
  assert.equal(byExercise.get("plank")!.timed, true);
});

test("showValue reads naturally in kg, lb, reps and seconds", () => {
  const kg = (v: number) => v, lb = (v: number) => Math.round(v * 2.20462 * 10) / 10;
  assert.equal(showValue("weight", 100, kg, "kg"), "100 kg");
  assert.equal(showValue("e1rm", 116.6666, kg, "kg"), "116.7 kg");
  assert.equal(showValue("weight", 100, lb, "lb"), "220.5 lb");
  assert.equal(showValue("reps", 1, kg, "kg"), "1 rep"); assert.equal(showValue("reps", 15, kg, "kg"), "15 reps");
  assert.equal(showValue("hold", 62, kg, "kg"), "62 s");
});

// Dates below are built with the local constructor (year, month 0-11, day, hour), so these checks give the same answer in any time zone.
const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const NOW = new Date(2026, 10, 24, 12); // Tuesday 24 November 2026

test("weeks start on Monday, also for a Sunday night", () => {
  assert.equal(dayKey(weekStart(new Date(2026, 10, 24))), "2026-11-23");
  assert.equal(dayKey(weekStart(new Date(2026, 10, 29, 23, 59))), "2026-11-23", "Sunday belongs to the week before it");
  assert.equal(dayKey(weekStart(new Date(2026, 10, 30))), "2026-11-30");
  assert.equal(dayKey(weekStart(new Date(2027, 0, 1))), "2026-12-28", "across a new year");
});

test("streak: weeks in a row with at least one workout", () => {
  assert.equal(weeksInARow([at(2026, 11, 23), at(2026, 11, 17), at(2026, 11, 10)], NOW), 3);
  assert.equal(weeksInARow([at(2026, 11, 23), at(2026, 11, 3)], NOW), 1, "a missed week breaks it");
  assert.equal(weeksInARow([at(2026, 11, 17), at(2026, 11, 10)], NOW), 2, "this week has no workout yet: it does not break the streak until it is over");
  assert.equal(weeksInARow([at(2026, 11, 3), at(2026, 10, 27)], NOW), 0, "nothing this week or last week");
  assert.equal(weeksInARow([], NOW), 0);
  assert.equal(weeksInARow([at(2026, 11, 22, 23), at(2026, 11, 16, 0)], NOW), 1, "Sunday 22 and Monday 16 are the same week");
  assert.equal(weeksInARow([at(2026, 11, 23), at(2026, 11, 24), at(2026, 11, 25)], NOW), 1, "three workouts in one week are one week");
});

test("weekly totals: twelve weeks, oldest first, the last is this week", () => {
  const items = [
    { at: at(2026, 11, 23), sets: 10, volumeKg: 1000 }, { at: at(2026, 11, 24), sets: 5, volumeKg: 500 }, // this week
    { at: at(2026, 11, 22, 23), sets: 8, volumeKg: 800 },                                              // Sunday night: last week
    { at: at(2026, 8, 31), sets: 7, volumeKg: 700 },                                                    // Monday 31 August 2026: the first week shown
    { at: at(2026, 8, 30, 23), sets: 99, volumeKg: 9999 },                                              // the Sunday before it: out of range
  ];
  const w = weeklyTotals(items, NOW, 12);
  assert.equal(w.length, 12);
  assert.equal(dayKey(w[11].start), "2026-11-23"); assert.equal(dayKey(w[0].start), "2026-09-07");
  assert.deepEqual([w[11].workouts, w[11].sets, w[11].volumeKg], [2, 15, 1500]);
  assert.deepEqual([w[10].workouts, w[10].sets, w[10].volumeKg], [1, 8, 800]);
  assert.equal(w.reduce((a, x) => a + x.workouts, 0), 3, "the 31 August workout is before the first week (7 September), so only three count");
  assert.equal(weeklyTotals(items, NOW, 13)[0].workouts, 1, "with a 13th week, 31 August is in");
});

test("month grid: Monday first, empty cells before the 1st and after the last day", () => {
  const nov = monthCells(2026, 10); // 1 November 2026 is a Sunday
  assert.equal(nov.length, 6); assert.ok(nov.every((r) => r.length === 7));
  assert.deepEqual(nov[0], [null, null, null, null, null, null, 1]);
  assert.equal(nov.flat().filter((d) => d != null).length, 30);
  const feb = monthCells(2027, 1); // 1 February 2027 is a Monday and the month has 28 days
  assert.equal(feb.length, 4); assert.deepEqual(feb[0], [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(monthCells(2028, 1).flat().filter((d) => d != null).length, 29, "leap year");
});

// A small seeded random generator, so a failure can be repeated.
const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test("the marks shown while training and the records shown after finishing always agree (300 random histories)", () => {
  const rand = rng(18);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  for (let round = 0; round < 300; round++) {
    const timed = rand() < 0.15, bodyweight = !timed && rand() < 0.25;
    const rows: Row[] = [];
    const workouts = 2 + Math.floor(rand() * 8);
    const byWorkout: SetRow[][] = [];
    for (let w = 0; w < workouts; w++) {
      const list: SetRow[] = [];
      const count = Math.floor(rand() * 5); // a workout can have no sets of this exercise
      for (let i = 0; i < count; i++) {
        const kind = pick(["normal", "normal", "normal", "warmup", "drop", "failure", "skipped"]);
        const perSide = !timed && rand() < 0.2;
        const w1 = timed || bodyweight ? null : pick([20, 40, 60, 62.5, 65, 80, 100, -20, 0]);
        const r1 = pick([0, 3, 5, 8, 8, 10, 12, 15, 20]);
        list.push(set(w1, r1, kind, perSide ? { weightKgR: w1 == null ? null : pick([20, 40, 60, 70]), repsR: pick([5, 8, 10, 14]) } : {}));
      }
      byWorkout.push(list);
      list.forEach((s) => rows.push({ ...s, wid: `w${w}`, at: (w + 1) * 1000, ex: "x", timed }));
    }
    const { events } = analyse(rows);
    for (let w = 0; w < workouts; w++) {
      const past = byWorkout.slice(0, w).flat();
      const before = past.length ? bestOf(past, timed) : undefined;
      const before_ = before && Object.keys(before).length ? before : undefined;
      const sets = byWorkout[w].map((s, i) => ({ ...s, id: `s${i}` }));
      const live = new Set<RecordKind>();
      for (const ks of liveRecords(before_, sets, timed).values()) ks.forEach((k) => live.add(k));
      const after = new Set(events.filter((e) => e.wid === `w${w}`).map((e) => e.kind));
      assert.deepEqual(KIND_ORDER.filter((k) => live.has(k)), KIND_ORDER.filter((k) => after.has(k)), `round ${round}, workout ${w}: live marks and finished records disagree`);
      // and the one-shot comparison gives the same answer
      assert.deepEqual(beats(before_, bestOf(byWorkout[w], timed)), KIND_ORDER.filter((k) => after.has(k)), `round ${round}, workout ${w}: beats() disagrees`);
    }
  }
});

console.log(`\n${n} checks passed`);
