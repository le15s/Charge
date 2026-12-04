// Checks for "tick a set with nothing typed: repeat the previous set". Run: npm run check:copy
import assert from "node:assert/strict";
import { copyPlan, isReady, showNums, type CopyEx, type CopySet, type PastLike } from "../src/lib/copy-set";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const S = (id: string, weight = "", reps = "", extra: Partial<CopySet> = {}): CopySet => ({ id, kind: "normal", weight, reps, weightR: "", repsR: "", done: false, ...extra });
const ex = (sets: CopySet[], o: { equipment?: string; timed?: boolean; perSide?: boolean; prev?: PastLike[] } = {}): CopyEx => ({ lite: { timed: !!o.timed, equipment: o.equipment ?? "Barbell" }, perSide: !!o.perSide, sets, prev: o.prev ?? [] });
const past = (weightKg: number | null, reps: number | null, kind = "normal", weightKgR?: number | null, repsR?: number | null): PastLike => ({ weightKg, reps, kind, weightKgR, repsR });

test("an empty set repeats the set above", () => {
  const e = ex([S("a", "60", "8", { done: true }), S("b")]);
  const p = copyPlan(e, e.sets[1], 1, "kg")!;
  assert.deepEqual(p.patch, { weight: "60", reps: "8" });
  assert.equal(p.from, "set");
  assert.equal(showNums(e, p.full, "kg"), "60 kg × 8");
});
test("it repeats the closest set above, not the first one", () => {
  const e = ex([S("a", "60", "8", { done: true }), S("b", "62.5", "6", { done: true }), S("c")]);
  assert.deepEqual(copyPlan(e, e.sets[2], 2, "kg")!.patch, { weight: "62.5", reps: "6" });
});
test("only the empty box is filled: a typed weight stays, the reps are copied", () => {
  const e = ex([S("a", "60", "8", { done: true }), S("b", "65", "")]);
  const p = copyPlan(e, e.sets[1], 1, "kg")!;
  assert.deepEqual(p.patch, { reps: "8" });
  assert.equal(p.full.weight, "65");
});
test("typed reps stay, the weight is copied", () => {
  const e = ex([S("a", "60", "8", { done: true }), S("b", "", "5")]);
  assert.deepEqual(copyPlan(e, e.sets[1], 1, "kg")!.patch, { weight: "60" });
});
test("a complete set has nothing to copy", () => {
  const e = ex([S("a", "60", "8"), S("b", "60", "8")]);
  assert.equal(copyPlan(e, e.sets[1], 1, "kg"), null);
});
test("the first set uses last workout's numbers (the Previous column)", () => {
  const e = ex([S("a"), S("b")], { prev: [past(55, 10), past(55, 9)] });
  const p = copyPlan(e, e.sets[0], 0, "kg")!;
  assert.equal(p.from, "last");
  assert.deepEqual(p.patch, { weight: "55", reps: "10" });
  assert.deepEqual(copyPlan(e, e.sets[1], 1, "kg")!.patch, { weight: "55", reps: "9" }); // nothing above yet, so the same set of last time
});
test("the first set with no history has nothing to copy: the old reminder applies", () => {
  const e = ex([S("a")]);
  assert.equal(copyPlan(e, e.sets[0], 0, "kg"), null);
  assert.equal(isReady(e, e.sets[0]), false);
});
test("a working set never copies a warm-up", () => {
  const e = ex([S("w", "20", "10", { kind: "warmup", done: true }), S("a")]);
  assert.equal(copyPlan(e, e.sets[1], 1, "kg"), null);
  const e2 = ex([S("w", "20", "10", { kind: "warmup", done: true }), S("a")], { prev: [past(60, 8)] });
  assert.deepEqual(copyPlan(e2, e2.sets[1], 1, "kg")!.patch, { weight: "60", reps: "8" });
});
test("a warm-up set copies the warm-up above", () => {
  const e = ex([S("w1", "20", "10", { kind: "warmup", done: true }), S("w2", "", "", { kind: "warmup" })]);
  assert.deepEqual(copyPlan(e, e.sets[1], 1, "kg")!.patch, { weight: "20", reps: "10" });
});
test("skipped sets and incomplete sets are not used as a source", () => {
  const e = ex([S("a", "60", "8", { done: true }), S("s", "", "", { kind: "skipped" }), S("x", "70", ""), S("c")]);
  assert.deepEqual(copyPlan(e, e.sets[3], 3, "kg")!.patch, { weight: "60", reps: "8" });
});
test("a drop set copies the set above like any working set", () => {
  const e = ex([S("a", "60", "8", { done: true }), S("d", "", "", { kind: "drop" })]);
  assert.deepEqual(copyPlan(e, e.sets[1], 1, "kg")!.patch, { weight: "60", reps: "8" });
});
test("bodyweight: only reps are needed and copied", () => {
  const e = ex([S("a", "", "12", { done: true }), S("b")], { equipment: "Bodyweight" });
  const p = copyPlan(e, e.sets[1], 1, "kg")!;
  assert.deepEqual(p.patch, { reps: "12" });
  assert.equal(showNums(e, p.full, "kg"), "12 reps");
});
test("a weighted pull-up repeats its added weight too", () => {
  const e = ex([S("a", "10", "6", { done: true }), S("b", "", "")], { equipment: "Bodyweight" });
  const p = copyPlan(e, e.sets[1], 1, "kg")!;
  assert.deepEqual(p.patch, { weight: "10", reps: "6" }); // the weight box is optional for bodyweight, but an empty one repeats the set above
  const e2 = ex([S("a", "", "6", { done: true }), S("b", "", "")], { equipment: "Bodyweight" });
  assert.deepEqual(copyPlan(e2, e2.sets[1], 1, "kg")!.patch, { reps: "6" }); // no added weight above, so none is invented
});
test("timed: the seconds are copied", () => {
  const e = ex([S("a", "", "45", { done: true }), S("b")], { timed: true, equipment: "Bodyweight" });
  const p = copyPlan(e, e.sets[1], 1, "kg")!;
  assert.deepEqual(p.patch, { reps: "45" });
  assert.equal(showNums(e, p.full, "kg"), "45 s");
});
test("per side: each side copies its own side", () => {
  const a = S("a", "20", "10", { weightR: "22", repsR: "9", done: true });
  const e = ex([a, S("b")], { perSide: true, equipment: "Dumbbell" });
  const p = copyPlan(e, e.sets[1], 1, "kg")!;
  assert.deepEqual(p.patch, { weight: "20", reps: "10", weightR: "22", repsR: "9" });
  assert.equal(showNums(e, p.full, "kg"), "L 20 kg × 10 · R 22 kg × 9");
});
test("per side: a typed left side stays, the empty right side is copied", () => {
  const a = S("a", "20", "10", { weightR: "22", repsR: "9", done: true });
  const e = ex([a, S("b", "24", "8")], { perSide: true, equipment: "Dumbbell" });
  const p = copyPlan(e, e.sets[1], 1, "kg")!;
  assert.deepEqual(p.patch, { weightR: "22", repsR: "9" });
});
test("per side from last time uses the left and right of that workout", () => {
  const e = ex([S("a")], { perSide: true, equipment: "Dumbbell", prev: [past(20, 10, "normal", 18, 8)] });
  assert.deepEqual(copyPlan(e, e.sets[0], 0, "kg")!.patch, { weight: "20", reps: "10", weightR: "18", repsR: "8" });
});
test("pounds: last time's kilograms are shown in the person's unit", () => {
  const e = ex([S("a")], { prev: [past(100, 5)] });
  const p = copyPlan(e, e.sets[0], 0, "lb")!;
  assert.equal(p.patch.weight, "220.5");
  assert.equal(showNums(e, p.full, "lb"), "220.5 lb × 5");
});
test("an assisted (minus) weight counts as a weight", () => {
  const e = ex([S("a", "-20", "8", { done: true }), S("b")], { equipment: "Machine" });
  assert.deepEqual(copyPlan(e, e.sets[1], 1, "kg")!.patch, { weight: "-20", reps: "8" });
});
console.log(`\n${n} checks passed`);
