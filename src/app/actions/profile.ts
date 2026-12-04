"use server";

import { db } from "@/db";
import { bodyWeight, profile } from "@/db/schema";
import { fromDisplay } from "@/lib/units";
import { levelFor, sinceFor, TRAINING_IDS } from "@/lib/level";
import { requireUser } from "@/lib/session";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cleanLimits } from "@/lib/limits";
import { THEME_IDS } from "@/lib/appearance";
import { usernameProblem } from "@/lib/credentials";
import { birthYearProblem, bodyProblem, weighInProblem, weightProblem } from "@/lib/profile-rules";
import { ACTIVITY } from "@/lib/onboarding";
import { EQUIPMENT_OPTIONS } from "@/lib/program";

export async function dismissTour() {
  const user = await requireUser();
  await db.update(profile).set({ tourDismissed: true }).where(eq(profile.userId, user.id));
  revalidatePath("/dashboard");
}

export async function updateSettings(data: { units?: "kg" | "lb"; heightUnit?: "cm" | "ft"; restSeconds?: number }) {
  const user = await requireUser();
  const p = z.object({ units: z.enum(["kg", "lb"]).optional(), heightUnit: z.enum(["cm", "ft"]).optional(), restSeconds: z.number().int().min(10).max(900).optional() }).safeParse(data);
  if (!p.success) return { ok: false as const };
  await db.update(profile).set({ ...p.data, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/", "layout");
  return { ok: true as const };
}

export async function updateFeedbackSettings(data: { soundEnabled?: boolean; vibrationEnabled?: boolean; soundVolume?: number; keepAwake?: boolean; weighinPrompt?: boolean }) {
  const user = await requireUser();
  const p = z.object({ soundEnabled: z.boolean().optional(), vibrationEnabled: z.boolean().optional(), soundVolume: z.number().int().min(0).max(100).optional(), keepAwake: z.boolean().optional(), weighinPrompt: z.boolean().optional() }).safeParse(data);
  if (!p.success) return { ok: false as const };
  await db.update(profile).set({ ...p.data, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/settings"); revalidatePath("/workout", "layout"); if (p.data.weighinPrompt !== undefined) revalidatePath("/", "layout");
  return { ok: true as const };
}

/** The look of the app: a theme and whether exercise photos are black and white. Saved on the account, so it follows the person to every device. */
export async function updateAppearance(data: { theme?: string; photosMono?: boolean }) {
  const user = await requireUser();
  const p = z.object({ theme: z.enum(THEME_IDS).optional(), photosMono: z.boolean().optional() }).safeParse(data);
  if (!p.success) return { ok: false as const };
  await db.update(profile).set({ ...p.data, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/", "layout");
  return { ok: true as const };
}

/** Change the username on its own (it lives with the account settings). */
export async function updateUsername(name: string) {
  const user = await requireUser();
  const n = z.string().trim().safeParse(name);
  const bad = !n.success ? "Use 3 to 20 letters, numbers, _ or ." : usernameProblem(n.data);
  if (!n.success || bad) return { ok: false as const, error: bad || "Use 3 to 20 letters, numbers, _ or ." };
  const taken = await db.select({ id: profile.userId }).from(profile).where(and(sql`lower(${profile.displayName}) = ${n.data.toLowerCase()}`, ne(profile.userId, user.id))).limit(1);
  if (taken.length) return { ok: false as const, error: "That username is taken. Try another one." };
  await db.update(profile).set({ displayName: n.data, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/", "layout");
  return { ok: true as const };
}

export async function updateProfileDetails(data: Record<string, unknown>) {
  const user = await requireUser();
  const p = z.object({
    gender: z.enum(["male", "female", "other"]),
    birthYear: z.number().int(),
    heightCm: z.number().finite(),
    goalWeightKg: z.number().finite().nullable(),
    goal: z.enum(["muscle", "lose", "recomp", "strength", "maintain", "endurance"]),
    trainingTime: z.enum(TRAINING_IDS),
    location: z.enum(["gym", "home", "both"]),
    equipment: z.array(z.enum(EQUIPMENT_OPTIONS.map((o) => o.id) as [string, ...string[]])).max(EQUIPMENT_OPTIONS.length),
    activity: z.number().refine((n) => ACTIVITY.some((a) => a.id === n)),
    diet: z.enum(["omni", "veg", "vegan"]),
    injuries: z.string().trim().max(500).nullable(),
    limits: z.record(z.string(), z.enum(["careful", "avoid"])),
  }).safeParse(data);
  if (!p.success) return { ok: false as const, error: "Please check the values (height, birth year, goal weight)." };
  const [cur] = await db.select().from(profile).where(eq(profile.userId, user.id));
  // the numbers have to fit together: height with the current weight, goal weight with the goal
  const bad = birthYearProblem(p.data.birthYear)
    || (cur?.weightKg ? bodyProblem({ heightCm: p.data.heightCm, weightKg: cur.weightKg, goalWeightKg: p.data.goalWeightKg, goal: p.data.goal, units: cur.units === "lb" ? "lb" : "kg" }) : "");
  if (bad) return { ok: false as const, error: bad };
  // same answer as before keeps the running clock; a different one starts it again
  const since = cur?.trainingTime === p.data.trainingTime && cur.trainingSince != null ? cur.trainingSince : sinceFor(p.data.trainingTime);
  await db.update(profile).set({ ...p.data, limits: cleanLimits(p.data.limits), trainingSince: since, experience: levelFor(since), equipment: p.data.location === "gym" ? [] : p.data.equipment, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/", "layout");
  return { ok: true as const };
}

/** Home shows "you levelled up" once; this clears it. */
export async function dismissLevelNotice() {
  const user = await requireUser();
  await db.update(profile).set({ levelNotice: null }).where(eq(profile.userId, user.id));
  revalidatePath("/dashboard");
}

export async function logBodyWeight(weightDisplay: number, units: "kg" | "lb") {
  const user = await requireUser();
  const w = z.number().finite().safeParse(weightDisplay);
  const u = units === "lb" ? "lb" : "kg";
  if (!w.success) return { ok: false as const, error: "Enter a valid weight." };
  const kg = fromDisplay(w.data, u)!;
  const day = new Date().toISOString().slice(0, 10);
  const [pr] = await db.select().from(profile).where(eq(profile.userId, user.id));
  const all = await db.select().from(bodyWeight).where(eq(bodyWeight.userId, user.id));
  const last = all.filter((r) => r.day !== day).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  const bad = weightProblem(kg, pr?.heightCm, u) || weighInProblem(kg, last ? { kg: last.weightKg, day: last.day } : null, day, u);
  if (bad) return { ok: false as const, error: bad };
  const rows = all.filter((r) => r.day === day);
  if (rows.length) await db.update(bodyWeight).set({ weightKg: kg }).where(eq(bodyWeight.id, rows[0].id));
  else await db.insert(bodyWeight).values({ id: crypto.randomUUID(), userId: user.id, day, weightKg: kg });
  await db.update(profile).set({ weightKg: kg, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/dashboard"); revalidatePath("/settings");
  return { ok: true as const };
}
