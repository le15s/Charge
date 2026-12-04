// Server side. Gathers what the review needs (see review.ts, which does the sums in the browser so days follow the person's own time zone).
import { db } from "@/db";
import { bodyMeasure, bodyWeight, foodLog, planItem, profile, sleepLog, workout } from "@/db/schema";
import { and, asc, eq, gte } from "drizzle-orm";
import { EXERCISE_BY_ID } from "./exercises";
import { PROFILES, goalOf } from "./goals";
import { calcTargets } from "./nutrition";
import { setRows } from "./progress-db";
import { analyse } from "./records";
import { trainedGroups } from "./recovery";
import type { Measure, RSet, RecordLite } from "./review";
import type { DoneWorkout, PlanItem } from "./plan";
import type { WeighIn } from "./weight-trend";

const DAY = 86_400_000;
const dayStr = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export type ReviewData = {
  sets: RSet[]; groupsOf: Record<string, string[]>; names: Record<string, string>;
  weights: WeighIn[]; food: { day: string; kcal: number; protein: number }[]; sleep: { day: string; hours: number }[]; measures: Measure[];
  plan: PlanItem[]; done: (DoneWorkout & { at: number })[]; records: RecordLite[];
  goal: string | null; experience: string | null; daysPerWeek: number | null; weeklySets: [number, number];
  targets: { kcal: number; protein: number } | null; adjustDay: string | null;
};

export async function loadReview(userId: string, p: typeof profile.$inferSelect | undefined): Promise<ReviewData> {
  const now = Date.now();
  const since = dayStr(now - 65 * DAY);
  const [rows, weights, food, sleep, measures, plan, trained] = await Promise.all([
    setRows(userId),
    db.select().from(bodyWeight).where(and(eq(bodyWeight.userId, userId), gte(bodyWeight.day, dayStr(now - 62 * DAY)))).orderBy(asc(bodyWeight.day)),
    db.select({ day: foodLog.day, kcal: foodLog.kcal, protein: foodLog.protein }).from(foodLog).where(and(eq(foodLog.userId, userId), gte(foodLog.day, since))),
    db.select({ day: sleepLog.day, hours: sleepLog.hours }).from(sleepLog).where(and(eq(sleepLog.userId, userId), gte(sleepLog.day, since))),
    db.select().from(bodyMeasure).where(and(eq(bodyMeasure.userId, userId), gte(bodyMeasure.day, since))).orderBy(asc(bodyMeasure.day)),
    db.select().from(planItem).where(and(eq(planItem.userId, userId), gte(planItem.day, since))).orderBy(asc(planItem.day)),
    db.select({ at: workout.startedAt, routineId: workout.routineId, name: workout.name }).from(workout).where(and(eq(workout.userId, userId), eq(workout.status, "finished"), gte(workout.startedAt, new Date(now - 65 * DAY)))),
  ]);
  const recent = rows.filter((r) => r.at >= now - 65 * DAY && r.kind !== "warmup" && r.kind !== "skipped");
  const groupsOf: Record<string, string[]> = {}, names: Record<string, string> = {};
  for (const r of recent) {
    if (r.ex in groupsOf) continue;
    const e = EXERCISE_BY_ID[r.ex];
    groupsOf[r.ex] = e ? trainedGroups(e).direct : []; names[r.ex] = e?.name ?? r.ex;
  }
  const { events } = analyse(rows);
  for (const e of events) if (!(e.ex in names)) names[e.ex] = EXERCISE_BY_ID[e.ex]?.name ?? e.ex;
  const age = p?.birthYear ? new Date().getFullYear() - p.birthYear : 30;
  const t = p?.weightKg && p.heightCm ? calcTargets({ weightKg: p.weightKg, heightCm: p.heightCm, age, gender: p.gender ?? "male", activity: p.activity ?? 1.375, goal: p.goal ?? "maintain", adjust: p.calorieAdjust ?? 0 }) : null;
  return {
    sets: recent.map((r) => ({ at: r.at, wid: r.wid, ex: r.ex, kg: r.weightKg, reps: r.reps, kgR: r.weightKgR, repsR: r.repsR })),
    groupsOf, names,
    weights: weights.map((w) => ({ day: w.day, kg: w.weightKg, morning: w.morning !== false })),
    food, sleep,
    measures: measures.map((m) => ({ day: m.day, waist: m.waist, chest: m.chest, hips: m.hips, neck: m.neck, shoulders: m.shoulders, arm: m.arm, thigh: m.thigh, calf: m.calf })),
    plan: plan.map((i) => ({ id: i.id, day: i.day, kind: i.kind === "rest" ? "rest" : "workout", routineId: i.routineId, label: i.label, seriesId: i.seriesId })),
    done: trained.map((w) => ({ at: w.at.getTime(), day: "", routineId: w.routineId, name: w.name })),
    records: events.filter((e) => e.at >= now - 65 * DAY).map((e) => ({ ex: e.ex, kind: e.kind, value: e.value, previous: e.previous, at: e.at })),
    goal: p?.goal ?? null, experience: p?.experience ?? null, daysPerWeek: p?.daysPerWeek ?? null, weeklySets: PROFILES[goalOf(p?.goal)].weeklySets,
    targets: t ? { kcal: t.kcal, protein: t.protein } : null, adjustDay: p?.calorieAdjustDay ?? null,
  };
}
