// Server side. "Your muscles this week": the sets the person really finished in the last 7 days, per muscle, against the range for their goal,
// and which muscles are still recovering. Warm-up sets and sets that were not finished do not count.
import { db } from "@/db";
import { workout, workoutExercise, workoutSet } from "@/db/schema";
import { and, eq, gte, inArray } from "drizzle-orm";
import { PROFILES, goalOf } from "./goals";
import { bandOf, planStatus, planTone, statsOf, SUPPORT, type GroupStat } from "./muscle-load";
import { GROUP_LABEL, RECOVER_HOURS, hardGroups, loadOf, type Group } from "./recovery";

export type MuscleWeek = {
  stats: GroupStat[]; band: [number, number]; focus: string; workouts: number;
  recovering: { label: string; hours: number }[];
};

export async function muscleWeek(userId: string, goal: string | null | undefined, now = Date.now()): Promise<MuscleWeek | null> {
  const done = await db.select({ id: workout.id, startedAt: workout.startedAt, finishedAt: workout.finishedAt }).from(workout)
    .where(and(eq(workout.userId, userId), eq(workout.status, "finished"), gte(workout.startedAt, new Date(now - 7 * 86_400_000))));
  if (!done.length) return null;
  const exs = await db.select().from(workoutExercise).where(inArray(workoutExercise.workoutId, done.map((w) => w.id)));
  const sets = exs.length ? await db.select({ weId: workoutSet.workoutExerciseId, kind: workoutSet.kind }).from(workoutSet).where(and(inArray(workoutSet.workoutExerciseId, exs.map((e) => e.id)), eq(workoutSet.done, true))) : [];
  const itemsOf = (wid: string) => exs.filter((e) => e.workoutId === wid).map((e) => ({ exerciseId: e.exerciseId, sets: sets.filter((x) => x.weId === e.id && x.kind !== "warmup").length, repsMin: 0, repsMax: 0, restSeconds: null }));
  const all = done.flatMap((w) => itemsOf(w.id)).filter((x) => x.sets > 0);
  if (!all.length) return null;
  const g = goalOf(goal), band = bandOf(g);
  const stats = statsOf(all, (grp, d, h) => planStatus(grp, d, h, band), planTone, (grp) => (SUPPORT.includes(grp) ? null : band));

  const last: Partial<Record<Group, number>> = {};
  for (const w of done) for (const grp of hardGroups(loadOf(itemsOf(w.id)))) last[grp] = Math.max(last[grp] ?? 0, (w.finishedAt ?? w.startedAt).getTime());
  const recovering = (Object.entries(last) as [Group, number][])
    .map(([grp, at]) => ({ label: GROUP_LABEL[grp].toLowerCase(), hours: Math.ceil(RECOVER_HOURS[grp] - (now - at) / 3_600_000) }))
    .filter((r) => r.hours > 0).sort((a, b) => b.hours - a.hours);
  return { stats, band, focus: PROFILES[g].focus, workouts: done.length, recovering };
}
