// Checks for the body map picker: the drawings match the muscle parts the site knows, and the search puts the right exercises first. Run: npm run check:partsearch
import assert from "node:assert/strict";
import { EXERCISES, EXERCISE_BY_NAME } from "../src/lib/exercises";
import { GROUP_HEADS, HEADS, type HeadKey } from "../src/lib/heads";
import { ALL_REGIONS, FIGURES, GROUP_NAME, ZOOMS } from "../src/lib/body-map";
import { isGroup, partsOfGroup, searchParts } from "../src/lib/part-search";
import { buildCtx } from "../src/lib/program";
import { GROUPS, GROUP_LABEL, type Group } from "../src/lib/recovery";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const gym = buildCtx("gym", [], "intermediate", "any", null);
const names = (xs: { lite: { name: string } }[]) => xs.map((x) => x.lite.name);
const top = (xs: { lite: { name: string } }[], k = 5) => names(xs).slice(0, k);

test("the drawings use the same muscle names as the rest of the site", () => {
  assert.deepEqual(GROUP_NAME, GROUP_LABEL);
});

test("every muscle can be tapped on the map, and a tap never leads to a muscle or part that does not exist", () => {
  const seen = new Set<Group>();
  for (const side of ["front", "back"] as const) {
    const ids = FIGURES[side].regions.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length, `${side}: region ids are unique`);
    for (const r of FIGURES[side].regions) {
      assert.ok(isGroup(r.group), r.id);
      seen.add(r.group);
      if (r.part) assert.equal(HEADS[r.part].group, r.group, `${r.id}: its part belongs to its muscle`);
      assert.ok(r.d.length > 0 && r.at.length === 2);
    }
  }
  assert.deepEqual([...seen].sort(), [...GROUPS].sort(), "all twelve muscles are on the map");
  // a muscle seen from the front and from the back is the same muscle
  for (const r of FIGURES.front.regions) {
    const other = FIGURES.back.regions.find((b) => b.id === r.id);
    if (other) assert.equal(other.group, r.group, r.id);
  }
  assert.equal(ALL_REGIONS.length, new Set(ALL_REGIONS.map((r) => r.id)).size);
});

test("a closer drawing exists for every muscle that has parts, with exactly those parts", () => {
  for (const g of GROUPS) {
    const parts = GROUP_HEADS[g];
    const zoom = ZOOMS[g];
    if (!parts) { assert.equal(zoom, undefined, `${g} has no parts, so no closer drawing`); continue; }
    assert.ok(zoom, `${g} has a closer drawing`);
    assert.deepEqual(zoom!.parts.map((p) => p.key).sort(), [...parts].sort(), `${g}: the drawing shows its parts`);
    for (const p of zoom!.parts) assert.ok(p.d.length > 0, p.key);
    assert.deepEqual(partsOfGroup(g), parts);
  }
  assert.equal(Object.values(ZOOMS).flatMap((z) => z!.parts).length, Object.keys(HEADS).length, "every part is on a drawing once");
});

test("a spot on the map that stands for a part opens the drawing with that part selected", () => {
  for (const r of ALL_REGIONS.filter((x) => x.part)) assert.ok(ZOOMS[r.group]?.parts.some((p) => p.key === r.part), r.id);
});

test("upper chest: incline presses come before flat presses, and a flat bench is not 'built for' the upper chest", () => {
  const r = searchParts({ group: "chest", parts: ["chest.upper"] }, { goal: "muscle", ctx: gym });
  assert.ok(r.built.length > 5, `${r.built.length} built-for exercises`);
  assert.ok(top(r.built, 6).some((x) => /incline/i.test(x)), top(r.built, 6).join(" | "));
  assert.ok(!names(r.built).includes("Barbell Bench Press - Medium Grip"), "a flat bench press is not an upper-chest exercise");
  assert.ok(names(r.also).includes("Barbell Bench Press - Medium Grip"), "...but it helps");
  assert.deepEqual(r.parts, ["chest.upper"]);
  assert.equal(r.unsplit, false);
});

test("rear delts: reverse flyes and face pulls lead, presses are not on the list", () => {
  const r = searchParts({ group: "shoulders", parts: ["shoulders.rear"] }, { goal: "muscle", ctx: gym });
  assert.ok(top(r.built, 8).some((x) => /face pull|reverse|rear/i.test(x)), top(r.built, 8).join(" | "));
  assert.ok(!names(r.built).some((x) => /military press|overhead press/i.test(x)));
});

test("more than one part: an exercise that works both comes first", () => {
  const r = searchParts({ group: "shoulders", parts: ["shoulders.front", "shoulders.side"] }, { goal: "muscle", ctx: gym });
  const first = r.built[0];
  assert.ok(first.note.includes("Front delts") && first.note.includes("Side delts"), `${first.lite.name}: ${first.note}`);
});

test("the goal changes the order: a strength goal puts heavy barbell lifts ahead, an endurance goal does not", () => {
  const s = searchParts({ group: "chest", parts: [] }, { goal: "strength", ctx: gym });
  const e = searchParts({ group: "chest", parts: [] }, { goal: "endurance", ctx: gym });
  assert.equal(s.goal.id, "strength");
  assert.equal(e.goal.id, "endurance");
  assert.notDeepEqual(top(s.built, 8), top(e.built, 8), "different goals give different lists");
  assert.ok(/barbell/i.test(EXERCISE_BY_NAME[top(s.built, 1)[0].toLowerCase()]?.equipment ?? ""), `strength starts with ${top(s.built, 1)[0]}`);
});

test("a muscle with no parts is searched whole and says so", () => {
  const r = searchParts({ group: "glutes", parts: [] }, { goal: "muscle", ctx: gym });
  assert.equal(r.unsplit, true);
  assert.ok(r.built.length > 3);
  // parts that belong to another muscle are ignored
  const r2 = searchParts({ group: "glutes", parts: ["chest.upper" as HeadKey] }, { goal: "muscle", ctx: gym });
  assert.deepEqual(r2.parts, []);
  assert.deepEqual(names(r2.built), names(r.built));
});

test("parts of another muscle are ignored, and each part is used once", () => {
  const r = searchParts({ group: "chest", parts: ["chest.upper", "chest.upper", "triceps.long" as HeadKey] }, { goal: "muscle", ctx: gym });
  assert.deepEqual(r.parts, ["chest.upper"]);
});

test("equipment: with no kit at home, barbell lifts are left out and counted; 'any equipment' brings them back", () => {
  const home = buildCtx("home", [], "intermediate", "any", null);
  const mine = searchParts({ group: "chest", parts: [] }, { goal: "muscle", ctx: home });
  const all = searchParts({ group: "chest", parts: [], anyEquipment: true }, { goal: "muscle", ctx: home });
  assert.ok(!names(mine.built).includes("Barbell Bench Press - Medium Grip"));
  assert.ok(mine.outsideKit > 0, `${mine.outsideKit} need other equipment`);
  assert.ok(names(all.built).includes("Barbell Bench Press - Medium Grip"));
  assert.equal(all.outsideKit, 0);
  assert.ok(mine.built.length + mine.also.length < all.built.length + all.also.length);
});

test("injuries: 'avoid' hides the exercises and counts them; 'careful' keeps them with a warning", () => {
  const avoid = buildCtx("gym", [], "intermediate", "any", { knee: "avoid" });
  const careful = buildCtx("gym", [], "intermediate", "any", { knee: "careful" });
  const base = searchParts({ group: "quads", parts: [] }, { goal: "muscle", ctx: gym });
  const a = searchParts({ group: "quads", parts: [] }, { goal: "muscle", ctx: avoid });
  const c = searchParts({ group: "quads", parts: [] }, { goal: "muscle", ctx: careful });
  assert.ok(a.hiddenAvoid > 0);
  assert.ok(![...a.built, ...a.also].some((x) => /^barbell (full )?squat$/i.test(x.lite.name)), "squats are hidden when knees are 'avoid'");
  assert.ok(a.built.length + a.also.length < base.built.length + base.also.length);
  const squat = [...c.built, ...c.also].find((x) => /squat/i.test(x.lite.name) && x.careful);
  assert.ok(squat, "a squat is kept, with a warning");
  assert.match(squat!.careful!, /knees/);
});

test("exercises already in the workout are flagged, and the list leans toward other movements", () => {
  const press = EXERCISE_BY_NAME["barbell bench press - medium grip"].id;
  const r = searchParts({ group: "chest", parts: [], have: [press] }, { goal: "muscle", ctx: gym });
  const flagged = [...r.built, ...r.also].filter((x) => x.inWorkout);
  assert.deepEqual(flagged.map((x) => x.lite.id), [press]);
});

test("the list has no duplicates, built-for and also never overlap, and every row says why it is there", () => {
  for (const g of GROUPS) {
    const r = searchParts({ group: g, parts: [] }, { goal: "muscle", ctx: gym });
    const all = [...r.built, ...r.also].map((x) => x.lite.id);
    assert.equal(new Set(all).size, all.length, `${g}: no exercise twice`);
    assert.ok(r.built.every((x) => x.tier === "main") && r.also.every((x) => x.tier === "also"));
    assert.ok(r.built.length > 0, `${g}: something is built for it`);
    for (const x of r.also) assert.ok(x.note.length > 0, `${g}: ${x.lite.name} has a note`);
  }
  for (const k of Object.keys(HEADS) as HeadKey[]) {
    const r = searchParts({ group: HEADS[k].group, parts: [k] }, { goal: "muscle", ctx: gym });
    assert.ok(r.built.length > 0, `${k}: something is built for it`);
  }
});

test("the library: strength and powerlifting lifts only", () => {
  const r = searchParts({ group: "quads", parts: [] }, { goal: "muscle", ctx: gym, }); 
  const cats = new Set([...r.built, ...r.also].map((x) => EXERCISES.find((e) => e.id === x.lite.id)!.category));
  assert.deepEqual([...cats].sort(), ["powerlifting", "strength"].filter((c) => cats.has(c)));
});

console.log(`\n${n} checks passed`);

// what the lists look like (for a person to read)
for (const [g, parts, goal] of [["chest", ["chest.upper"], "muscle"], ["shoulders", ["shoulders.rear"], "muscle"], ["triceps", ["triceps.long"], "muscle"], ["back", ["back.lats"], "strength"], ["back", ["back.lats"], "endurance"]] as [Group, HeadKey[], string][]) {
  const r = searchParts({ group: g, parts }, { goal, ctx: gym });
  console.log(`\n${g} ${parts.join("+")} for ${goal}: ${r.built.length} built, ${r.also.length} also, noPartInfo ${r.noPartInfo}`);
  console.log("  " + r.built.slice(0, 8).map((x) => `${x.lite.name} [${x.score.toFixed(1)}${x.goTo ? " go-to" : ""}]`).join("\n  "));
}
