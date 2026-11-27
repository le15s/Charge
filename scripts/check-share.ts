// Checks for sharing (src/lib/share.ts, src/lib/share-ui.ts, the older CH1 code in src/lib/programs.ts). Pure code, no database. Run: npm run check:share
import assert from "node:assert/strict";
import { EXERCISE_BY_ID } from "../src/lib/exercises";
import { decodeShare, encodeShare } from "../src/lib/programs";
import { RECIPE_BY_ID } from "../src/lib/recipes";
import { cleanPayload, cleanText, MAX_EXERCISES, MAX_PLAN_WORKOUTS, parsePayload, summaryLine, titleFallback, viewOf, type SharePayload } from "../src/lib/share";
import { avgOf, chatLine, platformLinks, rankScore, safeNext, SHARE_ID_RE, shareText, sharePath } from "../src/lib/share-ui";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };

const BENCH = "Barbell_Bench_Press", PRESS = "Barbell_Shoulder_Press", ROW1 = "One-Arm_Dumbbell_Row", SQUAT = "Barbell_Squat", CURL = "Barbell_Curl";
for (const id of [BENCH, PRESS, ROW1, SQUAT, CURL]) assert.ok(EXERCISE_BY_ID[id], `exercise missing from the library: ${id}`);
for (const id of ["overnight-oats", "shakshuka", "greek-yogurt-bowl"]) assert.ok(RECIPE_BY_ID.has(id), `recipe missing: ${id}`);
const ex = (exerciseId: string, extra: Record<string, unknown> = {}) => ({ exerciseId, sets: 3, repsMin: 8, repsMax: 12, restSeconds: 90, ...extra });
const wk = (name: string, ...exercises: unknown[]) => ({ name, exercises });
const workoutOf = (p: SharePayload | null) => { assert.ok(p && (p.kind === "workout" || p.kind === "plan")); return p.workouts; };

test("cleanText: no < > or control characters, one space between words, cut to the limit, fallback when empty", () => {
  assert.equal(cleanText("  <b>Leg\tday</b>\n\n  now\u0007 ", 80), "b Leg day /b now");
  assert.equal(cleanText("abcdefghij", 4), "abcd");
  assert.equal(cleanText("   ", 10, "Shared workout"), "Shared workout");
  assert.equal(cleanText(42, 10, "x"), "x");
});

test("a workout keeps the known exercises and drops the unknown ones", () => {
  const w = workoutOf(cleanPayload({ kind: "workout", workouts: [wk("Push", ex(BENCH), ex("Not_A_Real_Exercise"), ex(PRESS))] }));
  assert.deepEqual(w[0].exercises.map((e) => e.exerciseId), [BENCH, PRESS]);
});

test("a workout with no known exercise is nothing at all", () => {
  assert.equal(cleanPayload({ kind: "workout", workouts: [wk("Ghost", ex("Nope"), ex("Nada"))] }), null);
  assert.equal(cleanPayload({ kind: "workout", workouts: [] }), null);
  assert.equal(cleanPayload({ kind: "workout" }), null);
  assert.equal(cleanPayload({ kind: "something-else" }), null);
  assert.equal(cleanPayload(null), null);
  assert.equal(cleanPayload("text"), null);
});

test("numbers are held to sensible ranges and reps are put in order", () => {
  const e = workoutOf(cleanPayload({ kind: "workout", workouts: [wk("W", ex(BENCH, { sets: 99, repsMin: 30, repsMax: 0, restSeconds: 5 }), ex(PRESS, { sets: 0, repsMin: 5, repsMax: 5000, restSeconds: 9999 }), ex(SQUAT, { sets: "x", repsMin: null, repsMax: undefined, restSeconds: "no" }))] }))[0].exercises;
  assert.deepEqual([e[0].sets, e[0].repsMin, e[0].repsMax, e[0].restSeconds], [15, 1, 30, 10]);
  assert.deepEqual([e[1].sets, e[1].repsMin, e[1].repsMax, e[1].restSeconds], [1, 5, 200, 900]);
  assert.deepEqual([e[2].sets, e[2].repsMin, e[2].repsMax, e[2].restSeconds], [3, 8, 12, 90]);
});

test('rest "null" means your usual rest and stays null', () => {
  const e = workoutOf(cleanPayload({ kind: "workout", workouts: [wk("W", ex(BENCH, { restSeconds: null }))] }))[0].exercises[0];
  assert.equal(e.restSeconds, null);
});

test('"each side" only stays on exercises done one arm or one leg at a time', () => {
  const e = workoutOf(cleanPayload({ kind: "workout", workouts: [wk("W", ex(ROW1, { perSide: true }), ex(BENCH, { perSide: true }), ex(CURL, { perSide: "yes" }))] }))[0].exercises;
  assert.equal(e[0].perSide, true);
  assert.equal(e[1].perSide, undefined);
  assert.equal(e[2].perSide, undefined);
});

test("a superset link on the last exercise is removed (nothing to link to)", () => {
  const e = workoutOf(cleanPayload({ kind: "workout", workouts: [wk("W", ex(BENCH, { linkNext: true }), ex(PRESS, { linkNext: true }))] }))[0].exercises;
  assert.equal(e[0].linkNext, true);
  assert.equal(e[1].linkNext, undefined);
});

test(`at most ${MAX_EXERCISES} exercises per workout, the title is cleaned and has a fallback`, () => {
  const w = workoutOf(cleanPayload({ kind: "workout", workouts: [wk("<script>x</script>", ...Array.from({ length: 40 }, () => ex(BENCH)))] }))[0];
  assert.equal(w.exercises.length, MAX_EXERCISES);
  assert.ok(!/[<>]/.test(w.name));
  assert.equal(workoutOf(cleanPayload({ kind: "workout", workouts: [wk("", ex(BENCH))] }))[0].name, "Shared workout");
});

test("a plan keeps the order of the rotation, repeats included", () => {
  const p = cleanPayload({ kind: "plan", workouts: [wk("Push", ex(BENCH)), wk("Pull", ex(CURL)), wk("Legs", ex(SQUAT))], order: [0, 1, 2, 0] });
  assert.ok(p && p.kind === "plan");
  assert.deepEqual(p.order, [0, 1, 2, 0]);
  assert.equal(viewOf(p).kind, "plan");
  assert.deepEqual((viewOf(p) as { order: string[] }).order, ["Push", "Pull", "Legs", "Push"]);
});

test("a plan drops empty workouts and moves the order along with them", () => {
  const p = cleanPayload({ kind: "plan", workouts: [wk("Push", ex(BENCH)), wk("Empty", ex("Nope")), wk("Legs", ex(SQUAT))], order: [0, 1, 2, 0] });
  assert.ok(p && p.kind === "plan");
  assert.deepEqual(p.workouts.map((w) => w.name), ["Push", "Legs"]);
  assert.deepEqual(p.order, [0, 1, 0]);
});

test("a plan where every workout must appear: a missing one is added at the end; bad positions are ignored", () => {
  const p = cleanPayload({ kind: "plan", workouts: [wk("A", ex(BENCH)), wk("B", ex(CURL)), wk("C", ex(SQUAT))], order: [2, 9, -1, "x", 1.5] });
  assert.ok(p && p.kind === "plan");
  assert.deepEqual(p.order, [2, 0, 1]);
  const q = cleanPayload({ kind: "plan", workouts: [wk("A", ex(BENCH)), wk("B", ex(CURL))] });
  assert.ok(q && q.kind === "plan");
  assert.deepEqual(q.order, [0, 1]);
});

test("a plan with one workout left is shared as a workout, and a plan holds at most 8", () => {
  const one = cleanPayload({ kind: "plan", workouts: [wk("A", ex(BENCH)), wk("B", ex("Nope"))] });
  assert.equal(one?.kind, "workout");
  const many = workoutOf(cleanPayload({ kind: "plan", workouts: Array.from({ length: 12 }, (_, i) => wk("W" + i, ex(BENCH))) }));
  assert.equal(many.length, MAX_PLAN_WORKOUTS);
});

test("meals: a day outside Monday to Sunday is dropped, not moved; a repeated day or meal is dropped", () => {
  const p = cleanPayload({ kind: "meals", skipped: 2, days: [
    { d: 3, items: [{ m: "b", r: "overnight-oats", s: 1 }, { m: "b", r: "overnight-oats", s: 5 }, { m: "l", r: "shakshuka", s: 2 }] },
    { d: 7, items: [{ m: "b", r: "overnight-oats", s: 1 }] },
    { d: -1, items: [{ m: "b", r: "overnight-oats", s: 1 }] },
    { d: 1.5, items: [{ m: "b", r: "overnight-oats", s: 1 }] },
    { d: 3, items: [{ m: "d", r: "shakshuka", s: 1 }] },
    { d: 0, items: [{ m: "s", r: "greek-yogurt-bowl", s: 1 }] },
  ] });
  assert.ok(p && p.kind === "meals");
  assert.deepEqual(p.days.map((d) => d.d), [0, 3]);
  assert.deepEqual(p.days[1].items, [{ m: "b", r: "overnight-oats", s: 1 }, { m: "l", r: "shakshuka", s: 2 }]);
  assert.equal(p.skipped, 2);
});

test("meals: unknown recipes and meal slots are dropped, servings are held to 1–24, no valid day gives nothing", () => {
  const p = cleanPayload({ kind: "meals", days: [{ d: 0, items: [{ m: "b", r: "mine:my-own-stew", s: 1 }, { m: "x", r: "shakshuka", s: 1 }, { m: "d", r: "shakshuka", s: 400 }, { m: "l", r: "shakshuka", s: 0 }] }] });
  assert.ok(p && p.kind === "meals");
  assert.deepEqual(p.days[0].items, [{ m: "d", r: "shakshuka", s: 24 }, { m: "l", r: "shakshuka", s: 1 }]);
  assert.equal(cleanPayload({ kind: "meals", days: [{ d: 0, items: [{ m: "b", r: "mine:x", s: 1 }] }] }), null);
  assert.equal(cleanPayload({ kind: "meals", days: [] }), null);
  assert.equal(cleanPayload({ kind: "meals" }), null);
});

test("parsePayload: damaged text gives null and a saved payload comes back the same", () => {
  assert.equal(parsePayload("{not json"), null);
  assert.equal(parsePayload('{"kind":"workout","workouts":"x"}'), null);
  const p = cleanPayload({ kind: "workout", workouts: [wk("Push", ex(BENCH, { linkNext: true }), ex(ROW1, { perSide: true, restSeconds: null }))] });
  assert.deepEqual(parsePayload(JSON.stringify(p)), p);
});

test("the stored payload carries nothing but exercises, sets, reps, rest and flags (no weights, no history, no email)", () => {
  const p = cleanPayload({ kind: "workout", workouts: [{ name: "Push", userId: "u1", email: "me@x.com", weightKg: 100, exercises: [{ ...ex(BENCH), weight: 100, lastDone: "2026-01-01", notes: "secret", email: "me@x.com" }] }], email: "me@x.com", userId: "u1" });
  const text = JSON.stringify(p);
  for (const bad of ["weight", "lastDone", "secret", "email", "me@x.com", "userId", "u1"]) assert.ok(!text.includes(bad), `payload leaks ${bad}`);
});

test("summary lines read well, with singular and plural", () => {
  const w = cleanPayload({ kind: "workout", workouts: [wk("W", ex(BENCH), ex(PRESS), ex(CURL))] })!;
  assert.equal(summaryLine(w), "3 exercises · 9 sets");
  assert.equal(summaryLine(cleanPayload({ kind: "workout", workouts: [wk("W", ex(BENCH, { sets: 1 }))] })!), "1 exercise · 1 set");
  const plan = cleanPayload({ kind: "plan", workouts: [wk("A", ex(BENCH), ex(PRESS)), wk("B", ex(CURL))] })!;
  assert.equal(summaryLine(plan), "2 workouts · 3 exercises");
  const meals = cleanPayload({ kind: "meals", days: [{ d: 0, items: [{ m: "b", r: "overnight-oats", s: 1 }, { m: "d", r: "shakshuka", s: 1 }] }, { d: 1, items: [{ m: "s", r: "greek-yogurt-bowl", s: 1 }] }] })!;
  assert.equal(summaryLine(meals), "2 days · 3 meals");
  assert.equal(summaryLine(cleanPayload({ kind: "meals", days: [{ d: 4, items: [{ m: "b", r: "overnight-oats", s: 1 }] }] })!), "1 day · 1 meal");
  assert.equal(titleFallback(plan), "My training plan");
  assert.equal(titleFallback(meals), "My week of meals");
  assert.equal(titleFallback(w), "W");
});

test("the share page's lines: sets × reps, rest, usual rest, each side, superset", () => {
  const p = cleanPayload({ kind: "workout", workouts: [wk("W", ex(BENCH), ex(PRESS, { repsMin: 10, repsMax: 10, restSeconds: null }), ex(ROW1, { perSide: true, linkNext: true }), ex(CURL, { restSeconds: 45 }))] })!;
  const items = (viewOf(p) as { workouts: { items: { name: string; line: string; tags: string[] }[] }[] }).workouts[0].items;
  assert.equal(items[0].line, "3 × 8–12 · rest 90 s");
  assert.equal(items[1].line, "3 × 10 · your usual rest");
  assert.equal(items[2].line, "3 × 8–12");
  assert.deepEqual(items[2].tags, ["Each side", "Superset with the next one"]);
  assert.equal(items[3].line, "3 × 8–12 · rest 45 s");
  assert.ok(items[0].name.length > 0 && !items[0].name.includes("_"));
});

test("ranking: one 5-star vote does not beat many 4.5s; the average is empty until someone rates", () => {
  assert.ok(rankScore(5, 1) < rankScore(45, 10));
  assert.ok(rankScore(0, 0) === 3.5);
  assert.ok(rankScore(50, 10) > rankScore(40, 10));
  assert.equal(avgOf(0, 0), null);
  assert.equal(avgOf(9, 2), 4.5);
});

test("platform links: every link carries the address and the text, correctly encoded", () => {
  const url = "https://charge.example.com/s/AbC_dE-fGhIj";
  const title = "Push & Pull: 5×5 <fast>";
  const text = shareText(title, "workout");
  assert.equal(text, `${title}: a workout on Charge`);
  const links = platformLinks(url, title, "workout");
  assert.deepEqual(links.map((l) => l.id), ["whatsapp", "telegram", "email", "sms", "x", "facebook", "reddit", "linkedin"]);
  const by = Object.fromEntries(links.map((l) => [l.id, new URL(l.href)]));
  assert.equal(by.whatsapp.origin + by.whatsapp.pathname, "https://wa.me/");
  assert.equal(by.whatsapp.searchParams.get("text"), `${text} ${url}`);
  assert.equal(by.telegram.origin + by.telegram.pathname, "https://t.me/share/url");
  assert.equal(by.telegram.searchParams.get("url"), url);
  assert.equal(by.telegram.searchParams.get("text"), text);
  assert.equal(by.email.protocol, "mailto:");
  assert.equal(by.email.searchParams.get("subject"), title);
  assert.equal(by.email.searchParams.get("body"), `${text}\n\n${url}`);
  assert.equal(by.sms.protocol, "sms:");
  assert.equal(by.sms.searchParams.get("body"), `${text} ${url}`);
  assert.equal(by.x.origin + by.x.pathname, "https://x.com/intent/tweet");
  assert.equal(by.x.searchParams.get("url"), url);
  assert.equal(by.x.searchParams.get("text"), text);
  assert.equal(by.facebook.searchParams.get("u"), url);
  assert.equal(by.reddit.searchParams.get("url"), url);
  assert.equal(by.reddit.searchParams.get("title"), text);
  assert.equal(by.linkedin.searchParams.get("url"), url);
  for (const l of links) assert.ok(!/[ <>"]/.test(l.href), `link not encoded: ${l.id}`);
});

test("share ids and the way back after signing in: only a /s/<id> path of this site", () => {
  assert.ok(SHARE_ID_RE.test("AbC_dE-fGhIj") && SHARE_ID_RE.test("a".repeat(8)) && SHARE_ID_RE.test("a".repeat(40)));
  for (const bad of ["short", "a".repeat(41), "has space1", "slash/inside1", "dots..dots1", ""]) assert.ok(!SHARE_ID_RE.test(bad), bad);
  assert.equal(sharePath("AbC_dE-fGhIj"), "/s/AbC_dE-fGhIj");
  assert.equal(safeNext("/s/AbC_dE-fGhIj"), "/s/AbC_dE-fGhIj");
  for (const bad of ["//evil.com", "//evil.com/s/AbC_dE-fGhIj", "https://evil.com/s/AbC_dE-fGhIj", "/dashboard", "/s/short", "/s/../../etc", "/s/AbC_dE-fGhIj/extra", "/s/AbC_dE-fGhIj?x=1", "/s/AbC_dE-fGhIj#x", "\\\\evil.com", "javascript:alert(1)", "/s/" + "a".repeat(80), "", null, undefined, 5, ["/s/AbC_dE-fGhIj"]]) assert.equal(safeNext(bad), null, String(bad));
});

test("the line left in a chat is short and says what was shared", () => {
  assert.equal(chatLine("Push day", "workout"), "Shared a workout: Push day");
  assert.equal(chatLine("My week", "meals"), "Shared a week of meals: My week");
  assert.equal(chatLine("X".repeat(500), "plan").length, 200);
});

test("older program codes (CH1): at most 8 workouts of 20 exercises, rest 10–900 s, empty workouts dropped, too many gives nothing", () => {
  const w = (name: string, count: number, rest = 90) => ({ name, exercises: Array.from({ length: count }, () => ({ exerciseId: BENCH, sets: 3, repsMin: 8, repsMax: 12, restSeconds: rest })) });
  const ten = decodeShare(encodeShare(Array.from({ length: 10 }, (_, i) => w("W" + i, 2))));
  assert.equal(ten?.length, 8);
  assert.equal(decodeShare(encodeShare([w("Long", 30)]))?.[0].exercises.length, 20);
  const rest = decodeShare(encodeShare([w("Fast", 1, 0), w("Slow", 1, 5000)]));
  assert.deepEqual(rest?.map((x) => x.exercises[0].restSeconds), [10, 900]);
  const dropped = decodeShare(encodeShare([w("Empty", 0), w("Real", 1)]));
  assert.deepEqual(dropped?.map((x) => x.name), ["Real"]);
  assert.equal(decodeShare(encodeShare([w("Empty", 0)])), null);
  assert.equal(decodeShare(encodeShare(Array.from({ length: 15 }, (_, i) => w("W" + i, 1)))), null);
  assert.equal(decodeShare("not a code"), null);
});

console.log(`\n${n} checks passed`);
