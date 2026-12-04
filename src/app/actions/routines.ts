"use server";

import { db } from "@/db";
import { profile, routine, routineExercise } from "@/db/schema";
import { EXERCISE_BY_ID, isTimed, toLite } from "@/lib/exercises";
import { ownsRoutine, routineIdOfExercise } from "@/lib/ownership";
import { looksOneSided } from "@/lib/sides";
import { PLATE_COUNT, freeColor, plateColors } from "@/lib/plates";
import { linksToClearAfterMove, linksToClearAfterRemove } from "@/lib/superset";
import { restAfterReplace, restFor } from "@/lib/rest";
import { getProfile, requireUser } from "@/lib/session";
import { and, asc, eq, gte, inArray, max, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const uid = () => crypto.randomUUID();

export async function createRoutine(name: string) {
  const user = await requireUser();
  const n = z.string().trim().min(1).max(80).safeParse(name);
  if (!n.success) return { ok: false as const, error: "Give your workout a name." };
  const [m] = await db.select({ v: max(routine.position) }).from(routine).where(eq(routine.userId, user.id));
  const id = uid();
  await db.insert(routine).values({ id, userId: user.id, name: n.data, position: (m?.v ?? -1) + 1, plateColor: await nextPlateColor(user.id) });
  revalidatePath("/workouts");
  return { ok: true as const, id };
}

/** A new workout gets the first plate colour that none of your other workouts use. */
async function nextPlateColor(userId: string) {
  const mine = await db.select().from(routine).where(eq(routine.userId, userId));
  return freeColor([...plateColors(mine).values()]);
}

export async function setRoutineColor(id: string, color: number) {
  const user = await requireUser();
  if (!Number.isInteger(color) || color < 0 || color >= PLATE_COUNT || !(await ownsRoutine(user.id, id))) return;
  await db.update(routine).set({ plateColor: color }).where(eq(routine.id, id));
  revalidatePath("/workouts"); revalidatePath("/dashboard");
}

export async function renameRoutine(id: string, name: string) {
  const user = await requireUser();
  const n = z.string().trim().min(1).max(80).safeParse(name);
  if (!n.success || !(await ownsRoutine(user.id, id))) return;
  await db.update(routine).set({ name: n.data }).where(eq(routine.id, id));
  revalidatePath("/workouts");
}

export async function deleteRoutine(id: string) {
  const user = await requireUser();
  if (!(await ownsRoutine(user.id, id))) return;
  await db.delete(routine).where(eq(routine.id, id));
  revalidatePath("/workouts");
}

const Rx = z.object({ sets: z.number().int().min(1).max(15), repsMin: z.number().int().min(1).max(200), repsMax: z.number().int().min(1).max(200), restSeconds: z.number().int().min(10).max(900).nullable() });
export type Rx = z.infer<typeof Rx>;

/**
 * Add an exercise to a workout. `rx` sets its sets, reps and rest (the app's suggestions pass the numbers that fit the goal), and `at` is the place
 * in the list it should go to (the end when left out). It never lands in the middle of a superset: it goes after the whole group instead.
 */
export async function addRoutineExercise(routineId: string, exerciseId: string, rx?: Rx, at?: number) {
  const user = await requireUser();
  if (!(await ownsRoutine(user.id, routineId)) || !EXERCISE_BY_ID[exerciseId]) return null;
  const rows = await db.select({ id: routineExercise.id, linkNext: routineExercise.linkNext }).from(routineExercise).where(eq(routineExercise.routineId, routineId)).orderBy(asc(routineExercise.position));
  let pos = Number.isInteger(at) ? Math.min(Math.max(at as number, 0), rows.length) : rows.length;
  while (pos > 0 && pos < rows.length && rows[pos - 1].linkNext) pos++;
  if (pos < rows.length) await db.update(routineExercise).set({ position: sql`${routineExercise.position} + 1` }).where(and(eq(routineExercise.routineId, routineId), gte(routineExercise.position, pos)));
  const timed = isTimed(EXERCISE_BY_ID[exerciseId]);
  const given = Rx.safeParse(rx);
  // no numbers given: the rest is the one that suits this exercise and the person's goal (the person can change it)
  const goal = (await getProfile(user.id))?.goal;
  const base = given.success ? { ...given.data, repsMax: Math.max(given.data.repsMax, given.data.repsMin) } : { sets: 3, repsMin: timed ? 30 : 8, repsMax: timed ? 60 : 12, restSeconds: restFor(EXERCISE_BY_ID[exerciseId], goal).seconds as number | null };
  const row = { id: uid(), routineId, exerciseId, position: pos, ...base, linkNext: false, perSide: false };
  await db.insert(routineExercise).values(row);
  revalidatePath(`/workouts/${routineId}`);
  return { ...row, at: pos, lite: toLite(exerciseId) };
}

export async function removeRoutineExercise(reId: string) {
  const user = await requireUser();
  const rid = await routineIdOfExercise(user.id, reId);
  if (!rid) return;
  // a superset never changes partner by surprise: if the one before it was linked to this exercise, that link goes
  const before = await db.select().from(routineExercise).where(eq(routineExercise.routineId, rid)).orderBy(asc(routineExercise.position));
  const clear = linksToClearAfterRemove(before, reId);
  if (clear.length) await db.update(routineExercise).set({ linkNext: false }).where(inArray(routineExercise.id, clear));
  await db.delete(routineExercise).where(eq(routineExercise.id, reId));
  const rest = await db.select().from(routineExercise).where(eq(routineExercise.routineId, rid)).orderBy(asc(routineExercise.position));
  for (let i = 0; i < rest.length; i++) await db.update(routineExercise).set({ position: i }).where(eq(routineExercise.id, rest[i].id));
  revalidatePath(`/workouts/${rid}`);
}

/** `perSide`: log each side of this exercise separately (one arm or one leg at a time), so a workout started from this one gives left and right their own numbers. */
export async function updateRoutineExercise(reId: string, data: { sets?: number; repsMin?: number; repsMax?: number; restSeconds?: number | null; linkNext?: boolean; perSide?: boolean }) {
  const user = await requireUser();
  const rid = await routineIdOfExercise(user.id, reId);
  if (!rid) return;
  const p = z.object({ sets: z.number().int().min(1).max(15).optional(), repsMin: z.number().int().min(1).max(200).optional(), repsMax: z.number().int().min(1).max(200).optional(), restSeconds: z.number().int().min(10).max(900).nullable().optional(), linkNext: z.boolean().optional(), perSide: z.boolean().optional() }).safeParse(data);
  if (!p.success) return;
  if (p.data.linkNext) {
    // the last exercise has nothing after it to pair with
    const rows = await db.select({ id: routineExercise.id }).from(routineExercise).where(eq(routineExercise.routineId, rid)).orderBy(asc(routineExercise.position));
    if (rows[rows.length - 1]?.id === reId) return;
  }
  await db.update(routineExercise).set(p.data).where(eq(routineExercise.id, reId));
}

export async function moveRoutineExercise(reId: string, dir: -1 | 1) {
  const user = await requireUser();
  const rid = await routineIdOfExercise(user.id, reId);
  if (!rid) return;
  const rows = await db.select().from(routineExercise).where(eq(routineExercise.routineId, rid)).orderBy(asc(routineExercise.position));
  const i = rows.findIndex((r) => r.id === reId), j = i + dir;
  if (i < 0 || j < 0 || j >= rows.length) return;
  // moving an exercise unlinks it (and its neighbours) so no superset changes partner by surprise
  const clear = linksToClearAfterMove(rows, i, j);
  await db.update(routineExercise).set({ position: j }).where(eq(routineExercise.id, rows[i].id));
  await db.update(routineExercise).set({ position: i }).where(eq(routineExercise.id, rows[j].id));
  if (clear.length) await db.update(routineExercise).set({ linkNext: false }).where(inArray(routineExercise.id, clear));
  revalidatePath(`/workouts/${rid}`);
}

/** Put another exercise in a row's place. `rx` changes the sets, reps and rest as well (used when one exercise counts seconds and the other reps). */
export async function replaceRoutineExercise(reId: string, exerciseId: string, rx?: Rx) {
  const user = await requireUser();
  const rid = await routineIdOfExercise(user.id, reId);
  if (!rid || !EXERCISE_BY_ID[exerciseId]) return null;
  const [cur] = await db.select().from(routineExercise).where(eq(routineExercise.id, reId));
  const given = Rx.safeParse(rx);
  let extra: Partial<Rx> = {};
  if (given.success) extra = { ...given.data, repsMax: Math.max(given.data.repsMax, given.data.repsMin) };
  else if (cur && !cur.linkNext) {
    // the rest follows the exercise: an automatic rest becomes the new exercise's automatic rest, a rest the person chose stays (and so does a superset's)
    extra = { restSeconds: restAfterReplace(EXERCISE_BY_ID[cur.exerciseId], EXERCISE_BY_ID[exerciseId], cur.restSeconds, (await getProfile(user.id))?.goal) };
  }
  // "each side separately" stays only when the new exercise is one arm or one leg at a time too
  const perSide = !!cur?.perSide && looksOneSided(EXERCISE_BY_ID[exerciseId].name);
  await db.update(routineExercise).set({ exerciseId, ...extra, perSide, altIds: null }).where(eq(routineExercise.id, reId));
  const [row] = await db.select().from(routineExercise).where(eq(routineExercise.id, reId));
  revalidatePath(`/workouts/${rid}`);
  return row ? { id: row.id, exerciseId, sets: row.sets, repsMin: row.repsMin, repsMax: row.repsMax, restSeconds: row.restSeconds, perSide: row.perSide, lite: toLite(exerciseId) } : null;
}

/** restSeconds null = "your usual rest" (worked out from your goal when you train); perSide only counts for exercises done one arm or one leg at a time. */
export type SavedProposal = { name: string; exercises: { exerciseId: string; sets: number; repsMin: number; repsMax: number; restSeconds: number | null; linkNext?: boolean; perSide?: boolean }[] };
export async function saveProposal(workouts: SavedProposal[], asRotation = true, source: "assistant" | "program" | "shared" = "assistant") {
  const user = await requireUser();
  const parsed = z.array(z.object({ name: z.string().trim().min(1).max(80), exercises: z.array(z.object({ exerciseId: z.string(), sets: z.number().int().min(1).max(15), repsMin: z.number().int().min(1).max(200), repsMax: z.number().int().min(1).max(200), restSeconds: z.number().int().min(10).max(900).nullable(), linkNext: z.boolean().optional(), perSide: z.boolean().optional() })).min(1).max(20) })).min(1).max(8).safeParse(workouts);
  if (!parsed.success) return { ok: false as const, error: "Nothing to save." };
  const [m] = await db.select({ v: max(routine.position) }).from(routine).where(eq(routine.userId, user.id));
  let pos = (m?.v ?? -1) + 1;
  const ids: string[] = [];
  const taken = [...plateColors(await db.select().from(routine).where(eq(routine.userId, user.id))).values()];
  for (const w of parsed.data) {
    const id = uid(); ids.push(id);
    const color = freeColor(taken); taken.push(color);
    await db.insert(routine).values({ id, userId: user.id, name: w.name, source, position: pos++, plateColor: color });
    const kept = w.exercises.filter((e) => EXERCISE_BY_ID[e.exerciseId]);
    const rows = kept.map((e, i) => ({ id: uid(), routineId: id, exerciseId: e.exerciseId, position: i, sets: e.sets, repsMin: e.repsMin, repsMax: Math.max(e.repsMax, e.repsMin), restSeconds: e.restSeconds, linkNext: !!e.linkNext && i < kept.length - 1, perSide: !!e.perSide && looksOneSided(EXERCISE_BY_ID[e.exerciseId].name) }));
    if (rows.length) await db.insert(routineExercise).values(rows);
  }
  if (asRotation) await db.update(profile).set({ rotation: ids, rotationPos: 0, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/workouts"); revalidatePath("/dashboard");
  return { ok: true as const, ids };
}

export async function searchForPicker(q: string, muscle: string, equipment: string, offset: number) {
  await requireUser();
  const { searchExercises } = await import("@/lib/exercises");
  // the lifts a workout is built from: strength and powerlifting (hip thrust, sumo deadlift, good morning...). Stretches, cardio and jumps are not.
  const r = searchExercises({ q, muscle: muscle || undefined, equipment: equipment || undefined, categories: ["strength", "powerlifting"] }, 30, offset);
  return { total: r.total, exact: r.exact, items: r.items.map((e) => toLite(e.id)) };
}
