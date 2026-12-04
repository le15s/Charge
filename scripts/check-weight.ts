// Checks for the weight trend and the calorie advice. Run: npm run check:weight
import assert from "node:assert/strict";
import { calorieAdvice, dayNum, paceBand, slopePerWeek, trendLine, weightTrend, weighInPrompt, type WeighIn } from "../src/lib/weight-trend";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const TODAY = "2026-11-29";
const dayBack = (k: number) => new Date(dayNum(TODAY) * 86400000 - k * 86400000).toISOString().slice(0, 10);
/** one weigh-in a day for `days` days ending today, starting at `start` kg and changing `perWeek` kg a week */
const series = (days: number, start: number, perWeek: number, extra: Partial<WeighIn> = {}): WeighIn[] =>
  Array.from({ length: days }, (_, i) => ({ day: dayBack(days - 1 - i), kg: start + (perWeek / 7) * i, ...extra }));

test("a straight line gives its slope in kg per week", () => {
  const s = slopePerWeek([0, 1, 2, 3, 4, 5, 6, 7].map((x) => ({ x, y: 80 - x * 0.1 })))!;
  assert.ok(Math.abs(s - -0.7) < 1e-9, String(s));
});
test("no weigh-ins: state none", () => assert.equal(weightTrend([], { goal: "lose", today: TODAY }).state, "none"));
test("a few days is not enough for a pace", () => {
  const t = weightTrend(series(5, 80, -0.5), { goal: "lose", today: TODAY });
  assert.equal(t.state, "few"); assert.equal(t.pace, null);
  assert.ok(t.avgKg != null);
});
test("seven weigh-ins squeezed into six days still is not enough: it needs a span", () => {
  assert.equal(weightTrend(series(7, 80, -0.5), { goal: "lose", today: TODAY }).state, "few");
});
test("three weeks of daily weigh-ins give a rate and a 7-day average", () => {
  const t = weightTrend(series(21, 85, -0.6), { goal: "lose", today: TODAY });
  assert.equal(t.state, "ok");
  assert.ok(Math.abs(t.rateKg! - -0.6) < 0.01, String(t.rateKg));
  assert.ok(Math.abs(t.ratePct! - (-0.6 / t.avgKg!) * 100) < 1e-9);
  assert.ok(t.avgKg! < 84 && t.avgKg! > 83.5, String(t.avgKg));
  assert.ok(t.prevAvgKg! > t.avgKg!);
});
test("losing 0.6 kg a week at 85 kg (0.7%) is on pace for a fat-loss goal", () => assert.equal(weightTrend(series(21, 85, -0.6), { goal: "lose", today: TODAY }).pace, "on"));
test("losing 1.2 kg a week at 85 kg (1.4%) is below the band: too fast", () => assert.equal(weightTrend(series(21, 90, -1.2), { goal: "lose", today: TODAY }).pace, "below"));
test("losing 0.1 kg a week is above the band: too slow for fat loss", () => assert.equal(weightTrend(series(21, 85, -0.1), { goal: "lose", today: TODAY }).pace, "above"));
test("gaining 0.3 kg a week at 75 kg (0.4%) is on pace for building muscle", () => assert.equal(weightTrend(series(21, 74, 0.3), { goal: "muscle", today: TODAY }).pace, "on"));
test("not gaining at all is below the band for building muscle", () => assert.equal(weightTrend(series(21, 75, 0), { goal: "muscle", today: TODAY }).pace, "below"));
test("an advanced lifter has a gentler band than a beginner", () => {
  assert.deepEqual(paceBand("muscle", "beginner").band, [0.25, 0.5]);
  assert.deepEqual(paceBand("muscle", "advanced").band, [0.1, 0.3]);
  assert.equal(paceBand("lose").source, "study"); assert.equal(paceBand("maintain").source, "rule");
});
test("weigh-ins marked not-morning are left out of the trend but counted as skipped", () => {
  const w = [...series(21, 85, -0.6), ...series(21, 86.5, -0.6, { morning: false }).map((x) => ({ ...x, kg: x.kg + 1 }))];
  const t = weightTrend(w, { goal: "lose", today: TODAY });
  assert.equal(t.skipped, 21); assert.equal(t.used, 21);
  assert.ok(Math.abs(t.rateKg! - -0.6) < 0.01);
});
test("weigh-ins from before a calorie change was accepted are ignored", () => {
  const t = weightTrend(series(21, 85, -0.6), { goal: "lose", today: TODAY, since: dayBack(5) });
  assert.equal(t.state, "few");
});
test("daily noise of a kilo does not change an on-pace verdict", () => {
  const w = series(28, 85, -0.6).map((x, i) => ({ ...x, kg: x.kg + (i % 2 ? 0.8 : -0.8) }));
  assert.equal(weightTrend(w, { goal: "lose", today: TODAY }).pace, "on");
});
test("too fast a loss: eat more, by a small step", () => {
  const t = weightTrend(series(21, 90, -1.2), { goal: "lose", today: TODAY });
  const a = calorieAdvice(t, { currentKcal: 2000, weightKg: 85, goal: "lose" })!;
  assert.ok(a.deltaKcal > 0 && a.deltaKcal <= 300 && a.deltaKcal % 50 === 0, String(a.deltaKcal));
  assert.equal(a.kcal, 2000 + a.deltaKcal);
  assert.match(a.why, /faster than/); assert.match(a.why, /muscle/);
});
test("too slow a loss: eat less, never by more than 300 kcal", () => {
  const t = weightTrend(series(21, 85, 0.3), { goal: "lose", today: TODAY });
  const a = calorieAdvice(t, { currentKcal: 2400, weightKg: 85, goal: "lose" })!;
  assert.ok(a.deltaKcal < 0 && a.deltaKcal >= -300, String(a.deltaKcal));
  assert.match(a.why, /slower than/);
});
test("the calorie floor is respected", () => {
  const t = weightTrend(series(21, 85, 0.3), { goal: "lose", today: TODAY });
  const a = calorieAdvice(t, { currentKcal: 1500, weightKg: 85, goal: "lose", gender: "male" });
  assert.equal(a, null);
  const b = calorieAdvice(t, { currentKcal: 1600, weightKg: 85, goal: "lose", gender: "male" })!;
  assert.equal(b.kcal, 1500);
  const c = calorieAdvice(t, { currentKcal: 1250, weightKg: 60, goal: "lose", gender: "female" })!;
  assert.equal(c.kcal, 1200);
});
test("an underweight person (BMI under 18.5) is never told to eat less for fat loss", () => {
  const t = weightTrend(series(21, 55, 0.3), { goal: "lose", today: TODAY });
  assert.equal(calorieAdvice(t, { currentKcal: 2000, weightKg: 55, goal: "lose", bmi: 18 }), null);
  assert.ok(calorieAdvice(t, { currentKcal: 2000, weightKg: 55, goal: "lose", bmi: 22 }));
});
test("gaining too slowly on a muscle goal: eat more", () => {
  const t = weightTrend(series(21, 75, 0), { goal: "muscle", today: TODAY });
  const a = calorieAdvice(t, { currentKcal: 2800, weightKg: 75, goal: "muscle" })!;
  assert.ok(a.deltaKcal > 0); assert.match(a.why, /lower than/);
});
test("gaining too fast on a muscle goal: eat less", () => {
  const t = weightTrend(series(21, 70, 0.9), { goal: "muscle", today: TODAY });
  const a = calorieAdvice(t, { currentKcal: 3000, weightKg: 75, goal: "muscle" })!;
  assert.ok(a.deltaKcal < 0); assert.match(a.why, /higher than/);
});
test("no advice when on pace, or when there is not enough data", () => {
  assert.equal(calorieAdvice(weightTrend(series(21, 85, -0.6), { goal: "lose", today: TODAY }), { currentKcal: 2000, weightKg: 85, goal: "lose" }), null);
  assert.equal(calorieAdvice(weightTrend(series(5, 90, -2), { goal: "lose", today: TODAY }), { currentKcal: 2000, weightKg: 85, goal: "lose" }), null);
});
test("the trend line says how the 7-day average moved", () => {
  const t = weightTrend(series(21, 85, -0.6), { goal: "lose", today: TODAY });
  assert.match(trendLine(t, "kg"), /^7-day average 83\.\d kg, down 0\.\d kg on the week before\.$/);
  assert.match(trendLine(t, "lb"), /lb/);
  assert.equal(trendLine(weightTrend([], { goal: "lose", today: TODAY }), "kg"), "No morning weigh-ins yet.");
});
test("the daily question: none once logged today; morning wording before 11", () => {
  assert.equal(weighInPrompt(["2026-11-29"], TODAY, 8), null);
  assert.equal(weighInPrompt(["2026-11-28"], TODAY, 8), "morning");
  assert.equal(weighInPrompt([], TODAY, 10), "morning");
  assert.equal(weighInPrompt([], TODAY, 15), "later");
});
console.log(`\n${n} checks passed`);
