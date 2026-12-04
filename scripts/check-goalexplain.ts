// The goal explanations (shown at sign-up and in Settings) must cover all six goals, read their numbers from goals.ts, and name only the people that were checked.
// Run: npm run check:goalexplain
import assert from "node:assert/strict";
import { EXPLAIN } from "../src/lib/goal-explain";
import { FOOD_PROFILES, GOAL_IDS, PROFILES } from "../src/lib/goals";
import { GOALS } from "../src/lib/onboarding";

// the people whose facts were looked up (Wikipedia for Chris Bumstead and Eddie Hall on 2026-12-03; the others are widely documented titles)
const CHECKED = new Set(["Arnold Schwarzenegger", "Chris Bumstead", "Eddie Hall", "Lasha Talakhadze", "Jack LaLanne", "Eliud Kipchoge"]);

assert.deepEqual(GOALS.map((g) => g.id).sort(), [...GOAL_IDS].sort(), "the sign-up goals and the goal settings must be the same six");
for (const id of GOAL_IDS) {
  const e = EXPLAIN[id];
  assert.ok(e, `no explanation for ${id}`);
  assert.ok(e.what.length > 40 && e.look.length > 20 && e.careful.length > 20, `${id}: a section is too short`);
  assert.ok(e.how.length >= 3 && e.means.length >= 3, `${id}: needs at least 3 points under "how" and "means"`);
  assert.ok(e.examples.length > 0 || !!e.noNames, `${id}: needs a named example or the honest "no name" text`);
  for (const x of e.examples) { assert.ok(CHECKED.has(x.name), `${id}: ${x.name} was not checked in a source`); assert.ok(x.known.length > 20, `${x.name}: say what they are known for`); }
  const f = FOOD_PROFILES[id], eat = e.how.find((t) => t.startsWith("Eating:"))!;
  assert.ok(eat.includes(`${f.protein.target} g of protein`), `${id}: the protein number must come from goals.ts`);
  const pc = `${Math.abs(Math.round(f.calories.adj * 100))}%`;
  assert.ok(f.calories.adj === 0 ? /about what you burn/.test(eat) : eat.includes(pc), `${id}: the calorie number must come from goals.ts`);
  assert.ok(PROFILES[id].summary.length > 10);
  console.log("ok  ", id, `(${e.examples.map((x) => x.name).join(", ") || "no named person, says so"})`);
}
