// The database side of records, the calendar and the weekly totals. Everything here reads only the person's own FINISHED workouts.
import { db } from "@/db";
import { workout, workoutExercise, workoutSet } from "@/db/schema";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { isTimed } from "./exercises";
import { bestOf, type Best, type Row } from "./records";

/** Every ticked set the person logged in a finished workout (only some exercises when `exerciseIds` is given), as flat rows for records.ts. */
export async function setRows(userId: string, exerciseIds?: string[]): Promise<Row[]> {
  if (exerciseIds && !exerciseIds.length) return [];
  const rows = await db
    .select({ wid: workout.id, at: workout.startedAt, ex: workoutExercise.exerciseId, kind: workoutSet.kind, kg: workoutSet.weightKg, reps: workoutSet.reps, kgR: workoutSet.weightKgR, repsR: workoutSet.repsR })
    .from(workoutSet)
    .innerJoin(workoutExercise, eq(workoutSet.workoutExerciseId, workoutExercise.id))
    .innerJoin(workout, eq(workoutExercise.workoutId, workout.id))
    .where(and(eq(workout.userId, userId), eq(workout.status, "finished"), eq(workoutSet.done, true), exerciseIds ? inArray(workoutExercise.exerciseId, exerciseIds) : undefined));
  return rows.map((r) => ({ wid: r.wid, at: r.at instanceof Date ? r.at.getTime() : Number(r.at), ex: r.ex, timed: isTimed(r.ex), kind: r.kind, weightKg: r.kg, reps: r.reps, weightKgR: r.kgR, repsR: r.repsR }));
}

/** The best of each kind for each of these exercises, from all finished workouts. An exercise never done is left out. */
export async function bestsFor(userId: string, exerciseIds: string[]): Promise<Record<string, Best>> {
  const ids = [...new Set(exerciseIds)];
  const rows = await setRows(userId, ids);
  const by = new Map<string, Row[]>();
  for (const r of rows) by.set(r.ex, [...(by.get(r.ex) ?? []), r]);
  const out: Record<string, Best> = {};
  for (const [ex, list] of by) { const b = bestOf(list, list[0].timed); if (Object.keys(b).length) out[ex] = b; }
  return out;
}

export type WorkoutSummary = { id: string; at: number; name: string; minutes: number | null; sets: number; volumeKg: number };

/** One line per finished workout since `sinceMs` (newest first, at most 1500): when, how long, working sets and kilos lifted. For the calendar and the weekly totals. */
export async function workoutSummaries(userId: string, sinceMs: number): Promise<WorkoutSummary[]> {
  const counts = sql`${workoutSet.done} = 1 and ${workoutSet.kind} not in ('warmup', 'skipped')`;
  const rows = await db
    .select({
      id: workout.id, at: workout.startedAt, end: workout.finishedAt, name: workout.name,
      sets: sql<number>`coalesce(sum(case when ${counts} then 1 else 0 end), 0)`,
      volume: sql<number>`coalesce(sum(case when ${counts} then max(coalesce(${workoutSet.weightKg}, 0), 0) * coalesce(${workoutSet.reps}, 0) + max(coalesce(${workoutSet.weightKgR}, 0), 0) * coalesce(${workoutSet.repsR}, 0) else 0 end), 0)`,
    })
    .from(workout)
    .leftJoin(workoutExercise, eq(workoutExercise.workoutId, workout.id))
    .leftJoin(workoutSet, eq(workoutSet.workoutExerciseId, workoutExercise.id))
    .where(and(eq(workout.userId, userId), eq(workout.status, "finished"), gte(workout.startedAt, new Date(sinceMs))))
    .groupBy(workout.id)
    .orderBy(desc(workout.startedAt))
    .limit(1500);
  return rows.map((r) => {
    const at = r.at instanceof Date ? r.at.getTime() : Number(r.at);
    const end = r.end ? (r.end instanceof Date ? r.end.getTime() : Number(r.end)) : null;
    return { id: r.id, at, name: r.name, minutes: end != null && end >= at ? Math.round((end - at) / 60000) : null, sets: Number(r.sets), volumeKg: Number(r.volume) };
  });
}
