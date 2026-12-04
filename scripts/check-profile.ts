// What a believable body profile is (src/lib/profile-rules.ts). Run: npm run check:profile
import assert from "node:assert/strict";
import { birthYearProblem, bodyProblem, bodyProblemTyped, goalWeightProblem, heightProblem, weighInProblem, weightProblem } from "../src/lib/profile-rules";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const now = new Date("2026-12-02");
const bad = (s: string, why: string) => assert.notEqual(s, "", why);

test("birth year: 14 to 90 years old", () => {
  assert.equal(birthYearProblem(2000, now), "");
  assert.equal(birthYearProblem(2012, now), "");
  bad(birthYearProblem(2013, now), "13 years old"); bad(birthYearProblem(2030, now), "future"); bad(birthYearProblem(1900, now), "126 years old"); bad(birthYearProblem(1990.5, now), "not whole");
});
test("height 120 to 230 cm", () => { assert.equal(heightProblem(175), ""); bad(heightProblem(80), "80"); bad(heightProblem(300), "300"); bad(heightProblem(NaN), "NaN"); });
test("weight 30 to 300 kg and a believable body mass index", () => {
  assert.equal(weightProblem(80, 180), "");
  bad(weightProblem(5, 180), "5 kg"); bad(weightProblem(900, 180), "900 kg"); bad(weightProblem(NaN, 180), "NaN");
  bad(weightProblem(35, 200), "35 kg at 200 cm (BMI 8.8)"); bad(weightProblem(250, 125), "250 kg at 125 cm");
  assert.equal(weightProblem(60, 175), "");
});
test("goal weight against the goal", () => {
  assert.equal(goalWeightProblem(75, 85, 180, "lose"), "");
  bad(goalWeightProblem(95, 85, 180, "lose"), "lose fat but goal above current");
  bad(goalWeightProblem(85, 85, 180, "lose"), "lose fat, goal the same");
  assert.equal(goalWeightProblem(90, 80, 180, "muscle"), "");
  bad(goalWeightProblem(70, 80, 180, "muscle"), "build muscle but goal below current");
  bad(goalWeightProblem(120, 80, 180, "muscle"), "+50%");
  assert.equal(goalWeightProblem(80, 80, 180, "recomp"), "");
  bad(goalWeightProblem(95, 80, 180, "recomp"), "recomp far away");
  assert.equal(goalWeightProblem(81, 80, 180, "maintain"), "");
  bad(goalWeightProblem(95, 80, 180, "maintain"), "maintain far away");
  bad(goalWeightProblem(45, 85, 180, "lose"), "goal BMI 13.9");
  assert.equal(goalWeightProblem(null, 80, 180, "lose"), "");
  assert.equal(goalWeightProblem(70, 80, 180, "endurance"), "");
});
test("lose fat is refused when already underweight", () => { bad(bodyProblem({ heightCm: 180, weightKg: 55, goal: "lose" }), "BMI 17"); assert.equal(bodyProblem({ heightCm: 180, weightKg: 55, goal: "muscle" }), ""); });
test("typed numbers in pounds are converted", () => {
  assert.equal(bodyProblemTyped({ heightCm: 180, weight: "180", goalWeight: "165", goal: "lose", units: "lb" }), "");
  bad(bodyProblemTyped({ heightCm: 180, weight: "18", goalWeight: "", goal: "lose", units: "lb" }), "18 lb");
  assert.equal(bodyProblemTyped({ heightCm: 180, weight: "", goalWeight: "", units: "kg" }), "");
});
test("a weigh-in cannot jump more than 20% inside a month", () => {
  const last = { kg: 80, day: "2026-11-20" };
  assert.equal(weighInProblem(78, last, "2026-12-02"), "");
  bad(weighInProblem(40, last, "2026-12-02"), "halved"); bad(weighInProblem(120, last, "2026-12-02"), "+50%");
  assert.equal(weighInProblem(120, { kg: 80, day: "2026-06-01" }, "2026-12-02"), "");
  assert.equal(weighInProblem(120, null, "2026-12-02"), "");
});
console.log(`\n${n} groups passed`);
