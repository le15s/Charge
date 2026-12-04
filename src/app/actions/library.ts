"use server";

import { extrasFor } from "@/lib/exercise-extras";
import { sideLinks } from "@/lib/one-sided";
import { EXERCISE_BY_ID, isTimed, searchExercises, toLite } from "@/lib/exercises";
import { db } from "@/db";
import { bodyWeight, workout, workoutExercise, workoutSet } from "@/db/schema";
import { EQUIPMENT_LABEL, LEVEL_LABEL, MUSCLE_LABEL } from "@/lib/labels";
import { PROFILES, aimFor, goalOf, isBigLift } from "@/lib/goals";
import { CONF_LABEL, HEADS, headsOf } from "@/lib/heads";
import { METHOD_BY_ID, SOURCES, methodsFor, shortCite } from "@/lib/methods";
import { muscleTiers } from "@/lib/muscles";
import { muscleSource } from "@/lib/muscle-source";
import { GROUP_LABEL } from "@/lib/recovery";
import { restFor } from "@/lib/rest";
import { bestOf } from "@/lib/records";
import { variationsFor } from "@/lib/variations";
import { getProfile, requireUser } from "@/lib/session";
import { sidesOf } from "@/lib/sides";
import { e1rm } from "@/lib/units";
import { LIFT_FOR, standingFor } from "@/lib/strength-standards";
import { and, desc, eq } from "drizzle-orm";

export async function searchLibrary(f: { q: string; muscle: string; equipment: string; level: string; category: string }, offset: number) {
  await requireUser();
  const r = searchExercises({ q: f.q, muscle: f.muscle || undefined, equipment: f.equipment || undefined, level: f.level || undefined, category: f.category || undefined }, 30, offset);
  return { total: r.total, exact: r.exact, items: r.items.map((e) => toLite(e.id)) };
}

/** weightKgR and repsR are the right side when the set was logged per side (weightKg and reps are then the left side). */
export type HistorySet = { id: string; at: number; weightKg: number | null; reps: number | null; weightKgR: number | null; repsR: number | null; kind: string };
export type HistorySession = { workoutId: string; at: number; topKg: number; bestE1rmKg: number; bestReps: number; sets: number };

/** Everything the exercise sheet shows: how-to, muscle tiers and this user's own history. */
export async function getExerciseSheet(id: string) {
  const user = await requireUser();
  const e = EXERCISE_BY_ID[id];
  if (!e) return null;
  const p = await getProfile(user.id);

  const rows = await db
    .select({ id: workoutSet.id, kind: workoutSet.kind, weightKg: workoutSet.weightKg, reps: workoutSet.reps, weightKgR: workoutSet.weightKgR, repsR: workoutSet.repsR, completedAt: workoutSet.completedAt, position: workoutSet.position, workoutId: workout.id, startedAt: workout.startedAt })
    .from(workoutSet)
    .innerJoin(workoutExercise, eq(workoutExercise.id, workoutSet.workoutExerciseId))
    .innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
    .where(and(eq(workout.userId, user.id), eq(workout.status, "finished"), eq(workoutExercise.exerciseId, id), eq(workoutSet.done, true)))
    .orderBy(desc(workout.startedAt), desc(workoutSet.position));

  const stamp = (r: (typeof rows)[number]) => (r.completedAt ?? r.startedAt).getTime();
  const sets: HistorySet[] = rows.slice(0, 15).map((r) => ({ id: r.id, at: stamp(r), weightKg: r.weightKg, reps: r.reps, weightKgR: r.weightKgR, repsR: r.repsR, kind: r.kind }));

  // one point per workout for the graph (warm-ups do not count as progress)
  const byWorkout = new Map<string, HistorySession>();
  for (const r of rows) {
    if (r.kind === "warmup") continue;
    const s = byWorkout.get(r.workoutId) ?? { workoutId: r.workoutId, at: r.startedAt.getTime(), topKg: 0, bestE1rmKg: 0, bestReps: 0, sets: 0 };
    // a set logged per side counts once as a set, and its best side counts for the records
    for (const x of sidesOf(r)) { const w = x.weightKg ?? 0, reps = x.reps ?? 0; s.topKg = Math.max(s.topKg, w); s.bestE1rmKg = Math.max(s.bestE1rmKg, e1rm(w, reps)); s.bestReps = Math.max(s.bestReps, reps); }
    s.sets += 1;
    byWorkout.set(r.workoutId, s);
  }
  const sessions = [...byWorkout.values()].sort((a, b) => a.at - b.at).slice(-20);
  // all-time bests over every finished set of this exercise (the graph above only shows the last 20 workouts), by the rules in src/lib/records.ts
  const best = bestOf(rows.map((r) => ({ weightKg: r.weightKg, reps: r.reps, weightKgR: r.weightKgR, repsR: r.repsR, kind: r.kind })), isTimed(e));

  // Where the best estimated 1RM stands against other people who train (src/lib/strength-standards.ts), for the four plain barbell lifts only.
  // Bodyweight: the latest weigh-in, else the weight from sign-up.
  let standing: ReturnType<typeof standingFor> = null;
  if (best.e1rm && LIFT_FOR[id]) {
    const [w] = await db.select({ kg: bodyWeight.weightKg }).from(bodyWeight).where(eq(bodyWeight.userId, user.id)).orderBy(desc(bodyWeight.day)).limit(1);
    standing = standingFor(id, best.e1rm, w?.kg ?? p.weightKg, p.gender);
  }

  // What the assistant aims for on this kind of exercise, and which training methods suit it. Only for lifting exercises:
  // stretches, cardio and the like have no sets-and-reps target here.
  const lifting = e.category === "strength" || e.category === "powerlifting";
  const timed = isTimed(e);
  const big = isBigLift(e);
  const goalId = goalOf(p.goal);
  const aim = lifting && !timed ? aimFor(goalId, big) : null;
  const goal = aim ? { title: PROFILES[goalId].title, ...aim } : null;
  const methods = lifting
    ? methodsFor({ mechanic: e.mechanic, equipment: e.equipment, bigLift: big, timed }, goalId).map((t) => ({ id: t.id, name: METHOD_BY_ID[t.id].name, tag: METHOD_BY_ID[t.id].tag, why: t.why }))
    : [];

  // The rest that suits this exercise and this goal (rest.ts): for lifts, not for stretches and cardio
  const restAdvice = ["strength", "powerlifting", "plyometrics", "olympic weightlifting", "strongman"].includes(e.category) ? restFor(e, goalId) : null;
  // Which part of the muscle it works (heads.ts), and how well supported that is. null when no part can be named: then the whole muscle counts.
  const read = headsOf(e);
  const parts = read.hits.length
    ? {
        hits: read.hits.map((h) => ({ key: h.head, label: HEADS[h.head].label, group: GROUP_LABEL[HEADS[h.head].group], where: HEADS[h.head].where, level: h.level })),
        why: read.why, conf: read.conf, confLabel: CONF_LABEL[read.conf].label, confText: CONF_LABEL[read.conf].text,
        sources: read.src.map((sid) => ({ id: sid as string, label: shortCite(sid), url: SOURCES[sid].url })),
      }
    : null;

  const tiers = muscleTiers(e);
  const eq_ = e.equipment ? (EQUIPMENT_LABEL[e.equipment] ?? e.equipment) : "No equipment";
  const main = tiers.main.map((m) => MUSCLE_LABEL[m] ?? m).join(" and ");
  const summary = `${e.mechanic === "isolation" ? "An isolation" : e.mechanic === "compound" ? "A compound" : "A"} ${e.force ? `${e.force} ` : ""}exercise that mainly trains your ${main.toLowerCase()}, done with ${eq_.toLowerCase()}. ${LEVEL_LABEL[e.level]} level.`.replace(/\s+/g, " ");

  return {
    lite: toLite(id),
    summary,
    instructions: e.instructions,
    extras: extrasFor(id),
    sides: sideLinks(id),
    tiers,
    source: muscleSource(id),
    goal,
    goalTitle: PROFILES[goalId].title,
    restAdvice,
    parts,
    variations: variationsFor(id),
    methods,
    units: (p.units === "lb" ? "lb" : "kg") as "kg" | "lb",
    sets,
    sessions,
    best,
    standing,
    totalSets: rows.length,
  };
}
