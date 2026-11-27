// Checks for the muscle-parts model (src/lib/heads.ts). Run: npm run check:heads
// Add --list to print what every exercise in the library is classified as (for reading through by eye).
import assert from "node:assert/strict";
import { EXERCISES, EXERCISE_BY_NAME } from "../src/lib/exercises";
import { CONF_LABEL, GAP_ORDER, GROUP_HEADS, HEADED_GROUPS, HEADS, REAR_DELT, headStats, headsOf, mainHeads, type Confidence, type HeadKey } from "../src/lib/heads";
import { SOURCES } from "../src/lib/methods";
import { trainedGroups } from "../src/lib/recovery";

const ex = (n: string) => { const e = EXERCISE_BY_NAME[n.toLowerCase()]; assert.ok(e, `exercise not found: ${n}`); return e; };
let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };

if (process.argv.includes("--list")) {
  const by = new Map<string, string[]>();
  for (const e of EXERCISES) {
    const r = headsOf(e);
    if (!r.hits.length) continue;
    const g = [...new Set(r.hits.map((h) => HEADS[h.head].group))].join("+");
    const line = `${e.name} -> ${r.hits.map((h) => `${h.level === "main" ? "" : "(also) "}${h.head.split(".")[1]}`).join(", ")} [${r.conf}]`;
    by.set(g, [...(by.get(g) ?? []), line]);
  }
  for (const [g, lines] of [...by].sort()) { console.log(`\n=== ${g} (${lines.length})`); for (const l of lines) console.log("  " + l); }
  const none = EXERCISES.filter((e) => !headsOf(e).hits.length && e.category !== "stretching" && e.category !== "cardio" && trainedGroups(e).direct.some((g) => HEADED_GROUPS.includes(g)));
  console.log(`\n=== no part claimed, but it trains a muscle that has parts (${none.length})`);
  console.log(none.map((e) => `${e.name} [${trainedGroups(e).direct.join("+")}]`).join(" | "));
  process.exit(0);
}

type Want = { main: HeadKey[]; also?: HeadKey[]; conf?: Confidence };
const same = (a: HeadKey[], b: HeadKey[]) => assert.deepEqual([...a].sort(), [...b].sort());
const check = (name: string, w: Want | "general") => {
  const r = headsOf(ex(name));
  if (w === "general") { assert.equal(r.hits.length, 0, `${name} should have no part`); return; }
  same(mainHeads(r), w.main);
  same(r.hits.filter((h) => h.level === "also").map((h) => h.head), w.also ?? []);
  if (w.conf) assert.equal(r.conf, w.conf, `${name} confidence`);
  assert.ok(r.why.length > 30, `${name} needs a reason`);
};

test("the example from the request: a bench press and an incline press work different parts of the chest", () => {
  const bench = headsOf(ex("Barbell Bench Press - Medium Grip")), incline = headsOf(ex("Incline Dumbbell Press"));
  same(mainHeads(bench), ["chest.mid"]); same(mainHeads(incline), ["chest.upper"]);
  assert.notDeepEqual(mainHeads(bench), mainHeads(incline));
});

test("chest", () => {
  check("Barbell Bench Press - Medium Grip", { main: ["chest.mid"], also: ["chest.upper"], conf: "good" });
  check("Dumbbell Bench Press", { main: ["chest.mid"], also: ["chest.upper"], conf: "good" });
  check("Barbell Incline Bench Press - Medium Grip", { main: ["chest.upper"], also: ["chest.mid"], conf: "good" });
  check("Incline Dumbbell Press", { main: ["chest.upper"], also: ["chest.mid"], conf: "good" });
  check("Incline Dumbbell Flyes", { main: ["chest.upper"], also: ["chest.mid"], conf: "limited" }); // the studies tested pressing, not flyes
  check("Dumbbell Flyes", { main: ["chest.mid"], also: ["chest.upper"], conf: "limited" });
  check("Isometric Chest Squeezes", "general"); check("Plyo Push-up", "general"); check("Bent-Arm Dumbbell Pullover", "general");
  check("Decline Dumbbell Flyes", { main: ["chest.mid"], also: ["chest.upper"], conf: "limited" });
  check("Pushups", { main: ["chest.mid"], also: ["chest.upper"], conf: "limited" });
  check("Push-Ups With Feet Elevated", { main: ["chest.upper"], also: ["chest.mid"], conf: "limited" });
});

test("only pressing is called 'well supported' (flyes, push-ups and the rest are not), and jumps and Olympic lifts get no part", () => {
  for (const e of EXERCISES) {
    const r = headsOf(e);
    if (r.conf === "good" && r.hits.length) assert.ok(/press|bench|dip/i.test(e.name), `${e.name} is labelled well supported but is not a press`);
    if (["plyometrics", "olympic weightlifting", "strongman", "stretching", "cardio"].includes(e.category)) assert.equal(r.hits.length, 0, `${e.name} (${e.category}) should have no part`);
  }
});

test("shoulders: front, side and rear delts are told apart", () => {
  check("Side Lateral Raise", { main: ["shoulders.side"], also: ["shoulders.front", "shoulders.rear"] });
  check("Barbell Shoulder Press", { main: ["shoulders.front", "shoulders.side"] });
  check("Dumbbell Shoulder Press", { main: ["shoulders.front", "shoulders.side"] });
  check("Reverse Flyes", { main: ["shoulders.rear"], also: ["shoulders.side"], conf: "some" });
  check("Reverse Flyes With External Rotation", { main: ["shoulders.rear"], also: ["shoulders.side"] }); // the exercise with the highest rear-delt activity in Reinold 2004
  check("External Rotation with Band", { main: ["shoulders.cuff"] });
  check("One-Arm Kettlebell Push Press", "general");
  check("Face Pull", { main: ["shoulders.rear"], also: ["shoulders.side", "back.mid"], conf: "some" });
  check("Front Dumbbell Raise", { main: ["shoulders.front"] });
});

test("triceps: overhead vs by the side", () => {
  check("Cable Rope Overhead Triceps Extension", { main: ["triceps.long"], also: ["triceps.short"], conf: "some" });
  check("Standing Overhead Barbell Triceps Extension", { main: ["triceps.long"], also: ["triceps.short"], conf: "some" });
  check("Lying Triceps Press", { main: ["triceps.long"], also: ["triceps.short"], conf: "limited" });
  check("Triceps Pushdown", { main: ["triceps.short"], also: ["triceps.long"], conf: "limited" });
  check("Tricep Dumbbell Kickback", { main: ["triceps.short"], also: ["triceps.long"] });
  check("Bench Dips", { main: ["triceps.short"], also: ["triceps.long"] });
});

test("biceps: biceps vs brachialis and brachioradialis, never long vs short head", () => {
  check("Dumbbell Bicep Curl", { main: ["biceps.biceps"], also: ["biceps.deep"] });
  check("Hammer Curls", { main: ["biceps.deep"], also: ["biceps.biceps"] });
  for (const e of EXERCISES) for (const h of headsOf(e).hits) assert.ok(!/long|short/i.test(HEADS[h.head].label) || HEADS[h.head].group !== "biceps", "no long/short biceps head");
});

test("legs: hamstring hinge vs curl, calf standing vs seated, quads", () => {
  check("Lying Leg Curls", { main: ["hamstrings.main", "hamstrings.short"] });
  check("Seated Leg Curl", { main: ["hamstrings.main", "hamstrings.short"] });
  check("Romanian Deadlift", { main: ["hamstrings.main"] });
  check("Standing Calf Raises", { main: ["calves.gastroc"], also: ["calves.soleus"] });
  check("Seated Calf Raise", { main: ["calves.soleus"], also: ["calves.gastroc"] });
  check("Leg Extensions", { main: ["quads.vasti", "quads.rf"] });
  check("Barbell Squat", { main: ["quads.vasti"], also: ["quads.rf"], conf: "limited" });
});

test("back follows the library's own muscle labels", () => {
  check("Wide-Grip Lat Pulldown", { main: ["back.lats"], also: ["back.mid"] });
  check("Barbell Shrug", { main: ["back.traps"] });
});

test("exercises we cannot place get no part (their sets still count for the whole muscle)", () => {
  check("Plank", "general"); check("Barbell Hip Thrust", "general"); check("Cable Crunch", "general");
});

test("every part has a place, a reason and valid sources", () => {
  const seen = new Set<HeadKey>();
  for (const g of HEADED_GROUPS) for (const k of GROUP_HEADS[g]!) { seen.add(k); assert.equal(HEADS[k].group, g); }
  assert.deepEqual([...seen].sort(), (Object.keys(HEADS) as HeadKey[]).sort(), "every part is listed under exactly one muscle");
  for (const [k, h] of Object.entries(HEADS)) {
    assert.ok(h.label && h.where.length > 20, k);
    for (const s of h.sources) assert.ok(s in SOURCES, `${k}: unknown source ${s}`);
    if (h.flag) assert.ok(h.gap.length > 40 && h.fix.length > 5 && h.minSets >= 3, `${k}: a part that raises a tip needs its text`);
  }
  for (const k of GAP_ORDER) assert.ok(HEADS[k].flag, `${k} is in the tip order but does not raise tips`);
  for (const c of Object.values(CONF_LABEL)) assert.ok(c.label && c.text);
});

test("a tip is only raised from a part with evidence or plain anatomy behind it", () => {
  // the parts whose tip is based on the library's labels (lats, mid-back) say so in the text
  for (const k of GAP_ORDER) if (HEADS[k].group === "back") assert.match(HEADS[k].gap, /library/i);
  for (const k of GAP_ORDER) if (HEADS[k].group !== "back") assert.ok(HEADS[k].sources.length > 0, `${k} needs a study behind its tip`);
});

test("every exercise in the library classifies without error, and only into muscles it trains", () => {
  let withParts = 0;
  const conf: Record<string, number> = {};
  for (const e of EXERCISES) {
    const r = headsOf(e);
    if (!r.hits.length) { assert.equal(r.why, ""); continue; }
    withParts++; conf[r.conf] = (conf[r.conf] ?? 0) + 1;
    const direct = trainedGroups(e).direct;
    assert.ok(r.why.length > 30, `${e.name}: needs a reason`);
    assert.ok(r.hits.some((h) => h.level === "main"), `${e.name}: a classified exercise has at least one main part`);
    for (const s of r.src) assert.ok(s in SOURCES, `${e.name}: unknown source ${s}`);
    for (const h of r.hits) {
      const g = HEADS[h.head].group;
      // rear-delt exercises are counted in the back total, but their rear-delt part belongs to the shoulders
      const ok = direct.includes(g) || (g === "shoulders" && REAR_DELT.test(e.name));
      assert.ok(ok, `${e.name}: ${h.head} is not a muscle this exercise trains directly (${direct.join(", ")})`);
    }
    const heads = r.hits.map((h) => h.head);
    assert.equal(new Set(heads).size, heads.length, `${e.name}: a part listed twice`);
  }
  console.log(`      ${withParts} of ${EXERCISES.length} exercises have parts; confidence:`, JSON.stringify(conf));
});

test("adding up: a bench press and an incline press are two chest exercises that cover two parts", () => {
  const items = [["Barbell Bench Press - Medium Grip", 3], ["Incline Dumbbell Press", 3], ["Dumbbell Flyes", 2], ["Plank", 3]].map(([name, sets]) => {
    const e = ex(name as string);
    return { name: e.name, sets: sets as number, direct: trainedGroups(e).direct, read: headsOf(e) };
  });
  const s = headStats(items), chest = s.chest!;
  const up = chest.heads.find((h) => h.key === "chest.upper")!, mid = chest.heads.find((h) => h.key === "chest.mid")!;
  assert.deepEqual([up.main, up.also], [3, 5]);
  assert.deepEqual([mid.main, mid.also], [5, 3]);
  assert.equal(chest.general, 0);
  assert.equal(s.triceps!.general, 0, "a plank trains no part-split muscle");
});

test("adding up: sets from an exercise with no part are reported as 'not split', and rear-delt sets are not 'general' back sets", () => {
  const mk = (name: string, sets: number) => { const e = ex(name); return { name: e.name, sets, direct: trainedGroups(e).direct, read: headsOf(e) }; };
  const s = headStats([mk("Face Pull", 3), mk("Wide-Grip Lat Pulldown", 4)]);
  assert.equal(s.shoulders!.heads.find((h) => h.key === "shoulders.rear")!.main, 3);
  assert.equal(s.back!.general, 0);
  assert.equal(s.back!.heads.find((h) => h.key === "back.lats")!.main, 4);
});

console.log(`\n${n} checks passed`);
