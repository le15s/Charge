"use server";

import { db } from "@/db";
import { profile, workout, workoutExercise, workoutSet } from "@/db/schema";
import { EXERCISE_BY_ID, isTimed, toLite } from "@/lib/exercises";
import { getRoutine, lastPerformance } from "@/lib/workouts";
import { isSided, looksOneSided, sidesDiffer, startFrom, wasSided, weakerSide, type SideSet } from "@/lib/sides";
import { ownsWorkout, workoutIdOfExercise, workoutIdOfSet } from "@/lib/ownership";
import { restAfterReplace, restClass, restFor, restForGroup } from "@/lib/rest";
import { getProfile, requireUser } from "@/lib/session";
import { groupsOf, linksToClearAfterRemove } from "@/lib/superset";
import { and, asc, eq, gt, gte, inArray, isNull, max, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const uid = () => crypto.randomUUID();

/** What an exercise should be prescribed when it comes from the swap slider (sets, reps range, rest). */
const Rx = z.object({ sets: z.number().int().min(1).max(15), repsMin: z.number().int().min(1).max(200), repsMax: z.number().int().min(1).max(200), restSeconds: z.number().int().min(10).max(900).nullable() });
type Rx = z.infer<typeof Rx>;
/** Weights and reps for sets that start fresh (a new exercise): from the last time it was done, else empty. Warm-ups start empty. `perSide`: each side gets its own numbers (src/lib/sides.ts). */
function freshSets(rows: { id: string; kind: string }[], last: SideSet[], perSide: boolean) {
  let w = 0;
  return rows.map((s) => {
    const warm = s.kind === "warmup";
    const ref = !warm && last.length ? last[Math.min(w, last.length - 1)] : null;
    if (!warm) w++;
    return { id: s.id, kind: s.kind === "skipped" ? "normal" : s.kind, ...startFrom(ref, perSide) };
  });
}

/** Start a workout from a routine (or an empty one) and open the tracker. */
export async function startWorkout(routineId: string | null) {
  const user = await requireUser();
  const [existing] = await db.select().from(workout).where(and(eq(workout.userId, user.id), eq(workout.status, "active")));
  if (existing) redirect(`/workout/${existing.id}`);

  const r = routineId ? await getRoutine(user.id, routineId) : null;
  const id = uid();
  await db.insert(workout).values({ id, userId: user.id, routineId: r?.id ?? null, name: r?.name ?? "Quick workout", startedAt: new Date() });
  if (r?.exercises.length) {
    const last = await lastPerformance(user.id, r.exercises.map((e) => e.exerciseId));
    const goal = (await getProfile(user.id))?.goal;
    const groupOf = new Map<number, number[]>();
    for (const g of groupsOf(r.exercises)) for (const k of g) groupOf.set(k, g);
    for (const [i, e] of r.exercises.entries()) {
      const weId = uid();
      // a row with no rest of its own (older workouts) gets the rest that suits the exercise and the goal. Inside a superset only the last exercise has a
      // rest (the one after the group): the longest of the group's. The others have none, because you go straight on.
      const group = (groupOf.get(i) ?? [i]).map((k) => EXERCISE_BY_ID[r.exercises[k].exerciseId]).filter((x) => !!x);
      const restSeconds = e.restSeconds ?? (e.linkNext || !group.length ? null : restForGroup(group.map(restClass), goal));
      const prev = last[e.exerciseId] ?? [];
      // one side at a time when the workout says so, or when it was done that way last time (the person can switch it off in the tracker)
      const perSide = e.perSide || wasSided(prev);
      await db.insert(workoutExercise).values({ id: weId, workoutId: id, exerciseId: e.exerciseId, position: e.position, restSeconds, repsMin: e.repsMin, repsMax: e.repsMax, linkNext: e.linkNext, perSide, altIds: e.altIds?.length ? e.altIds : null });
      // the weight goes up 2.5 kg when every set last time reached the top of the rep range (judged on the weaker side when it was done per side)
      const bump = prev.length >= Math.min(e.sets, 2) && !isTimed(EXERCISE_BY_ID[e.exerciseId]) && prev.every((s) => { const w = weakerSide(s); return (w.reps ?? 0) >= e.repsMax && (w.weightKg ?? 0) > 0; }) ? 2.5 : 0;
      const up = (kg: number | null) => (kg != null ? kg + (kg ? bump : 0) : null);
      const rows = Array.from({ length: e.sets }, (_, i) => {
        const ref = prev.length ? prev[Math.min(i, prev.length - 1)] : null;
        const n = startFrom(ref, perSide);
        const reps = (r: number | null) => (ref ? (bump ? e.repsMin : r) : null);
        return { id: uid(), workoutExerciseId: weId, position: i, kind: "normal", weightKg: up(n.weightKg), reps: reps(n.reps), weightKgR: perSide ? up(n.weightKgR) : null, repsR: perSide ? reps(n.repsR) : null, done: false };
      });
      await db.insert(workoutSet).values(rows);
    }
  }
  redirect(`/workout/${id}`);
}

export async function renameWorkout(id: string, name: string) {
  const user = await requireUser();
  const n = z.string().trim().min(1).max(80).safeParse(name);
  if (!n.success || !(await ownsWorkout(user.id, id))) return;
  await db.update(workout).set({ name: n.data }).where(eq(workout.id, id));
}

export async function addWorkoutExercise(workoutId: string, exerciseId: string, rx?: Rx, at?: number) {
  const user = await requireUser();
  if (!(await ownsWorkout(user.id, workoutId)) || !EXERCISE_BY_ID[exerciseId]) return null;
  // rows that only hold the sets done with another version of an exercise are not places in the list
  const rows = await db.select({ position: workoutExercise.position, linkNext: workoutExercise.linkNext }).from(workoutExercise).where(and(eq(workoutExercise.workoutId, workoutId), isNull(workoutExercise.versionOf))).orderBy(asc(workoutExercise.position));
  // where it goes: the end, or a place in the list (never in the middle of a superset)
  let idx = Number.isInteger(at) ? Math.min(Math.max(at as number, 0), rows.length) : rows.length;
  while (idx > 0 && idx < rows.length && rows[idx - 1].linkNext) idx++;
  const position = idx < rows.length ? rows[idx].position : (rows[rows.length - 1]?.position ?? -1) + 1;
  if (idx < rows.length) await db.update(workoutExercise).set({ position: sql`${workoutExercise.position} + 1` }).where(and(eq(workoutExercise.workoutId, workoutId), gte(workoutExercise.position, position)));
  const timed = isTimed(EXERCISE_BY_ID[exerciseId]);
  const given = Rx.safeParse(rx);
  // no numbers given: the rest is the one that suits this exercise and the person's goal (the person can change it)
  const goal = (await getProfile(user.id))?.goal;
  const base = given.success ? { ...given.data, repsMax: Math.max(given.data.repsMax, given.data.repsMin) } : { sets: 3, repsMin: timed ? 30 : 8, repsMax: timed ? 60 : 12, restSeconds: restFor(EXERCISE_BY_ID[exerciseId], goal).seconds as number | null };
  const weId = uid();
  const last = (await lastPerformance(user.id, [exerciseId]))[exerciseId] ?? [];
  // done one side at a time last time: it starts that way (the person can switch it off)
  const perSide = wasSided(last);
  await db.insert(workoutExercise).values({ id: weId, workoutId, exerciseId, position, restSeconds: base.restSeconds, repsMin: base.repsMin, repsMax: base.repsMax, perSide });
  const sets = Array.from({ length: base.sets }, (_, i) => { const ref = last.length ? last[Math.min(i, last.length - 1)] : null; return { id: uid(), workoutExerciseId: weId, position: i, kind: "normal", ...startFrom(ref, perSide), done: false, completedAt: null }; });
  await db.insert(workoutSet).values(sets);
  return { id: weId, at: idx, exerciseId, lite: toLite(exerciseId), restSeconds: base.restSeconds, repsMin: base.repsMin, repsMax: base.repsMax, note: null as string | null, linkNext: false, perSide, sets, prev: last };
}

/**
 * Put another exercise in place of this one. Sets that are already finished belong to the old exercise, so they stay with it and the
 * sets still to do move to a new row right after it (split: true). With nothing finished, the row simply becomes the new exercise.
 * Sets you skipped on the old exercise stay with it as skipped.
 */
export async function replaceWorkoutExercise(weId: string, exerciseId: string, rx?: Rx) {
  const user = await requireUser();
  const wid = await workoutIdOfExercise(user.id, weId);
  if (!wid || !EXERCISE_BY_ID[exerciseId]) return null;
  const [cur] = await db.select().from(workoutExercise).where(eq(workoutExercise.id, weId));
  if (!cur) return null;
  const sets = await db.select().from(workoutSet).where(eq(workoutSet.workoutExerciseId, weId)).orderBy(asc(workoutSet.position));
  const finished = sets.filter((s) => s.done);
  const moving = sets.filter((s) => !s.done && (s.kind !== "skipped" || !finished.length));
  const last = (await lastPerformance(user.id, [exerciseId]))[exerciseId] ?? [];
  // one side at a time again when the new exercise was done that way last time, or this row was per side and the new exercise is one arm / one leg too
  const perSide = wasSided(last) || (cur.perSide && looksOneSided(EXERCISE_BY_ID[exerciseId].name));
  const timedNew = isTimed(EXERCISE_BY_ID[exerciseId]);
  const given = Rx.safeParse(rx);
  // the rest follows the exercise: an automatic rest becomes the new exercise's automatic rest, a rest the person chose stays (and so does a superset's)
  const goal = (await getProfile(user.id))?.goal;
  const nextRest = cur.linkNext ? cur.restSeconds : restAfterReplace(EXERCISE_BY_ID[cur.exerciseId], EXERCISE_BY_ID[exerciseId], cur.restSeconds, goal);
  const prescription = given.success
    ? { repsMin: given.data.repsMin, repsMax: Math.max(given.data.repsMax, given.data.repsMin), restSeconds: given.data.restSeconds ?? nextRest }
    : timedNew !== isTimed(EXERCISE_BY_ID[cur.exerciseId])
      ? { repsMin: timedNew ? 30 : 8, repsMax: timedNew ? 60 : 12, restSeconds: nextRest }
      : { repsMin: cur.repsMin ?? 8, repsMax: cur.repsMax ?? 12, restSeconds: nextRest };

  const split = finished.length > 0;
  const detached: string[] = [], removed: string[] = [];
  let rowId = weId;
  if (split) {
    rowId = uid();
    await db.update(workoutExercise).set({ position: sql`${workoutExercise.position} + 1` }).where(and(eq(workoutExercise.workoutId, wid), gt(workoutExercise.position, cur.position)));
    await db.insert(workoutExercise).values({ id: rowId, workoutId: wid, exerciseId, position: cur.position + 1, ...prescription, linkNext: cur.linkNext, perSide });
    await db.update(workoutExercise).set({ linkNext: false }).where(eq(workoutExercise.id, weId));
  } else {
    await db.update(workoutExercise).set({ exerciseId, ...prescription, perSide, ...(cur.versionOf ? {} : { altIds: null }) }).where(eq(workoutExercise.id, weId));
    // the other versions of the old exercise do not belong to the new one: the ones with finished sets stay as exercises of their own, the empty ones go
    if (!cur.versionOf) {
      const kids = await db.select({ id: workoutExercise.id }).from(workoutExercise).where(eq(workoutExercise.versionOf, weId));
      for (const k of kids) {
        const kept = await db.select({ id: workoutSet.id }).from(workoutSet).where(and(eq(workoutSet.workoutExerciseId, k.id), or(eq(workoutSet.done, true), eq(workoutSet.kind, "skipped")))).limit(1);
        if (kept.length) { await db.update(workoutExercise).set({ versionOf: null }).where(eq(workoutExercise.id, k.id)); detached.push(k.id); }
        else { await db.delete(workoutExercise).where(eq(workoutExercise.id, k.id)); removed.push(k.id); }
      }
    }
  }

  // the sets still to do: same rows in the same order, refilled from the last time this exercise was done
  const fresh = freshSets(moving, last, perSide);
  for (const f of fresh) await db.update(workoutSet).set({ workoutExerciseId: rowId, kind: f.kind, weightKg: f.weightKg, reps: f.reps, weightKgR: f.weightKgR, repsR: f.repsR, done: false, completedAt: null }).where(eq(workoutSet.id, f.id));
  let out = fresh.map((f) => ({ id: f.id, kind: f.kind, weightKg: f.weightKg, reps: f.reps, weightKgR: f.weightKgR, repsR: f.repsR }));
  if (!out.length) { // everything was finished or skipped: start the new exercise with a few fresh sets
    const n = given.success ? given.data.sets : 3;
    const rows = Array.from({ length: n }, (_, i) => { const ref = last.length ? last[Math.min(i, last.length - 1)] : null; return { id: uid(), workoutExerciseId: rowId, position: i, kind: "normal", ...startFrom(ref, perSide), done: false, completedAt: null }; });
    await db.insert(workoutSet).values(rows);
    out = rows.map((r) => ({ id: r.id, kind: r.kind, weightKg: r.weightKg, reps: r.reps, weightKgR: r.weightKgR, repsR: r.repsR }));
  }
  return { split, detached, removed, row: { id: rowId, exerciseId, lite: toLite(exerciseId), prev: last, ...prescription, linkNext: cur.linkNext, perSide, sets: out } };
}

export async function removeWorkoutExercise(weId: string) {
  const user = await requireUser();
  const wid = await workoutIdOfExercise(user.id, weId);
  if (!wid) return;
  // a superset never changes partner by surprise: if the one before it was linked to this exercise, that link goes
  const before = await db.select().from(workoutExercise).where(and(eq(workoutExercise.workoutId, wid), isNull(workoutExercise.versionOf))).orderBy(asc(workoutExercise.position));
  const clear = linksToClearAfterRemove(before, weId);
  if (clear.length) await db.update(workoutExercise).set({ linkNext: false }).where(inArray(workoutExercise.id, clear));
  // the other versions of an exercise go with it
  await db.delete(workoutExercise).where(or(eq(workoutExercise.id, weId), eq(workoutExercise.versionOf, weId)));
}

/**
 * Change one exercise of a workout. `perSide` switches "each side separately" on or off for it:
 * on, every set starts with the right side equal to the left (change only the side that differs); off, the right side goes,
 * unless a finished set has different left and right numbers (that would lose one of them), then it stays on and says why.
 */
export async function updateWorkoutExercise(weId: string, data: { restSeconds?: number | null; note?: string | null; linkNext?: boolean; perSide?: boolean }): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser();
  const wid = await workoutIdOfExercise(user.id, weId);
  if (!wid) return { ok: false, error: "Exercise not found." };
  const p = z.object({ restSeconds: z.number().int().min(10).max(900).nullable().optional(), note: z.string().max(500).nullable().optional(), linkNext: z.boolean().optional(), perSide: z.boolean().optional() }).safeParse(data);
  if (!p.success) return { ok: false, error: "That did not look right." };
  if (p.data.linkNext) {
    // the last exercise has nothing after it to pair with
    const rows = await db.select({ id: workoutExercise.id }).from(workoutExercise).where(and(eq(workoutExercise.workoutId, wid), isNull(workoutExercise.versionOf))).orderBy(asc(workoutExercise.position));
    if (rows[rows.length - 1]?.id === weId) return { ok: false, error: "The last exercise has nothing after it to pair with." };
  }
  if (p.data.perSide !== undefined) {
    const sets = await db.select().from(workoutSet).where(eq(workoutSet.workoutExerciseId, weId));
    if (p.data.perSide) {
      for (const s of sets) if (!isSided(s)) await db.update(workoutSet).set({ weightKgR: s.weightKg, repsR: s.reps }).where(eq(workoutSet.id, s.id));
    } else {
      if (sets.some((s) => s.done && sidesDiffer(s))) return { ok: false, error: "Finished sets have different left and right numbers, so this stays on." };
      await db.update(workoutSet).set({ weightKgR: null, repsR: null }).where(eq(workoutSet.workoutExerciseId, weId));
    }
  }
  if (Object.keys(p.data).length) await db.update(workoutExercise).set(p.data).where(eq(workoutExercise.id, weId));
  return { ok: true };
}

export async function addWorkoutSet(weId: string) {
  const user = await requireUser();
  if (!(await workoutIdOfExercise(user.id, weId))) return null;
  const sets = await db.select().from(workoutSet).where(eq(workoutSet.workoutExerciseId, weId)).orderBy(asc(workoutSet.position));
  const last = sets[sets.length - 1];
  const row = { id: uid(), workoutExerciseId: weId, position: sets.length, kind: "normal", weightKg: last?.weightKg ?? null, reps: last?.reps ?? null, weightKgR: last?.weightKgR ?? null, repsR: last?.repsR ?? null, done: false, completedAt: null as Date | null };
  await db.insert(workoutSet).values(row);
  return row;
}

/**
 * Put warm-up sets at the front of an exercise (the warm-up helper). Warm-up sets that were added before and not done yet are replaced, ones already done stay.
 * The new sets go after any warm-up sets that are already at the front. Returns the ids that went and the rows that came (not done yet).
 */
export async function setWarmupSets(weId: string, sets: { weightKg: number | null; reps: number }[]) {
  const user = await requireUser();
  if (!(await workoutIdOfExercise(user.id, weId))) return null;
  const p = z.array(z.object({ weightKg: z.number().min(0).max(2000).nullable(), reps: z.number().int().min(1).max(50) })).max(6).safeParse(sets);
  if (!p.success) return null;
  const all = await db.select().from(workoutSet).where(eq(workoutSet.workoutExerciseId, weId)).orderBy(asc(workoutSet.position));
  const removed = all.filter((s) => s.kind === "warmup" && !s.done);
  const kept = all.filter((s) => !(s.kind === "warmup" && !s.done));
  let at = 0; while (at < kept.length && kept[at].kind === "warmup") at++;
  const added = p.data.map((x) => ({ id: uid(), workoutExerciseId: weId, position: 0, kind: "warmup", weightKg: x.weightKg, reps: x.reps, weightKgR: null as number | null, repsR: null as number | null, done: false, completedAt: null as Date | null }));
  const order = [...kept.slice(0, at), ...added, ...kept.slice(at)];
  if (removed.length) await db.delete(workoutSet).where(inArray(workoutSet.id, removed.map((r) => r.id)));
  if (added.length) await db.insert(workoutSet).values(added.map((a, i) => ({ ...a, position: 100000 + i })));
  for (let i = 0; i < order.length; i++) await db.update(workoutSet).set({ position: i }).where(eq(workoutSet.id, order[i].id));
  return { removed: removed.map((r) => r.id), added: added.map((a) => ({ id: a.id, kind: a.kind, weightKg: a.weightKg, reps: a.reps, weightKgR: null, repsR: null })) };
}

export async function removeWorkoutSet(setId: string) {
  const user = await requireUser();
  if (!(await workoutIdOfSet(user.id, setId))) return;
  await db.delete(workoutSet).where(eq(workoutSet.id, setId));
}

/** `weightKgR` and `repsR` are the right side of an exercise logged per side (weightKg and reps are then the left side). */
export async function updateWorkoutSet(setId: string, data: { weightKg?: number | null; reps?: number | null; weightKgR?: number | null; repsR?: number | null; kind?: string; done?: boolean }) {
  const user = await requireUser();
  if (!(await workoutIdOfSet(user.id, setId))) return;
  const p = z.object({ weightKg: z.number().min(-500).max(2000).nullable().optional(), reps: z.number().int().min(0).max(1000).nullable().optional(), weightKgR: z.number().min(-500).max(2000).nullable().optional(), repsR: z.number().int().min(0).max(1000).nullable().optional(), kind: z.enum(["normal", "warmup", "drop", "restpause", "failure", "skipped"]).optional(), done: z.boolean().optional() }).safeParse(data);
  if (!p.success) return;
  // a skipped set was not done, whatever else was sent with it
  const skipped = p.data.kind === "skipped";
  const patch = skipped ? { ...p.data, done: false } : p.data;
  await db.update(workoutSet).set({ ...patch, ...(patch.done !== undefined ? { completedAt: patch.done ? new Date() : null } : {}) }).where(eq(workoutSet.id, setId));
}

/** "Skip the rest": every set of this exercise that is not done becomes skipped (skip = true), or every skipped set comes back (skip = false). */
export async function skipWorkoutSets(weId: string, skip: boolean) {
  const user = await requireUser();
  if (!(await workoutIdOfExercise(user.id, weId))) return;
  if (skip) await db.update(workoutSet).set({ kind: "skipped", completedAt: null }).where(and(eq(workoutSet.workoutExerciseId, weId), eq(workoutSet.done, false)));
  else await db.update(workoutSet).set({ kind: "normal" }).where(and(eq(workoutSet.workoutExerciseId, weId), eq(workoutSet.kind, "skipped")));
}

/**
 * Finish a workout. Safe to send twice (the phone may repeat it after a bad connection): a workout that is already finished
 * is left alone, so the rotation does not move on a second time. `finishedAtMs` is the moment the person really finished
 * (an offline finish is sent later); it is kept between the start and now.
 */
export async function finishWorkout(id: string, finishedAtMs?: number) {
  const user = await requireUser();
  if (!(await ownsWorkout(user.id, id))) return { ok: false as const, error: "Workout not found." };
  const [already] = await db.select().from(workout).where(eq(workout.id, id));
  if (already?.status === "finished") return { ok: true as const };
  const exs = await db.select().from(workoutExercise).where(eq(workoutExercise.workoutId, id));
  let done = 0;
  for (const e of exs) {
    const sets = await db.select().from(workoutSet).where(eq(workoutSet.workoutExerciseId, e.id));
    const keep = sets.filter((s) => s.done);
    done += keep.length;
  }
  if (!done) return { ok: false as const, error: "Tick at least one set as done before finishing." };
  for (const e of exs) {
    // sets that were never ticked go; sets you skipped stay (as skipped, with no numbers) so history can show them
    await db.delete(workoutSet).where(and(eq(workoutSet.workoutExerciseId, e.id), eq(workoutSet.done, false), ne(workoutSet.kind, "skipped")));
    await db.update(workoutSet).set({ weightKg: null, reps: null, weightKgR: null, repsR: null }).where(and(eq(workoutSet.workoutExerciseId, e.id), eq(workoutSet.kind, "skipped")));
    const left = await db.select().from(workoutSet).where(eq(workoutSet.workoutExerciseId, e.id));
    if (!left.length) await db.delete(workoutExercise).where(eq(workoutExercise.id, e.id));
  }
  // in the history every version is an exercise of its own, next to the others it was done with
  await db.update(workoutExercise).set({ versionOf: null }).where(eq(workoutExercise.workoutId, id));
  const [w] = await db.select().from(workout).where(eq(workout.id, id));
  const nowMs = Date.now();
  const endMs = Number.isFinite(finishedAtMs) ? Math.min(nowMs, Math.max(w?.startedAt?.getTime() ?? 0, finishedAtMs as number)) : nowMs;
  await db.update(workout).set({ status: "finished", finishedAt: new Date(endMs) }).where(eq(workout.id, id));
  // Move the rolling rotation forward: the next workout is whatever follows the one just finished.
  const [p] = await db.select().from(profile).where(eq(profile.userId, user.id));
  const rot = p?.rotation ?? [];
  if (w?.routineId && rot.length) {
    const at = rot.indexOf(w.routineId);
    if (at >= 0) await db.update(profile).set({ rotationPos: (at + 1) % rot.length }).where(eq(profile.userId, user.id));
  }
  revalidatePath("/dashboard"); revalidatePath("/history");
  return { ok: true as const };
}

export async function discardWorkout(id: string) {
  const user = await requireUser();
  if (!(await ownsWorkout(user.id, id))) return;
  await db.delete(workout).where(eq(workout.id, id));
  revalidatePath("/dashboard");
}

export async function deleteWorkoutHistory(id: string) {
  const user = await requireUser();
  if (!(await ownsWorkout(user.id, id))) return;
  await db.delete(workout).where(eq(workout.id, id));
  revalidatePath("/history"); revalidatePath("/dashboard");
}

export async function setRestDefault(seconds: number) {
  const user = await requireUser();
  const s = z.number().int().min(10).max(900).safeParse(seconds);
  if (!s.success) return;
  await db.update(profile).set({ restSeconds: s.data }).where(eq(profile.userId, user.id));
}
