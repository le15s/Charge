// Server-side only (it picks exercises from the library). "Swap this exercise": ranked replacements for ONE exercise of a workout.
// Each one trains the same muscles, uses equipment the person has, respects their level and injury settings, and says why it fits.
// One option can be a superset: the exercise plus a partner for an opposing muscle, done back to back.
import type { WExercise } from "./analyze-workout";
import { EXERCISE_BY_ID, isTimed, toLite, type Exercise } from "./exercises";
import { goalOf, isBigLift } from "./goals";
import { HEADS, headsOf, mainHeads, type HeadKey } from "./heads";
import { prescribe } from "./muscle-load";
import { candidatesForSlot, patternOf, slotOf, SLOTS, type Ctx } from "./program";
import { GROUP_LABEL, GROUP_MUSCLES, trainedGroups, type Group } from "./recovery";
import { restClass, restForClass, restForGroup, type RestClass } from "./rest";
import { estimateMinutes } from "./splits";

export type SwapItem = { exerciseId: string; name: string; muscles: string; equipment: string; level: string; timed: boolean; rc: RestClass; sets: number; repsMin: number; repsMax: number; restSeconds: number | null };
export type SwapOption = { id: string; kind: "single" | "superset"; title: string; items: SwapItem[]; why: string[] };

/** Muscles that work against each other. A superset of two of these keeps reps up (2025 review of supersets), which two exercises for the same muscle do not. */
const OPPOSING: Partial<Record<Group, Group>> = { chest: "back", back: "chest", biceps: "triceps", triceps: "biceps", quads: "hamstrings", hamstrings: "quads", abs: "lower back", "lower back": "abs" };
/** Where a partner for each muscle comes from: real pulls for the back (not shrugs), the usual single-joint or press slots for the rest. */
const PARTNER_SLOTS: Partial<Record<Group, string[]>> = {
  back: ["horiz_pull", "vert_pull", "horiz_pull2"], chest: ["chest_fly", "chest_press", "chest_machine", "chest_incline"], biceps: ["biceps_a", "biceps_b"], triceps: ["triceps_a", "triceps_b"],
  quads: ["quad_iso", "leg_press", "squat"], hamstrings: ["ham_curl", "hinge"], abs: ["abs_a", "abs_b"], "lower back": ["back_ext"],
};
const RANK: Record<string, number> = { beginner: 0, intermediate: 1, expert: 2 };
const ALLOWED: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const lc = (g: Group) => GROUP_LABEL[g].toLowerCase();
const join = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const partName = (h: HeadKey) => HEADS[h].label.toLowerCase();

const item = (e: Exercise, rx: { sets: number; repsMin: number; repsMax: number; restSeconds: number | null }): SwapItem => {
  const l = toLite(e.id);
  return { exerciseId: e.id, name: e.name, muscles: l.muscles, equipment: l.equipment, level: l.level, timed: l.timed, rc: l.rc, ...rx };
};

export function swapOptions(input: { goal: string | null | undefined; level?: string | null; ctx: Ctx; workout: WExercise[]; index: number; max?: number }): SwapOption[] {
  const goal = goalOf(input.goal), level = input.level ?? input.ctx.level ?? "intermediate", { workout, index, ctx } = input;
  const old = workout[index], oe = old && EXERCISE_BY_ID[old.exerciseId];
  if (!oe) return [];
  const mine = trainedGroups(oe).direct;
  if (!mine.length) return [];
  const have = new Set(workout.map((x) => x.exerciseId));
  const usedPatterns = new Set(workout.filter((_, i) => i !== index).map((x) => patternOf(x.exerciseId)));
  const oldPattern = patternOf(old.exerciseId), big = isBigLift(oe), compound = oe.mechanic === "compound";
  const allowed = ALLOWED[ctx.level] ?? 1;
  const dupeOf = workout.find((x, i) => i !== index && patternOf(x.exerciseId) === oldPattern);

  // every exercise from the movement slots that train the same muscles, one entry per exercise
  const pool = new Map<string, { e: Exercise; curated: boolean; order: number }>();
  let order = 0;
  for (const [k, slot] of Object.entries(SLOTS)) {
    if (!slot.muscles.some((m) => mine.some((g) => GROUP_MUSCLES[g].includes(m)))) continue;
    const listed = new Set(slot.pref.map((n) => n.toLowerCase()));
    for (const e of candidatesForSlot(k, ctx)) {
      if (have.has(e.id)) continue;
      const hit = pool.get(e.id), isListed = listed.has(e.name.toLowerCase());
      if (hit) { if (isListed) hit.curated = true; continue; }
      pool.set(e.id, { e, curated: isListed, order: order++ });
    }
  }

  const same = (e: Exercise) => isTimed(e) === isTimed(oe);
  // inside a superset the rest belongs to the group, so it stays; otherwise the rest follows the kind of exercise (rest.ts): it is kept only when
  // the new exercise needs the same sort of rest, and a row that had none gets the one that suits the new exercise and the goal
  const inGroup = !!old.linkNext || (index > 0 && !!workout[index - 1].linkNext);
  const rxFor = (e: Exercise, keepRest = true) => {
    const fresh = prescribe(e, goal, level);
    const rest = !keepRest ? null : inGroup ? old.restSeconds : same(e) && restClass(e) === restClass(oe) ? (old.restSeconds ?? fresh.restSeconds) : fresh.restSeconds;
    return same(e)
      ? { sets: old.sets, repsMin: old.repsMin, repsMax: old.repsMax, restSeconds: rest }
      : { sets: old.sets, repsMin: fresh.repsMin, repsMax: fresh.repsMax, restSeconds: rest };
  };
  // the parts of the muscle the exercise is built for (upper chest, long head...): a swap that keeps them ranks higher, one that changes them says so
  const oldParts = mainHeads(headsOf(oe));

  const scored: { e: Exercise; score: number; why: string[]; slot: string | null; order: number; curated: boolean }[] = [];
  for (const { e, curated, order: o } of pool.values()) {
    const d = trainedGroups(e).direct;
    if (!d.includes(mine[0])) continue;
    const covered = mine.filter((g) => d.includes(g));
    if (covered.length < Math.ceil(mine.length / 2)) continue;
    if (big && !isBigLift(e)) continue;
    if (e.category !== "strength") continue;
    // the main lifts of a strength plan are free-weight or machine lifts, not bodyweight ones
    if (goal === "strength" && big && e.equipment === "body only") continue;
    // a single-joint exercise is replaced by a single-joint exercise and a multi-joint one by a multi-joint one, so the workout keeps its shape
    if (oe.mechanic && e.mechanic && e.mechanic !== oe.mechanic) continue;
    const slotKind = slotOf(e.id) ? SLOTS[slotOf(e.id)!].kind : null;
    if (slotKind && slotKind !== (compound ? "c" : "a")) continue;
    // anything that is not on the hand-picked lists has to move the same way (push or pull) as the exercise it replaces
    if (!curated && oe.force && e.force && e.force !== oe.force) continue;
    let score = 0;
    if (curated) score += 3;
    const pat = patternOf(e.id);
    const fresh = !usedPatterns.has(pat);
    if (fresh) score += 2;
    if (e.mechanic === oe.mechanic) score += 1; else if (compound && e.mechanic !== "compound") score -= 3;
    if (goal === "strength" && big) score += (e.equipment ?? "") === "barbell" ? 1 : (e.equipment ?? "") === "dumbbell" ? 0 : -2;
    if ((RANK[e.level] ?? 1) > allowed) score -= 3;
    const why: string[] = [];
    why.push(covered.length === mine.length ? `Trains the same muscles: ${join(mine.map(lc))}` : `Trains your ${join(covered.map(lc))}`);
    const newParts = mainHeads(headsOf(e));
    if (oldParts.length && newParts.length) {
      const kept = oldParts.filter((h) => newParts.includes(h));
      if (kept.length === oldParts.length) { score += 2; why.push(`Still works your ${join(kept.map(partName))}`); }
      else if (kept.length) { score += 1; why.push(`Works your ${join(newParts.map(partName))}, not only your ${join(oldParts.map(partName))}`); }
      else { score -= 2; why.push(`Works your ${join(newParts.map(partName))} instead of your ${join(oldParts.map(partName))}`); }
    }
    const oldEq = toLite(oe.id).equipment.toLowerCase(), eq = toLite(e.id).equipment.toLowerCase();
    if (dupeOf && fresh) why.push(`A different movement from ${EXERCISE_BY_ID[dupeOf.exerciseId]?.name ?? "another exercise"} in this workout`);
    else if (fresh && pat !== oldPattern) why.push("Adds a movement this workout does not have yet");
    else if (pat === oldPattern) why.push(eq !== oldEq ? `The same kind of movement, with ${eq}` : "The same kind of movement");
    if (eq && eq !== oldEq && !why.some((w) => w.includes(eq))) why.push(`Uses ${eq} instead of ${oldEq || "no equipment"}`);
    if (goal === "strength" && big && (e.equipment ?? "") === "barbell") why.push("A heavy barbell lift, which suits a strength goal");
    scored.push({ e, score, why: why.slice(0, 3), slot: slotOf(e.id), order: o, curated });
  }
  scored.sort((a, b) => b.score - a.score || a.order - b.order);


  // hand-picked exercises first; a couple of others only when there are fewer than two of those
  const listed = scored.filter((s) => s.curated);
  const ranked = listed.length >= 2 ? listed : [...listed, ...scored.filter((s) => !s.curated).slice(0, 2)];
  // a spread of choices: first one per movement slot, then the rest
  const singles: typeof scored = [];
  const slots = new Set<string>();
  for (const s of ranked) { const k = s.slot ?? patternOf(s.e.id); if (!slots.has(k)) { singles.push(s); slots.add(k); } if (singles.length >= 4) break; }
  for (const s of ranked) { if (singles.length >= 4) break; if (!singles.includes(s)) singles.push(s); }
  const options: SwapOption[] = singles.map((s) => ({ id: `single:${s.e.id}`, kind: "single", title: s.e.name, items: [item(s.e, rxFor(s.e))], why: s.why }));

  // a superset: this muscle, then an opposing one, no rest between. Not for the first big lift (it needs its rest) or for a row that is already in a superset.
  const firstBig = workout.findIndex((x) => { const x2 = EXERCISE_BY_ID[x.exerciseId]; return !!x2 && isBigLift(x2); });
  const free = !old.linkNext && !(index > 0 && workout[index - 1].linkNext);
  const opp = OPPOSING[mine[0]];
  if (free && index !== firstBig && opp && singles[0]) {
    const a = singles[0].e;
    let partner: Exercise | undefined;
    for (const k of PARTNER_SLOTS[opp] ?? []) {
      partner = candidatesForSlot(k, ctx).find((e) => e.category === "strength" && !have.has(e.id) && e.id !== a.id && !usedPatterns.has(patternOf(e.id)) && patternOf(e.id) !== patternOf(a.id) && trainedGroups(e).direct.includes(opp) && (EXERCISE_BY_ID[a.id].mechanic === "compound" ? true : e.mechanic !== "compound"));
      if (partner) break;
    }
    if (partner) {
      // the rest comes once, after the pair: the longer of the two exercises' rests (rest.ts)
      const rxA = rxFor(a, false), rxB = (() => { const r = prescribe(partner, goal, level); return { sets: r.sets, repsMin: r.repsMin, repsMax: r.repsMax, restSeconds: restForGroup([restClass(a), restClass(partner)], goal) as number | null }; })();
      // a row with no rest of its own gets the rest that suits it (rest.ts), the same one the workout would start with
      const alone = (x: Exercise) => restForClass(restClass(x), goal);
      const base = workout.map((x) => ({ sets: x.sets, restSeconds: x.restSeconds ?? alone(EXERCISE_BY_ID[x.exerciseId] ?? oe), linkNext: x.linkNext }));
      const rows = (link: boolean) => [...base.slice(0, index), { sets: rxA.sets, restSeconds: alone(a), linkNext: link }, { sets: rxB.sets, restSeconds: rxB.restSeconds ?? alone(partner), linkNext: false }, ...base.slice(index + 1)];
      const saved = Math.round(estimateMinutes(rows(false)) - estimateMinutes(rows(true)));
      // only worth suggesting when it saves real time (the estimate is in steps of 5 minutes)
      if (saved >= 5) {
        const why = [`Pairs your ${lc(mine[0])} with ${lc(opp)}, which work against each other`, `Saves about ${saved} minutes compared with doing the two one after the other`, "In a 2025 review of supersets, pairs of opposing muscles kept reps up"];
        options.splice(Math.min(2, options.length), 0, {
          id: `super:${a.id}+${partner.id}`, kind: "superset", title: `${a.name} + ${partner.name}`,
          items: [item(a, rxA), item(partner, rxB)], why,
        });
      }
    }
  }
  return options.slice(0, input.max ?? 5);
}
