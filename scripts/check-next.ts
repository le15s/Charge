// Checks for the "next time" suggestions. Run: npm run check:next
import assert from "node:assert/strict";
import { comebackCut, jumpPct, nextTime } from "../src/lib/next-time";
import { suggestNext } from "../src/lib/plate-calc";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const kgId = (kg: number | null) => kg;
const S = (w: number | null, r: number, kind = "normal") => ({ weightKg: w, reps: r, kind });
const go = (prev: ReturnType<typeof S>[], min = 8, max = 12, eq: string | null = null, earlier?: ReturnType<typeof S>[][], opts = {}) => nextTime(prev, min, max, "kg", kgId, eq, earlier, opts)!;

test("every set at the top: barbell 100 kg goes up 2.5 kg and the range restarts at the bottom", () => {
  const s = go([S(100, 12), S(100, 12), S(100, 12)]);
  assert.equal(s.kind, "up"); assert.equal(s.weight, 102.5); assert.equal(s.reps, 8); assert.match(s.why, /2\.5%/);
});
test("the jump scales with the load: 200 kg adds 5 kg, 60 kg adds 2.5 kg", () => {
  assert.equal(go([S(200, 12), S(200, 12)]).weight, 205); assert.equal(go([S(60, 12), S(60, 12)]).weight, 62.5);
});
test("a 35 kg dumbbell (1 kg steps, 5% under 40 kg) adds 2 kg", () => assert.equal(go([S(35, 12), S(35, 12)], 8, 12, "dumbbell").weight, 37));
test("sets 3 or more reps over the top double the jump (capped at 10%)", () => {
  const s = go([S(100, 15), S(100, 15), S(100, 15)]); assert.equal(s.weight, 105);
  assert.ok(jumpPct(30, true) <= 0.1);
});
test("when one step is over 10% of the weight, add reps first", () => {
  const s = go([S(6, 12), S(6, 12)], 8, 12, "dumbbell");
  assert.equal(s.kind, "stay"); assert.equal(s.weight, 6); assert.equal(s.reps, 14);
});
test("pounds: 225 lb adds 5 lb (a 2.5% step rounds to the 5 lb plate pair)", () => {
  const s = nextTime([S(102.06, 12), S(102.06, 12)], 8, 12, "lb", (kg) => (kg == null ? null : Math.round(kg * 2.2046226)), null)!;
  assert.equal(s.kind, "up"); assert.equal(s.weight, 230);
});
test("partial hit: 3 of 4 sets at the top and the other within 2 reps stays one more session", () => {
  const s = go([S(80, 12), S(80, 12), S(80, 12), S(80, 11)]);
  assert.equal(s.kind, "stay"); assert.equal(s.reps, 12); assert.match(s.text, /3 of 4 sets/);
});
test("one set at the top out of three is not a partial hit: the target is one rep over your best set", () => {
  const s = go([S(80, 12), S(80, 9), S(80, 9)]);
  assert.equal(s.kind, "stay"); assert.equal(s.reps, 12); assert.doesNotMatch(s.text, /of 3 sets/);
  assert.equal(go([S(80, 10), S(80, 9), S(80, 9)]).reps, 11);
});
test("sets well under the range ease off 10 percent", () => {
  const s = go([S(100, 4), S(100, 4), S(100, 4)]); assert.equal(s.kind, "down"); assert.equal(s.weight, 90);
});
test("a stall of three sessions gives a lighter week", () => {
  const s = go([S(100, 9), S(100, 9)], 8, 12, null, [[S(100, 9), S(100, 9)], [S(100, 9), S(100, 9)]]);
  assert.equal(s.kind, "deload"); assert.equal(s.weight, 90);
});
test("warm-up sets never count", () => assert.equal(go([S(20, 10, "warmup"), S(100, 12), S(100, 12)]).weight, 102.5));
test("nothing logged gives nothing", () => { assert.equal(nextTime([], 8, 12, "kg", kgId, null), null); assert.equal(nextTime([S(100, 0)], 8, 12, "kg", kgId, null), null); });

test("back from a break: 10% lighter after 3 weeks, 15% after 6, 20% after 12, and nothing under 3 weeks", () => {
  assert.equal(comebackCut(20), 0); assert.equal(comebackCut(21), 0.1); assert.equal(comebackCut(42), 0.15); assert.equal(comebackCut(90), 0.2); assert.equal(comebackCut(null), 0);
  const s = go([S(100, 12), S(100, 12)], 8, 12, null, undefined, { daysSince: 30 });
  assert.equal(s.kind, "comeback"); assert.equal(s.weight, 90); assert.match(s.why, /rule of thumb/);
  assert.equal(go([S(100, 12), S(100, 12)], 8, 12, null, undefined, { daysSince: 10 }).kind, "up");
});
test("a break wins over a bump: you hit the top, but after 8 weeks away you start lighter", () => assert.equal(go([S(100, 12), S(100, 12)], 8, 12, null, undefined, { daysSince: 56 }).weight, 85));

test("bodyweight: add a rep at a time, then a harder version at the top", () => {
  const a = go([S(0, 8), S(0, 7), S(0, 6)]); assert.equal(a.kind, "stay"); assert.equal(a.weight, null); assert.equal(a.reps, 9);
  const b = go([S(0, 12), S(0, 12)]); assert.equal(b.kind, "harder"); assert.equal(b.weight, null);
  assert.equal(go([S(null, 12), S(null, 12)]).kind, "harder");
});
test("bodyweight after a break starts a little under", () => {
  const s = go([S(0, 10), S(0, 10)], 8, 12, null, undefined, { daysSince: 25 });
  assert.equal(s.kind, "comeback"); assert.equal(s.reps, 9);
});
test("holds: 5 s steps under 30 s, 10 s steps after, a harder version from 60 s", () => {
  const t = (secs: number) => go([S(null, secs), S(null, secs)], 20, 60, null, undefined, { timed: true });
  assert.equal(t(20).reps, 25); assert.equal(t(40).reps, 50); assert.equal(t(60).kind, "harder"); assert.equal(t(20).kind, "hold"); assert.equal(t(20).weight, null);
});
test("an assisted machine (minus weight) gets no automatic step", () => assert.equal(nextTime([S(-20, 10), S(-20, 10)], 8, 12, "kg", kgId, null), null));
test("a set logged per side is judged on its weaker side", () => {
  const s = go([{ weightKg: 20, reps: 12, weightKgR: 20, repsR: 9, kind: "normal" } as never, { weightKg: 20, reps: 12, weightKgR: 20, repsR: 9, kind: "normal" } as never], 8, 12, "dumbbell");
  assert.equal(s.kind, "stay"); assert.equal(s.reps, 10);
});
test("the tracker's suggestNext is the same function", () => {
  const a = suggestNext([S(100, 12), S(100, 12)], 8, 12, "kg", kgId, null)!;
  assert.equal(a.weight, 102.5); assert.ok(a.why.length > 10);
});
test("every suggestion has text and a reason", () => {
  for (const p of [[S(100, 12)], [S(100, 8)], [S(100, 3)], [S(0, 5)], [S(null, 40)]]) { const s = go(p, 8, 12, null, undefined, { timed: p[0].reps === 40 }); assert.ok(s.text.length > 5 && s.why.length > 5); }
});

console.log(`\n${n} checks passed`);
