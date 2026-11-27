// Server-side only (it reads the whole exercise library). The body map picker: pick a muscle, then the parts of it you want to hit
// (upper chest, side delts, the long head of the triceps...), and get the exercises that work those parts, best first for the person's goal.
//
// What decides the order (Charge's own choices, the same kind of weights swap.ts uses; none of them is a study result):
//   + 3   an exercise from Charge's hand-picked list for a movement (SLOTS in program.ts), the same lists the assistant builds plans from
//   + 2   a big multi-joint lift (squat, press, row...) before single-joint work; + 4 for a strength goal, with barbell +1, dumbbell 0 and anything else -2
//         (swap.ts does the same for a strength plan). No head start for an endurance goal: that work is lighter loads and more reps.
//   + 2/1 how sure heads.ts is that the exercise works the part (well supported / some evidence); a guess adds nothing. Only when parts are picked.
//   + 4   for every extra picked part the exercise works as a main part (a shoulder press works front and side delts together)
//   + 2   a movement the workout does not have yet (patternOf in program.ts)
//   - 3   above the person's level, or a chain/band/speed variation of a lift   - 2   hard on an area marked "careful"
//   - 1.5 for every exercise with the same movement that is already higher in the list, so the top of the list is varied
// An exercise that works a picked part as a main part goes in the first list ("built for it"); one that only helps goes in the second.
// An exercise that loads an area the person marked "avoid" is left out (and counted); one the person cannot do with their equipment is left out
// unless they ask for every kind of equipment. Nothing here is medical advice.
import { EXERCISES, EXERCISE_BY_NAME, equipmentKey, toLite, type Exercise, type ExerciseLite } from "./exercises";
import { PROFILES, goalOf, isBigLift, type GoalId } from "./goals";
import { CONF_LABEL, GROUP_HEADS, HEADS, headsOf, type HeadKey } from "./heads";
import { AREA_WORD, clashes } from "./limits";
import { equipmentOk, patternOf, SLOTS, type Ctx } from "./program";
import { GROUP_LABEL, GROUPS, trainedGroups, type Group } from "./recovery";

/** The parts of one muscle, in the order they are shown. Empty for a muscle that is not split (glutes, abs, lower back, forearms). */
export const partsOfGroup = (g: Group): HeadKey[] => GROUP_HEADS[g] ?? [];
export const isGroup = (g: unknown): g is Group => typeof g === "string" && (GROUPS as string[]).includes(g);

export type PartQuery = { group: Group; /** empty = the whole muscle */ parts: HeadKey[]; /** ignore the person's equipment */ anyEquipment?: boolean; /** exercises already in the workout */ have?: string[] };
export type PartResult = {
  lite: ExerciseLite;
  tier: "main" | "also";
  /** one short line: which of the picked parts it works and how sure Charge is */
  note: string;
  /** on Charge's hand-picked list for a movement */
  goTo: boolean;
  /** "Hard on your knees": the person marked an area "careful" and this exercise loads it */
  careful: string | null;
  /** rated for more experienced lifters than the person's level */
  overLevel: boolean;
  inWorkout: boolean;
  score: number;
};
export type PartSearch = {
  goal: { id: GoalId; title: string; line: string };
  /** the picked parts (checked against the muscle) */
  parts: HeadKey[];
  built: PartResult[];
  also: PartResult[];
  /** left out because they load an area marked "avoid" */
  hiddenAvoid: number;
  /** left out because they need equipment the person does not have (shown when every kind of equipment is allowed) */
  outsideKit: number;
  /** a part is picked, and this many exercises work the muscle but cannot be placed in a part (they show under "all of the muscle") */
  noPartInfo: number;
  /** this muscle is not split into parts */
  unsplit: boolean;
};

const LINE: Record<GoalId, string> = {
  strength: "heavy barbell lifts first, then other big lifts, then single-joint work",
  endurance: "hand-picked exercises first; heavy lifts get no head start because endurance work uses lighter loads",
  muscle: "hand-picked exercises first, big lifts before single-joint work",
  lose: "hand-picked exercises first, big lifts before single-joint work",
  recomp: "hand-picked exercises first, big lifts before single-joint work",
  maintain: "hand-picked exercises first, big lifts before single-joint work",
};

const CURATED = new Set(Object.values(SLOTS).flatMap((s) => s.pref.map((n) => EXERCISE_BY_NAME[n.toLowerCase()]?.id).filter((x): x is string => !!x)));
const POOL = EXERCISES.filter((e) => e.category === "strength" || e.category === "powerlifting");
const EXOTIC = /\bchains?\b|reverse band|\bwith bands\b|\bspeed\b|off pins/i;
const RANK: Record<string, number> = { beginner: 0, intermediate: 1, expert: 2 };
const ALLOWED: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const heads = new Map<string, ReturnType<typeof headsOf>>();
const readHeads = (e: Exercise) => { let h = heads.get(e.id); if (!h) { h = headsOf(e); heads.set(e.id, h); } return h; };
const join = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

type Cand = PartResult & { pattern: string };

export function searchParts(q: PartQuery, o: { goal: string | null | undefined; ctx: Ctx }): PartSearch {
  const goal = goalOf(o.goal), { ctx } = o;
  const valid = partsOfGroup(q.group);
  const parts = valid.filter((p) => q.parts.includes(p)); // only parts of this muscle, in the order they are shown, once each
  const whole = parts.length === 0;
  const have = new Set(q.have ?? []);
  const usedPatterns = new Set([...have].map((id) => patternOf(id)));
  const allowed = ALLOWED[ctx.level] ?? 1;
  const out: Cand[] = [];
  let hiddenAvoid = 0, outsideKit = 0, noPartInfo = 0;

  for (const e of POOL) {
    const read = readHeads(e);
    let tier: "main" | "also" | null = null;
    let hitMain: HeadKey[] = [], hitAlso: HeadKey[] = [];
    if (whole) {
      const t = trainedGroups(e);
      const inGroup = read.hits.filter((h) => HEADS[h.head].group === q.group);
      if (t.direct.includes(q.group) || inGroup.some((h) => h.level === "main")) tier = "main";
      else if (t.helper.includes(q.group) || inGroup.length) tier = "also";
      hitMain = inGroup.filter((h) => h.level === "main").map((h) => h.head);
    } else {
      for (const h of read.hits) if (parts.includes(h.head)) (h.level === "main" ? hitMain : hitAlso).push(h.head);
      tier = hitMain.length ? "main" : hitAlso.length ? "also" : null;
      // works the muscle but has no part to put it in (heads.ts places 446 of the 895 exercises): counted, not listed
      if (!tier && !read.hits.length && trainedGroups(e).direct.includes(q.group)) noPartInfo++;
    }
    if (!tier) continue;

    const kit = !!q.anyEquipment || equipmentOk(e, ctx);
    const hit = clashes(e.name, ctx.limits);
    if (hit.some((c) => c.severity === "avoid")) { if (kit) hiddenAvoid++; continue; }
    if (!kit) { outsideKit++; continue; }

    const goTo = CURATED.has(e.id);
    const big = isBigLift(e), eq = equipmentKey(e);
    const overLevel = (RANK[e.level] ?? 1) > allowed;
    const careful = hit.length ? `Hard on your ${AREA_WORD[hit[0].area]}` : null;
    let score = 0;
    if (goTo) score += 3;
    if (big) score += goal === "strength" ? 4 + (eq === "barbell" ? 1 : eq === "dumbbell" ? 0 : -2) : goal === "endurance" ? 0 : 2;
    if (!whole) {
      score += read.conf === "good" ? 2 : read.conf === "some" ? 1 : 0;
      score += 4 * Math.max(0, hitMain.length - 1);
    }
    const pattern = patternOf(e.id);
    if (!usedPatterns.has(pattern)) score += 2;
    if (overLevel) score -= 3;
    if (EXOTIC.test(e.name)) score -= 3;
    if (careful) score -= 2;

    // the one line under the name
    let note: string;
    if (!whole) note = tier === "main" ? `${join(hitMain.map((h) => HEADS[h].label))} · ${CONF_LABEL[read.conf].label}` : `Also works ${join(hitAlso.map((h) => lower(HEADS[h].label)))}`;
    else if (tier === "main") note = hitMain.length ? `Built for: ${join(hitMain.map((h) => lower(HEADS[h].label)))}` : "";
    else note = `Helps your ${GROUP_LABEL[q.group].toLowerCase()}`;
    out.push({ lite: toLite(e.id), tier, note, goTo, careful, overLevel, inWorkout: have.has(e.id), score, pattern });
  }

  const byScore = (a: Cand, b: Cand) => b.score - a.score || a.lite.name.localeCompare(b.lite.name);
  const strip = ({ pattern: _pattern, ...r }: Cand): PartResult => { void _pattern; return r; };
  return {
    goal: { id: goal, title: PROFILES[goal].title, line: LINE[goal] },
    parts,
    built: diversify(out.filter((c) => c.tier === "main").sort(byScore)).map(strip),
    also: diversify(out.filter((c) => c.tier === "also").sort(byScore)).map(strip),
    hiddenAvoid, outsideKit, noPartInfo, unsplit: valid.length === 0,
  };
}

/** Best first, but each exercise that repeats a movement already higher in the list loses 1.5 points per earlier one, so the top of the list is varied. */
function diversify(sorted: Cand[]): Cand[] {
  const pool = [...sorted], seen = new Map<string, number>(), out: Cand[] = [];
  while (pool.length) {
    let bestI = 0, bestV = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].score <= bestV) break; // the rest can only be lower: the pool is sorted and the penalty never adds points
      const v = pool[i].score - 1.5 * (seen.get(pool[i].pattern) ?? 0);
      if (v > bestV) { bestV = v; bestI = i; }
    }
    const [c] = pool.splice(bestI, 1);
    out.push(c); seen.set(c.pattern, (seen.get(c.pattern) ?? 0) + 1);
  }
  return out;
}
