"use server";

import { db } from "@/db";
import { bodyMeasure, bodyWeight, profile, progressPhoto } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { fromDisplay } from "@/lib/units";
import { weighInProblem, weightProblem } from "@/lib/profile-rules";
import { and, asc, count, desc, eq, gte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { MEASURES, type MeasureKey } from "@/lib/body";
import { calcTargets } from "@/lib/nutrition";
import { calorieAdvice, weightTrend } from "@/lib/weight-trend";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !isNaN(Date.parse(d)) && Date.parse(d) <= Date.now() + 36 * 3600 * 1000, "date");
const unitsOf = (u: string | null) => (u === "lb" ? "lb" : "kg") as "kg" | "lb";
/** Lengths follow the weight unit: kg users see cm, lb users see inches. Stored as cm. */
const toCm = (v: number, u: "kg" | "lb") => Math.round((u === "lb" ? v * 2.54 : v) * 10) / 10;

export async function getBodyData() {
  const user = await requireUser();
  const [p] = await db.select().from(profile).where(eq(profile.userId, user.id));
  const [weights, measures, photos] = await Promise.all([
    db.select().from(bodyWeight).where(eq(bodyWeight.userId, user.id)).orderBy(asc(bodyWeight.day)),
    db.select().from(bodyMeasure).where(eq(bodyMeasure.userId, user.id)).orderBy(asc(bodyMeasure.day)),
    db.select({ id: progressPhoto.id, day: progressPhoto.day, pose: progressPhoto.pose, note: progressPhoto.note }).from(progressPhoto).where(eq(progressPhoto.userId, user.id)).orderBy(desc(progressPhoto.day), desc(progressPhoto.createdAt)),
  ]);
  return {
    units: unitsOf(p?.units ?? null), goalKg: p?.goalWeightKg ?? null, weights: weights.map((w) => ({ id: w.id, day: w.day, kg: w.weightKg, morning: w.morning !== false })), measures, photos,
    /** what the weight trend needs from the profile and the food targets (see lib/weight-trend.ts) */
    link: p ? linkOf(p) : null,
  };
}
/** The food target for a profile, including any calorie change the person accepted. Null when height or weight is missing. */
function targetsOf(p: typeof profile.$inferSelect) {
  if (!p.weightKg || !p.heightCm) return null;
  const age = p.birthYear ? new Date().getFullYear() - p.birthYear : 30;
  return calcTargets({ weightKg: p.weightKg, heightCm: p.heightCm, age, gender: p.gender ?? "male", activity: p.activity ?? 1.375, goal: p.goal ?? "maintain", adjust: p.calorieAdjust ?? 0 });
}
/** The linkage link for a profile row (shared by the Body and Food pages). */
function linkOf(p: typeof profile.$inferSelect) {
  const t = targetsOf(p);
  return { goal: p.goal ?? "maintain", experience: p.experience ?? null, gender: p.gender ?? null, kcal: t?.kcal ?? null, adjust: p.calorieAdjust ?? 0, adjustDay: p.calorieAdjustDay ?? null, weightKg: p.weightKg ?? null, bmi: bmiOf(p) };
}
/** Weigh-ins of the last 60 days and the profile numbers the weight trend card needs (for the Food page). */
export async function getWeightLink() {
  const user = await requireUser();
  const [p] = await db.select().from(profile).where(eq(profile.userId, user.id));
  const since = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
  const rows = await db.select().from(bodyWeight).where(and(eq(bodyWeight.userId, user.id), gte(bodyWeight.day, since))).orderBy(asc(bodyWeight.day));
  return { units: unitsOf(p?.units ?? null), link: p ? linkOf(p) : null, weights: rows.map((w) => ({ day: w.day, kg: w.weightKg, morning: w.morning !== false })) };
}
const bmiOf = (p: typeof profile.$inferSelect) => (p.weightKg && p.heightCm ? Math.round((p.weightKg / (p.heightCm / 100) ** 2) * 10) / 10 : null);
export type BodyData = Awaited<ReturnType<typeof getBodyData>>;

export async function saveWeight(dayStr: string, display: number, units: "kg" | "lb", morning = true) {
  const user = await requireUser();
  const d = day.safeParse(dayStr); const w = z.number().finite().safeParse(display);
  if (!d.success) return { ok: false as const, error: "Pick a valid date." };
  if (!w.success) return { ok: false as const, error: "Enter your weight as a number." };
  const u = units === "lb" ? "lb" : "kg";
  const kg = fromDisplay(w.data, u)!;
  const [pr] = await db.select().from(profile).where(eq(profile.userId, user.id));
  const others = (await db.select().from(bodyWeight).where(eq(bodyWeight.userId, user.id))).filter((r) => r.day !== d.data);
  // the closest other weigh-in in time is what this one is compared with
  const near = others.sort((a, b) => Math.abs(Date.parse(a.day) - Date.parse(d.data)) - Math.abs(Date.parse(b.day) - Date.parse(d.data)))[0];
  const bad = weightProblem(kg, pr?.heightCm, u) || weighInProblem(kg, near ? { kg: near.weightKg, day: near.day } : null, d.data, u);
  if (bad) return { ok: false as const, error: bad };
  const rows = await db.select().from(bodyWeight).where(and(eq(bodyWeight.userId, user.id), eq(bodyWeight.day, d.data)));
  if (rows.length) await db.update(bodyWeight).set({ weightKg: kg, morning }).where(eq(bodyWeight.id, rows[0].id));
  else await db.insert(bodyWeight).values({ id: crypto.randomUUID(), userId: user.id, day: d.data, weightKg: kg, morning });
  // keep the profile's current weight in step with the newest entry
  const [latest] = await db.select().from(bodyWeight).where(eq(bodyWeight.userId, user.id)).orderBy(desc(bodyWeight.day)).limit(1);
  if (latest) await db.update(profile).set({ weightKg: latest.weightKg, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/body"); revalidatePath("/dashboard"); revalidatePath("/", "layout");
  return { ok: true as const };
}

export async function deleteWeight(id: string) {
  const user = await requireUser();
  await db.delete(bodyWeight).where(and(eq(bodyWeight.id, id), eq(bodyWeight.userId, user.id)));
  revalidatePath("/body");
  return { ok: true as const };
}

export async function saveMeasures(dayStr: string, values: Partial<Record<MeasureKey, number | null>>, units: "kg" | "lb") {
  const user = await requireUser();
  const d = day.safeParse(dayStr);
  if (!d.success) return { ok: false as const, error: "Pick a valid date." };
  const row: Partial<Record<MeasureKey, number | null>> = {};
  for (const k of MEASURES) {
    const v = values[k];
    if (v == null) { row[k] = null; continue; }
    if (!Number.isFinite(v) || v <= 0) return { ok: false as const, error: "Measurements must be positive numbers." };
    if (k === "bodyFat") { if (v > 70) return { ok: false as const, error: "Body fat looks too high." }; row[k] = Math.round(v * 10) / 10; }
    else { const cm = toCm(v, units); if (cm < 5 || cm > 250) return { ok: false as const, error: `Check the ${k} number.` }; row[k] = cm; }
  }
  if (MEASURES.every((k) => row[k] == null)) return { ok: false as const, error: "Fill in at least one measurement." };
  const rows = await db.select().from(bodyMeasure).where(and(eq(bodyMeasure.userId, user.id), eq(bodyMeasure.day, d.data)));
  if (rows.length) await db.update(bodyMeasure).set(row).where(eq(bodyMeasure.id, rows[0].id));
  else await db.insert(bodyMeasure).values({ id: crypto.randomUUID(), userId: user.id, day: d.data, ...row });
  revalidatePath("/body");
  return { ok: true as const };
}

export async function deleteMeasures(id: string) {
  const user = await requireUser();
  await db.delete(bodyMeasure).where(and(eq(bodyMeasure.id, id), eq(bodyMeasure.userId, user.id)));
  revalidatePath("/body");
  return { ok: true as const };
}

const jpeg = (max: number) => z.string().startsWith("data:image/jpeg;base64,").max(max);
const photoSchema = z.object({ day, pose: z.enum(["front", "side", "back", "other"]), note: z.string().trim().max(120).optional(), thumb: jpeg(120_000), full: jpeg(900_000) });
export async function addPhoto(raw: unknown) {
  const user = await requireUser();
  const p = photoSchema.safeParse(raw);
  if (!p.success) return { ok: false as const, error: "That photo couldn't be saved. Try a smaller one." };
  // photos are large: a cap per person keeps the database from being filled by one account
  const [{ n }] = await db.select({ n: count() }).from(progressPhoto).where(eq(progressPhoto.userId, user.id));
  if (n >= 150) return { ok: false as const, error: "That's a lot of photos (150). Delete a few old ones first." };
  const id = crypto.randomUUID();
  await db.insert(progressPhoto).values({ id, userId: user.id, day: p.data.day, pose: p.data.pose, note: p.data.note || null, thumb: p.data.thumb, full: p.data.full });
  revalidatePath("/body");
  return { ok: true as const, id };
}

export async function deletePhoto(id: string) {
  const user = await requireUser();
  await db.delete(progressPhoto).where(and(eq(progressPhoto.id, id), eq(progressPhoto.userId, user.id)));
  revalidatePath("/body");
  return { ok: true as const };
}

/**
 * The person accepts the calorie change the weight trend suggests. The change is worked out again here from what is saved, never taken from the page,
 * so a stale or edited page cannot set a number. `today` is the person's own date (the server may be in another time zone).
 */
export async function applyCalorieAdvice(todayStr: string) {
  const user = await requireUser();
  const d = day.safeParse(todayStr);
  if (!d.success) return { ok: false as const, error: "Pick a valid date." };
  const [p] = await db.select().from(profile).where(eq(profile.userId, user.id));
  const t = p && targetsOf(p);
  if (!p || !t || !p.weightKg) return { ok: false as const, error: "Add your height and weight in Settings first." };
  const rows = await db.select().from(bodyWeight).where(eq(bodyWeight.userId, user.id)).orderBy(asc(bodyWeight.day));
  const tr = weightTrend(rows.map((w) => ({ day: w.day, kg: w.weightKg, morning: w.morning })), { goal: p.goal, experience: p.experience, today: d.data, since: p.calorieAdjustDay });
  const a = calorieAdvice(tr, { currentKcal: t.kcal, weightKg: p.weightKg, gender: p.gender, goal: p.goal, bmi: bmiOf(p) });
  if (!a) return { ok: false as const, error: "Nothing needs changing right now." };
  const total = Math.max(-600, Math.min(600, (p.calorieAdjust ?? 0) + a.deltaKcal));
  await db.update(profile).set({ calorieAdjust: total, calorieAdjustDay: d.data, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/body"); revalidatePath("/food"); revalidatePath("/dashboard");
  return { ok: true as const, kcal: calcTargets({ weightKg: p.weightKg, heightCm: p.heightCm!, age: p.birthYear ? new Date().getFullYear() - p.birthYear : 30, gender: p.gender ?? "male", activity: p.activity ?? 1.375, goal: p.goal ?? "maintain", adjust: total }).kcal };
}

/** Go back to the calorie target the goal gives on its own. */
export async function resetCalorieAdvice() {
  const user = await requireUser();
  await db.update(profile).set({ calorieAdjust: 0, calorieAdjustDay: null, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/body"); revalidatePath("/food");
  return { ok: true as const };
}
