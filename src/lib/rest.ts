// Client-safe. How long to rest between sets, worked out from the exercise itself and the person's goal.
//
// Before this, only the assistant's own plans had goal-specific rest, and it depended on where an exercise sat in the workout. Now the exercise decides:
// a heavy barbell squat needs more rest than a cable curl, in every goal, wherever it is in the session.
//
// What the research says (see the Methods page for the full list):
//  - ACSM position stand (2009): heavy core lifts need at least 2-3 minutes; assistance exercises 1-2 minutes; for muscle size 1-2 minutes
//    (2-3 on heavy core lifts for advanced lifters); local muscular endurance: short rests.
//  - Willardson (2006) review: the length of rest depends on the goal and the load (3-5 minutes for heavy strength work, at least 3 minutes for
//    repeated maximal explosive lifts).
//  - Schoenfeld et al. (2016): trained men who rested 3 minutes gained more strength and more thigh muscle than those who rested 1 minute.
//  - Singer et al. (2024), meta-analysis of 9 studies: resting longer than about 60 seconds gave a small advantage for muscle size, and past about
//    90 seconds no clear extra advantage.
// The exact numbers below are Charge's own choices inside those ranges. They are a starting point, not a law: if you are still out of breath or
// your reps fall off, rest longer; if your reps stay the same with less rest, you can shorten it.

import { PROFILES, isBigLift, type GoalId, goalOf } from "./goals";

export type RestClass = "heavy" | "compound" | "isolation" | "small" | "power";

/** What the rest decision looks at. The `Exercise` type from the library fits this. */
export type RestExercise = { name: string; mechanic: string | null; equipment: string | null; category: string; force: string | null; primaryMuscles: string[] };

const LOWER_BODY = ["quadriceps", "hamstrings", "glutes", "lower back"];
const SMALL_MUSCLES = ["biceps", "triceps", "forearms", "calves", "abdominals", "neck", "shoulders", "adductors", "abductors"];
/** External load: a bodyweight squat is a big lift for the legs but not a heavy one. */
const LOADED = ["barbell", "dumbbell", "machine", "kettlebells", "other", "cable", "e-z curl bar"];

/** The kind of exercise, as far as rest goes. */
export function restClass(e: RestExercise): RestClass {
  if (e.category === "plyometrics" || e.category === "olympic weightlifting") return "power";
  // stretches, cardio and timed holds are not about recovering the muscle between heavy efforts
  if (e.category === "stretching" || e.category === "cardio" || (e.force === "static" && e.mechanic !== "compound")) return "small";
  if (e.category === "powerlifting" || e.category === "strongman") { if (e.equipment !== "bands" && e.equipment !== "body only") return "heavy"; }
  const compound = e.mechanic === "compound";
  if (compound) {
    const big = isBigLift({ mechanic: e.mechanic, primaryMuscles: e.primaryMuscles });
    const lower = e.primaryMuscles.some((m) => LOWER_BODY.includes(m));
    if (big && (e.equipment === "barbell" || (lower && !!e.equipment && LOADED.includes(e.equipment)))) return "heavy";
    return "compound";
  }
  // single-joint work: small muscles recover fastest
  return e.primaryMuscles.length > 0 && e.primaryMuscles.every((m) => SMALL_MUSCLES.includes(m)) ? "small" : "isolation";
}

/** Seconds of rest between sets, by goal and kind of exercise. Every value sits inside the "no warning" band of the workout check (goals.ts okRest) for every role. */
export const REST_TABLE: Record<GoalId, Record<RestClass, number>> = {
  muscle: { heavy: 150, compound: 105, isolation: 75, small: 60, power: 120 },
  strength: { heavy: 210, compound: 150, isolation: 90, small: 75, power: 180 },
  recomp: { heavy: 120, compound: 90, isolation: 75, small: 60, power: 120 },
  maintain: { heavy: 105, compound: 90, isolation: 60, small: 45, power: 120 },
  lose: { heavy: 90, compound: 75, isolation: 60, small: 45, power: 90 },
  endurance: { heavy: 60, compound: 45, isolation: 40, small: 30, power: 75 },
};

export const REST_CLASS_LABEL: Record<RestClass, string> = {
  heavy: "Heavy multi-joint lift",
  compound: "Other multi-joint lift",
  isolation: "Single-joint, big muscle",
  small: "Small muscle, hold or stretch",
  power: "Explosive lift",
};
const CLASS_WHY: Record<RestClass, string> = {
  heavy: "Heavy multi-joint lifts take the most out of you, so they get the longest rest",
  compound: "Multi-joint lifts with a lighter load need a moderate rest",
  isolation: "Single-joint work on a big muscle recovers faster, so a shorter rest is enough",
  small: "Small muscles, holds and stretches recover fastest",
  power: "Explosive lifts need enough rest to stay fast",
};
const GOAL_WHY: Record<GoalId, string> = {
  muscle: "enough to repeat your reps without turning the session into a marathon",
  strength: "strength needs near-full recovery between heavy sets",
  recomp: "close to the muscle-building numbers, a little shorter",
  maintain: "short, steady sessions are enough to hold what you have",
  lose: "a little shorter to keep the pace up, long enough to keep the lifts heavy",
  endurance: "short rests keep your muscles working under fatigue",
};

/** "2:30" for 150 seconds. */
export const fmtRest = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** "2 min 30 s" for sentences. */
export const sayRest = (s: number) => (s < 60 ? `${s} s` : s % 60 === 0 ? `${s / 60} min` : `${Math.floor(s / 60)} min ${s % 60} s`);

export type RestAdvice = { seconds: number; cls: RestClass; classLabel: string; why: string };

/** The rest for a kind of exercise (the browser has the kind of each exercise, `rc`, but not the whole exercise). */
export const restForClass = (cls: RestClass, goal: string | null | undefined): number => REST_TABLE[goalOf(goal)][cls];

/**
 * Rest after a superset, tri-set or giant set. The rest comes once, after the last exercise, so it is the longest of the rests its exercises would
 * get on their own: the hardest lift in the group decides how long you need. This is Charge's own rule, no study fixes this number.
 */
export const restForGroup = (classes: RestClass[], goal: string | null | undefined): number => Math.max(...classes.map((c) => restForClass(c, goal)));

/** The rest that suits this exercise and this goal. */
export function restFor(e: RestExercise, goal: string | null | undefined): RestAdvice {
  const g = goalOf(goal), cls = restClass(e), seconds = restForClass(cls, g);
  return { seconds, cls, classLabel: REST_CLASS_LABEL[cls], why: `${CLASS_WHY[cls]}. For ${PROFILES[g].focus}, ${GOAL_WHY[g]}.` };
}

/**
 * The rest a row should have after its exercise is replaced by another. A rest the person chose is kept. A rest that was just the automatic one
 * for the old exercise (or no rest at all) becomes the automatic one for the new exercise, so "auto" stays auto.
 */
export function restAfterReplace(oldEx: RestExercise | undefined, newEx: RestExercise, oldRest: number | null, goal: string | null | undefined): number {
  const auto = restFor(newEx, goal).seconds;
  if (oldRest == null || !oldEx) return auto;
  return restFor(oldEx, goal).seconds === oldRest ? auto : oldRest;
}
