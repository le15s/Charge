// Checks for the planned-workouts calendar. Run: npm run check:plan
import assert from "node:assert/strict";
import { addDaysStr, fillPlan, isDay, mondayOf, patternFor, repeatDays, statusOf, weekdayOf, weekSummary, type DoneWorkout, type PlanItem } from "../src/lib/plan";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const TODAY = "2026-11-25"; // a Wednesday
const item = (day: string, routineId: string | null = "r1", extra: Partial<PlanItem> = {}): PlanItem => ({ id: day + routineId, day, kind: "workout", routineId, label: "Push", seriesId: null, ...extra });
const did = (day: string, routineId: string | null = "r1", name = "Push"): DoneWorkout => ({ day, routineId, name });

test("day maths: weekdays and Mondays", () => {
  assert.equal(weekdayOf("2026-11-23"), 0); assert.equal(weekdayOf("2026-11-29"), 6);
  assert.equal(mondayOf("2026-11-29"), "2026-11-23"); assert.equal(mondayOf("2026-11-23"), "2026-11-23");
  assert.equal(addDaysStr("2026-12-31", 1), "2027-01-01"); assert.equal(addDaysStr("2026-03-01", -1), "2026-02-28");
});
test("isDay accepts real dates only", () => {
  assert.ok(isDay("2026-02-28")); assert.ok(!isDay("2026-02-30")); assert.ok(!isDay("26-1-1")); assert.ok(!isDay(5));
});
test("planned for the future is upcoming, for today is today", () => {
  assert.equal(statusOf(item("2026-11-27"), TODAY, []), "upcoming");
  assert.equal(statusOf(item(TODAY), TODAY, []), "today");
});
test("a past plan with no workout that day is missed", () => assert.equal(statusOf(item("2026-11-23"), TODAY, []), "missed"));
test("the same routine trained that day is done, even today", () => {
  assert.equal(statusOf(item("2026-11-23"), TODAY, [did("2026-11-23")]), "done");
  assert.equal(statusOf(item(TODAY), TODAY, [did(TODAY)]), "done");
});
test("another workout that day is shown as swapped, not missed", () => assert.equal(statusOf(item("2026-11-23"), TODAY, [did("2026-11-23", "r2", "Legs")]), "swapped"));
test("a workout on another day does not count", () => assert.equal(statusOf(item("2026-11-23"), TODAY, [did("2026-11-24")]), "missed"));
test("a rest day is always rest", () => assert.equal(statusOf(item("2026-11-23", null, { kind: "rest", label: "Rest day" }), TODAY, []), "rest"));
test("an item without a routine matches on its name", () => {
  assert.equal(statusOf(item("2026-11-23", null, { label: "Quick run" }), TODAY, [did("2026-11-23", null, "Quick run")]), "done");
});
test("the week summary counts planned, done, missed and left", () => {
  const items = [item("2026-11-23"), item("2026-11-24", "r2"), item("2026-11-25"), item("2026-11-27"), item("2026-11-30"), item("2026-11-26", null, { kind: "rest", label: "Rest day" })];
  const s = weekSummary(items, [did("2026-11-23")], "2026-11-26", TODAY);
  assert.deepEqual(s, { planned: 4, done: 1, missed: 1, left: 2 });
});
test("patterns: one entry per training day, spread, Monday-first", () => {
  assert.deepEqual(patternFor(3), [0, 2, 4]); assert.deepEqual(patternFor(4), [0, 1, 3, 4]);
  assert.equal(patternFor(7).length, 6); assert.equal(patternFor(0)?.length, 3); assert.equal(patternFor(null).length, 3);
  for (let k = 1; k <= 6; k++) assert.equal(patternFor(k).length, k);
});
test("filling from the rotation: right days, routines in order, wrapping", () => {
  const rot = [{ id: "p", name: "Push" }, { id: "l", name: "Pull" }, { id: "g", name: "Legs" }];
  const out = fillPlan({ startDay: "2026-11-23", weeks: 2, perWeek: 3, rotation: rot, startPos: 0, busy: new Set() });
  assert.deepEqual(out.map((o) => o.day), ["2026-11-23", "2026-11-25", "2026-11-27", "2026-11-30", "2026-12-02", "2026-12-04"]);
  assert.deepEqual(out.map((o) => o.routineId), ["p", "l", "g", "p", "l", "g"]);
});
test("filling starts mid-week from today and from the rotation position", () => {
  const rot = [{ id: "p", name: "Push" }, { id: "l", name: "Pull" }];
  const out = fillPlan({ startDay: "2026-11-25", weeks: 1, perWeek: 3, rotation: rot, startPos: 1, busy: new Set() });
  assert.deepEqual(out.map((o) => [o.day, o.routineId]), [["2026-11-25", "l"], ["2026-11-27", "p"], ["2026-11-30", "l"]]); // seven days from a Wednesday run to the next Tuesday, so Monday counts
});
test("days that already have a workout are skipped and do not use up a routine", () => {
  const rot = [{ id: "p", name: "Push" }, { id: "l", name: "Pull" }];
  const out = fillPlan({ startDay: "2026-11-23", weeks: 1, perWeek: 3, rotation: rot, startPos: 0, busy: new Set(["2026-11-25"]) });
  assert.deepEqual(out.map((o) => [o.day, o.routineId]), [["2026-11-23", "p"], ["2026-11-27", "l"]]);
});
test("no rotation, nothing to fill", () => assert.deepEqual(fillPlan({ startDay: "2026-11-23", weeks: 4, perWeek: 3, rotation: [], startPos: 0, busy: new Set() }), []));
test("repeat days: the day plus the same weekday for N more weeks, capped at 12", () => {
  assert.deepEqual(repeatDays("2026-11-23", 0), ["2026-11-23"]);
  assert.deepEqual(repeatDays("2026-11-23", 2), ["2026-11-23", "2026-11-30", "2026-12-07"]);
  assert.equal(repeatDays("2026-11-23", 99).length, 13);
});
console.log(`\n${n} checks passed`);
