"use server";

import { db } from "@/db";
import { routineExercise, workoutExercise, workoutSet } from "@/db/schema";
import { EXERCISE_BY_ID, toLite } from "@/lib/exercises";
import { routineIdOfExercise, workoutIdOfExercise } from "@/lib/ownership";
import { isSided, looksOneSided, startFrom, wasSided } from "@/lib/sides";
import { requireUser } from "@/lib/session";
import { cleanVersionIds, versionSuggestions } from "@/lib/versions";
import { lastPerformance } from "@/lib/workouts";
import { and, asc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";

const uid = () => crypto.randomUUID();

/** Exercises that look like other versions of this one (same movement, other equipment), for the picker. */
export async function suggestVersions(exerciseId: string) {
  await requireUser();
  return versionSuggestions(exerciseId, 8).map((e) => toLite(e.id));
}

/** The other versions a routine's exercise offers during the workout (none, or up to three). */
export async function setRoutineVersions(reId: string, altIds: string[]) {
  const user = await requireUser();
  const rid = await routineIdOfExercise(user.id, reId);
  if (!rid) return null;
  const [cur] = await db.select().from(routineExercise).where(eq(routineExercise.id, reId));
  if (!cur) return null;
  const ids = cleanVersionIds(altIds, cur.exerciseId);
  await db.update(routineExercise).set({ altIds: ids.length ? ids : null }).where(eq(routineExercise.id, reId));
  revalidatePath(`/workouts/${rid}`);
  return ids.map((id) => toLite(id));
}

/** The other versions on offer for an exercise of the running workout (the first row of its group). */
export async function setWorkoutVersions(weId: string, altIds: string[]) {
  const user = await requireUser();
  const wid = await workoutIdOfExercise(user.id, weId);
  if (!wid) return null;
  const [cur] = await db.select().from(workoutExercise).where(eq(workoutExercise.id, weId));
  if (!cur || cur.versionOf) return null;
  const ids = cleanVersionIds(altIds, cur.exerciseId);
  await db.update(workoutExercise).set({ altIds: ids.length ? ids : null }).where(eq(workoutExercise.id, weId));
  return ids.map((id) => toLite(id));
}

/**
 * Do sets with another version of an exercise. `mainId` is the first row of the group. `exerciseId` is the version to move to: the main exercise itself,
 * one of its other versions, or any exercise that the person just added as a version.
 * Which sets move: `setIds` when given, otherwise every working set that is not done yet in `fromId` (the row being looked at; the main row when left out).
 * A set that is not done takes the numbers from the last time that version was done (the weight of a barbell is no use for dumbbells);
 * a set that is done keeps its numbers. The version's row is created the first time it is used and removed when the workout ends with no finished set in it.
 */
export async function moveToVersion(mainId: string, exerciseId: string, opt: { setIds?: string[]; fromId?: string } = {}) {
  const user = await requireUser();
  const wid = await workoutIdOfExercise(user.id, mainId);
  if (!wid || !EXERCISE_BY_ID[exerciseId]) return null;
  const [main] = await db.select().from(workoutExercise).where(eq(workoutExercise.id, mainId));
  if (!main || main.versionOf) return null;
  const group = await db.select().from(workoutExercise).where(eq(workoutExercise.versionOf, mainId));
  const rows = [main, ...group];
  const known = new Set<string>([main.exerciseId, ...(main.altIds ?? []), ...group.map((g) => g.exerciseId)]);
  if (!known.has(exerciseId)) {
    // a version picked during the workout: it joins the list of versions on offer
    await db.update(workoutExercise).set({ altIds: cleanVersionIds([...(main.altIds ?? []), exerciseId], main.exerciseId) }).where(eq(workoutExercise.id, mainId));
  }

  const last = (await lastPerformance(user.id, [exerciseId]))[exerciseId] ?? [];
  let target = rows.find((r) => r.exerciseId === exerciseId);
  let created = false;
  if (!target) {
    const perSide = wasSided(last) || (main.perSide && looksOneSided(EXERCISE_BY_ID[exerciseId].name));
    const id = uid();
    await db.insert(workoutExercise).values({ id, workoutId: wid, exerciseId, position: main.position, restSeconds: main.restSeconds, repsMin: main.repsMin, repsMax: main.repsMax, linkNext: false, perSide, versionOf: mainId });
    [target] = await db.select().from(workoutExercise).where(eq(workoutExercise.id, id));
    rows.push(target); created = true;
  }
  const rowIds = rows.map((r) => r.id);
  const all = await db.select().from(workoutSet).where(inArray(workoutSet.workoutExerciseId, rowIds)).orderBy(asc(workoutSet.position));
  const fromId = opt.fromId && rowIds.includes(opt.fromId) ? opt.fromId : mainId;
  const moving = (opt.setIds
    ? all.filter((s) => opt.setIds!.includes(s.id))
    : all.filter((s) => s.workoutExerciseId === fromId && !s.done && s.kind !== "skipped" && s.kind !== "warmup")
  ).filter((s) => s.workoutExerciseId !== target!.id);

  // a finished set that was logged per side needs the target to be per side too
  let perSide = target.perSide;
  if (!perSide && moving.some((s) => s.done && isSided(s))) {
    perSide = true;
    await db.update(workoutExercise).set({ perSide: true }).where(eq(workoutExercise.id, target.id));
    for (const s of all.filter((x) => x.workoutExerciseId === target!.id && !isSided(x))) await db.update(workoutSet).set({ weightKgR: s.weightKg, repsR: s.reps }).where(eq(workoutSet.id, s.id));
  }

  const there = all.filter((s) => s.workoutExerciseId === target!.id);
  let pos = there.reduce((m, s) => Math.max(m, s.position + 1), 0);
  let working = there.filter((s) => s.kind !== "warmup" && s.kind !== "skipped").length;
  for (const s of moving) {
    let patch: Partial<typeof workoutSet.$inferInsert> = { workoutExerciseId: target.id, position: pos++ };
    if (!s.done) {
      const warm = s.kind === "warmup";
      const ref = !warm && last.length ? last[Math.min(working, last.length - 1)] : null;
      if (!warm) working++;
      const n = startFrom(ref, perSide);
      // no earlier numbers for this version: the reps carry over (the rep range is the same), the weight is left empty
      patch = { ...patch, weightKg: ref ? n.weightKg : null, reps: ref ? n.reps : s.reps, weightKgR: perSide ? (ref ? n.weightKgR : null) : null, repsR: perSide ? (ref ? n.repsR : s.repsR ?? s.reps) : null };
    }
    await db.update(workoutSet).set(patch).where(eq(workoutSet.id, s.id));
  }
  const after = await db.select().from(workoutSet).where(and(eq(workoutSet.workoutExerciseId, target.id))).orderBy(asc(workoutSet.position));
  return {
    created, perSide,
    row: { id: target.id, exerciseId, lite: toLite(exerciseId), prev: last, repsMin: target.repsMin, repsMax: target.repsMax, restSeconds: target.restSeconds, perSide },
    sets: after.map((s) => ({ id: s.id, kind: s.kind, weightKg: s.weightKg, reps: s.reps, weightKgR: s.weightKgR, repsR: s.repsR, done: s.done })),
    moved: moving.map((s) => s.id),
    altIds: cleanVersionIds([...(main.altIds ?? []), ...(known.has(exerciseId) ? [] : [exerciseId])], main.exerciseId),
  };
}
