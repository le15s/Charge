"use server";

import { db } from "@/db";
import { planItem, profile, routine } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { addDaysStr, fillPlan, isDay, MAX_FUTURE_ITEMS, MAX_PER_DAY, repeatDays, type PlanItem } from "@/lib/plan";
import { and, asc, eq, gte, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const dayZ = z.string().refine(isDay, "date");
/** The server may be in another time zone than the person, so "not in the past" allows one day of slack. */
const notPast = (d: string) => d >= addDaysStr(new Date().toISOString().slice(0, 10), -1);
const done = () => { revalidatePath("/plan"); revalidatePath("/dashboard"); };

export type PlanData = { items: PlanItem[]; routines: { id: string; name: string }[]; perWeek: number | null; rotation: string[]; rotationPos: number };

/** Plan items from 3 months back to 9 months ahead, the routines to choose from, and what is needed to fill a plan from the rotation. */
export async function getPlan(): Promise<PlanData> {
  const user = await requireUser();
  const from = addDaysStr(new Date().toISOString().slice(0, 10), -92);
  const [items, routines, [p]] = await Promise.all([
    db.select().from(planItem).where(and(eq(planItem.userId, user.id), gte(planItem.day, from))).orderBy(asc(planItem.day), asc(planItem.createdAt)),
    db.select({ id: routine.id, name: routine.name }).from(routine).where(eq(routine.userId, user.id)).orderBy(asc(routine.position), asc(routine.createdAt)),
    db.select().from(profile).where(eq(profile.userId, user.id)),
  ]);
  return {
    items: items.map((i) => ({ id: i.id, day: i.day, kind: i.kind === "rest" ? "rest" : "workout", routineId: i.routineId, label: i.label, seriesId: i.seriesId })),
    routines, perWeek: p?.daysPerWeek ?? null, rotation: p?.rotation ?? [], rotationPos: p?.rotationPos ?? 0,
  };
}

const addZ = z.object({ day: dayZ, kind: z.enum(["workout", "rest"]), routineId: z.string().max(64).nullable().optional(), repeatWeeks: z.number().int().min(0).max(12).default(0) });
/** Plan a workout or a rest day for a day, optionally repeated on the same weekday for up to 12 more weeks. */
export async function addPlan(raw: unknown) {
  const user = await requireUser();
  const p = addZ.safeParse(raw);
  if (!p.success) return { ok: false as const, error: "Pick a day and what to plan." };
  if (!notPast(p.data.day)) return { ok: false as const, error: "Plan today or a day ahead." };
  let label = "Rest day", routineId: string | null = null;
  if (p.data.kind === "workout") {
    if (!p.data.routineId) return { ok: false as const, error: "Pick one of your workouts." };
    const [r] = await db.select({ id: routine.id, name: routine.name }).from(routine).where(and(eq(routine.id, p.data.routineId), eq(routine.userId, user.id)));
    if (!r) return { ok: false as const, error: "That workout was not found." };
    label = r.name; routineId = r.id;
  }
  const days = repeatDays(p.data.day, p.data.repeatWeeks);
  const existing = await db.select({ day: planItem.day }).from(planItem).where(and(eq(planItem.userId, user.id), gte(planItem.day, addDaysStr(p.data.day, -1))));
  if (existing.length + days.length > MAX_FUTURE_ITEMS) return { ok: false as const, error: "That is a lot of plans already. Remove some first." };
  const per = new Map<string, number>(); existing.forEach((e) => per.set(e.day, (per.get(e.day) ?? 0) + 1));
  const free = days.filter((d) => (per.get(d) ?? 0) < MAX_PER_DAY);
  if (!free.length) return { ok: false as const, error: `A day can hold ${MAX_PER_DAY} plans.` };
  const seriesId = free.length > 1 ? crypto.randomUUID() : null;
  await db.insert(planItem).values(free.map((d) => ({ id: crypto.randomUUID(), userId: user.id, day: d, kind: p.data.kind, routineId, label, seriesId })));
  done();
  return { ok: true as const, added: free.length, skipped: days.length - free.length };
}

/** Move one plan item to another day (today or later). */
export async function movePlan(id: string, newDay: string) {
  const user = await requireUser();
  const d = dayZ.safeParse(newDay);
  if (!d.success || !notPast(d.data)) return { ok: false as const, error: "Pick today or a day ahead." };
  const same = await db.select({ id: planItem.id }).from(planItem).where(and(eq(planItem.userId, user.id), eq(planItem.day, d.data)));
  if (same.length >= MAX_PER_DAY) return { ok: false as const, error: `A day can hold ${MAX_PER_DAY} plans.` };
  await db.update(planItem).set({ day: d.data }).where(and(eq(planItem.id, id), eq(planItem.userId, user.id)));
  done();
  return { ok: true as const };
}

/** Remove one item, or this one and every later item of the same weekly repeat. */
export async function removePlan(id: string, scope: "one" | "later" = "one") {
  const user = await requireUser();
  const [row] = await db.select().from(planItem).where(and(eq(planItem.id, id), eq(planItem.userId, user.id)));
  if (!row) return { ok: true as const, removed: 0 };
  if (scope === "later" && row.seriesId) {
    const later = await db.select({ id: planItem.id }).from(planItem).where(and(eq(planItem.userId, user.id), eq(planItem.seriesId, row.seriesId), gte(planItem.day, row.day)));
    await db.delete(planItem).where(and(eq(planItem.userId, user.id), inArray(planItem.id, later.map((l) => l.id))));
    done(); return { ok: true as const, removed: later.length };
  }
  await db.delete(planItem).where(and(eq(planItem.id, id), eq(planItem.userId, user.id)));
  done();
  return { ok: true as const, removed: 1 };
}

const fillZ = z.object({ startDay: dayZ, weeks: z.number().int().min(1).max(8) });
/** Fill the next weeks from the rotation: the person's training weekdays, each getting the next workout of the rotation. */
export async function fillFromRotation(raw: unknown) {
  const user = await requireUser();
  const p = fillZ.safeParse(raw);
  if (!p.success || !notPast(p.data.startDay)) return { ok: false as const, error: "Pick a start day from today on." };
  const plan = await getPlan();
  const byId = new Map(plan.routines.map((r) => [r.id, r]));
  const rotation = plan.rotation.map((id) => byId.get(id)).filter((r): r is { id: string; name: string } => !!r);
  const list = rotation.length ? rotation : plan.routines;
  if (!list.length) return { ok: false as const, error: "Create a workout first, then plan it here." };
  const last = addDaysStr(p.data.startDay, p.data.weeks * 7 - 1);
  const busy = new Set(plan.items.filter((i) => i.day >= p.data.startDay && i.day <= last).map((i) => i.day));
  const rows = fillPlan({ startDay: p.data.startDay, weeks: p.data.weeks, perWeek: plan.perWeek, rotation: list, startPos: rotation.length ? Math.min(plan.rotationPos, rotation.length - 1) : 0, busy });
  if (!rows.length) return { ok: false as const, error: "Those days are already planned." };
  if (plan.items.length + rows.length > MAX_FUTURE_ITEMS) return { ok: false as const, error: "That is a lot of plans already. Remove some first." };
  await db.insert(planItem).values(rows.map((r) => ({ id: crypto.randomUUID(), userId: user.id, day: r.day, kind: "workout", routineId: r.routineId, label: r.label, seriesId: null })));
  done();
  return { ok: true as const, added: rows.length };
}
