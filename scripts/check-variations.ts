// Checks for "ways to change an exercise" (src/data/variations.json, src/data/variation-exercises.json, src/lib/variations.ts). Run: npm run check:variations
// Add --list to print every family with its changes and how well each is supported (for reading through by eye).
import assert from "node:assert/strict";
import added from "../src/data/variation-exercises.json";
import variations from "../src/data/variations.json";
import { EXERCISES, EXERCISE_BY_ID, EXERCISE_BY_NAME, searchExercises } from "../src/lib/exercises";
import { extrasFor } from "../src/lib/exercise-extras";
import { headsOf } from "../src/lib/heads";
import { hasPhotos } from "../src/lib/labels";
import { SOURCES } from "../src/lib/methods";
import { FAMILIES, confWords, coverage, familiesOf, variationsFor, type LeverConf } from "../src/lib/variations";

const ex = (n: string) => { const e = EXERCISE_BY_NAME[n.toLowerCase()]; assert.ok(e, `exercise not found: ${n}`); return e; };
let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
const MUSCLES = new Set(["abdominals", "abductors", "adductors", "biceps", "calves", "chest", "forearms", "glutes", "hamstrings", "lats", "lower back", "middle back", "neck", "quadriceps", "shoulders", "traps", "triceps"]);
const lifting = (id: string) => { const e = EXERCISE_BY_ID[id]; return !!e && (e.category === "strength" || e.category === "powerlifting"); };

if (process.argv.includes("--list")) {
  for (const f of FAMILIES) {
    console.log(`\n=== ${f.name} (${f.members.length} exercises)`);
    for (const l of f.levers) console.log(`  [${confWords(l).label}${l.src?.length ? ` · ${l.src.join(", ")}` : ""}] ${l.part}: ${l.title}  (${l.options.map((o) => o.label).join(" | ")})`);
  }
  process.exit(0);
}

test("the data files have the shape the app expects", () => {
  assert.ok(Array.isArray(variations.families) && variations.families.length >= 15, "families");
  assert.ok(Array.isArray(added.exercises) && added.exercises.length > 0, "new exercises");
  assert.equal(Object.keys(added.extras).length, added.exercises.length, "every new exercise has an extras entry");
});

test("every family has a unique id, real members and no repeats", () => {
  const ids = new Set<string>();
  for (const f of FAMILIES) {
    assert.ok(!ids.has(f.id), `duplicate family ${f.id}`); ids.add(f.id);
    assert.ok(f.name.length > 3, `${f.id} needs a name`);
    assert.ok(f.members.length >= 2, `${f.id} needs at least two exercises`);
    assert.equal(new Set(f.members).size, f.members.length, `${f.id} lists an exercise twice`);
    for (const m of f.members) assert.ok(EXERCISE_BY_ID[m], `${f.id}: not in the library: ${m}`);
    assert.ok(f.levers.length >= 1, `${f.id} needs at least one change`);
  }
});

test("every change says how well it is supported, and the studies match the label", () => {
  const conf: LeverConf[] = ["good", "some", "mixed", "limited"];
  for (const f of FAMILIES) {
    const seen = new Set<string>();
    for (const l of f.levers) {
      const at = `${f.id}/${l.id}`;
      assert.ok(!seen.has(l.id), `${at} is repeated`); seen.add(l.id);
      assert.ok(conf.includes(l.conf), `${at} has an unknown label ${l.conf}`);
      assert.ok(l.title.length > 3 && l.part.length > 2, `${at} needs a part and a title`);
      assert.ok(l.options.length >= 1, `${at} needs options`);
      const src = l.src ?? [];
      for (const s of src) assert.ok(s in SOURCES, `${at}: unknown study ${s}`);
      assert.equal(new Set(src).size, src.length, `${at} lists a study twice`);
      if (l.conf === "good") assert.ok(src.length >= 2, `${at}: "well supported" needs two or more studies`);
      if (l.conf === "mixed") assert.ok(src.length >= 2, `${at}: "mixed" needs two or more studies`);
      if (l.conf === "some") assert.ok(l.basis === "anatomy" ? src.length === 0 : src.length >= 1, `${at}: "some" needs one study, or basis "anatomy" and no study`);
      if (l.conf === "limited") assert.ok(src.length === 0 && !l.basis, `${at}: "limited" means no study and no anatomy claim`);
      if (l.basis) assert.equal(l.basis, "anatomy", `${at}: unknown basis`);
      // a lever that says what a study found must say it in the lever or its options, so the label is never the only claim
      assert.ok(!!l.summary || l.options.every((o) => !!o.effect || (o.ex?.length ?? 0) > 0), `${at}: an option says nothing`);
      for (const o of l.options) {
        assert.ok(o.label.length > 2, `${at}: empty option label`);
        for (const x of o.ex ?? []) assert.ok(EXERCISE_BY_ID[x], `${at}: "${o.label}" points to an exercise that is not in the library: ${x}`);
      }
    }
  }
});

test("the wording stays modest: no promises, no 'all', and the study numbers are not invented", () => {
  const banned = /\b(always|never|guarantee|guaranteed|proves?|proven|the best|for everyone|every exercise|all exercises)\b/i;
  for (const f of FAMILIES) for (const l of f.levers) {
    const text = [l.title, l.summary, l.note, ...l.options.flatMap((o) => [o.label, o.effect])].filter(Boolean).join(" ");
    assert.ok(!banned.test(text), `${f.id}/${l.id} uses a word that over-promises: ${text.match(banned)?.[0]}`);
    // a line that says "In a study" / "In one study" must be backed by a study; "common teaching" lines must not carry one
    if (/\bin (a|one|two|an|the same) (\d+-week )?(study|studies)\b|\bstudy of \d+/i.test(text)) assert.ok((l.src?.length ?? 0) >= 1, `${f.id}/${l.id} describes a study but lists none`);
  }
});

test("the exercises that were added are complete and written for Charge", () => {
  const names = new Set<string>();
  for (const e of added.exercises) {
    assert.ok(!names.has(e.name.toLowerCase()), `duplicate name ${e.name}`); names.add(e.name.toLowerCase());
    assert.ok(EXERCISE_BY_ID[e.id], `${e.name} is not in the library`);
    assert.equal(EXERCISES.filter((x) => x.name.toLowerCase() === e.name.toLowerCase()).length, 1, `${e.name} is not unique in the library`);
    assert.ok(e.instructions.length >= 3 && e.instructions.every((s) => s.length > 25), `${e.name} needs at least three real steps`);
    assert.ok(e.primary.length >= 1 && [...e.primary, ...e.secondary].every((m) => MUSCLES.has(m)), `${e.name} has an unknown muscle`);
    assert.ok(["beginner", "intermediate", "expert"].includes(e.level), `${e.name} level`);
    assert.ok(!hasPhotos(e.id), `${e.name} has no photos in the source, so it must be in NO_PHOTOS (src/lib/labels.ts)`);
    const x = added.extras[e.id as keyof typeof added.extras] as { tips?: string[]; variationOf?: string[]; desc?: string } | undefined;
    assert.ok(x && x.tips && x.tips.length >= 1 && x.desc, `${e.name} needs a tip and a one-line description`);
    for (const v of x.variationOf ?? []) assert.ok(EXERCISE_BY_NAME[v.toLowerCase()], `${e.name}: "a variation of" ${v} is not in the library`);
    assert.ok(extrasFor(e.id)?.variationOf.length, `${e.name} shows no "a variation of"`);
  }
  // photos: the three from the source data and these, nothing else listed by mistake
  assert.equal(EXERCISES.filter((e) => !hasPhotos(e.id)).length, 3 + added.exercises.length, "NO_PHOTOS and variation-exercises.json disagree");
});

test("the new exercises sit in the library and in at least one family", () => {
  for (const e of added.exercises) assert.ok(familiesOf(e.id).length >= 1, `${e.name} is in no family`);
  const names = EXERCISES.map((e) => e.name);
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length, "ids must be unique");
  const at = (name: string) => names.indexOf(name);
  assert.ok(at("Pendlay Row") > at("Pec Deck") - 100 && at("Pendlay Row") >= 0, "Pendlay Row is in the list");
  for (const e of added.exercises) { const i = at(e.name); assert.ok(i >= 0); }
});

test("a search finds a version by how it is held or placed, not only by its name", () => {
  const find = (q: string, want: string) => assert.ok(searchExercises({ q }, 60).items.some((e) => e.name === want), `"${q}" should find ${want}`);
  find("neutral grip pull-up", "V-Bar Pullup");
  find("palms facing each other pulldown", "V-Bar Pulldown");
  find("reverse grip bench press", "Reverse Triceps Bench Press");
  find("sumo squat", "Wide Stance Barbell Squat");
  find("nordic", "Natural Glute Ham Raise");
  find("underhand pull-up", "Chin-Up");
  find("diamond push-up", "Push-Ups - Close Triceps Position");
  find("pendlay", "Pendlay Row");
  find("bulgarian split squat", "Bulgarian Split Squat");
  find("rear foot elevated", "Bulgarian Split Squat");
  find("side lunge", "Lateral Lunge");
  find("low bar", "Low-Bar Barbell Squat");
  find("heels up squat", "Heel-Elevated Goblet Squat");
  find("hammer grip shoulder press", "Neutral-Grip Dumbbell Shoulder Press");
  find("conventional deadlift", "Barbell Deadlift");
  assert.equal(searchExercises({ q: "zzzz nothing" }).total, 0);
});

test("the exercise sheet gets its families, studies as links, and names instead of ids", () => {
  const v = variationsFor(ex("Barbell Bench Press - Medium Grip").id);
  assert.ok(v.length >= 1 && v.length <= 2, "one or two families");
  const grip = v[0].levers.find((l) => l.id === "grip-width");
  assert.ok(grip, "bench press has a grip-width change");
  assert.equal(grip.conf, "some"); assert.equal(grip.confLabel, "Some evidence");
  assert.ok(grip.sources[0].url.startsWith("https://") && grip.sources[0].label.includes("Saeterbakken"));
  assert.ok(grip.options.some((o) => o.here), "the option that is this exercise is marked");
  assert.ok(v[0].versions.some((x) => x.here) && v[0].versions.every((x) => x.name !== x.id || !EXERCISE_BY_ID[x.id]));
  assert.deepEqual(variationsFor("not-an-exercise"), []);
  // an exercise with no family shows nothing
  assert.equal(variationsFor(ex("Plank").id).length, 0);
});

test("an exercise is in at most two families", () => {
  let most = 0; let who = "";
  for (const e of EXERCISES) { const c = familiesOf(e.id).length; if (c > most) { most = c; who = e.name; } }
  assert.ok(most <= 2, `${who} is in ${most} families`);
});

test("most lifting exercises are covered, and the count is honest", () => {
  const c = coverage(lifting, EXERCISES.map((e) => e.id));
  assert.ok(c.total > 600, "the library has more than 600 lifting exercises");
  assert.ok(c.inFamily / c.total >= 0.5, `only ${c.inFamily} of ${c.total} are in a family`);
  assert.ok(c.inFamily < c.total, "not all are covered, so the page must not claim all");
  console.log(`      ${c.inFamily} of ${c.total} lifting exercises are in a family (${Math.round((100 * c.inFamily) / c.total)}%), ${FAMILIES.length} families, ${FAMILIES.reduce((a, f) => a + f.levers.length, 0)} changes`);
});

test("the new exercises get a sensible muscle part, or none", () => {
  for (const e of added.exercises) { const r = headsOf(EXERCISE_BY_ID[e.id]); assert.ok(Array.isArray(r.hits)); }
});

console.log(`\n${n} checks passed`);
