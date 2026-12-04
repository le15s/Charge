"use server";

import { db } from "@/db";
import { bodyWeight, profile } from "@/db/schema";
import { fromDisplay } from "@/lib/units";
import { requireUser } from "@/lib/session";
import { and, eq, ne, sql } from "drizzle-orm";
import { ACTIVITY } from "@/lib/onboarding";
import { EQUIPMENT_OPTIONS } from "@/lib/program";
import { usernameProblem } from "@/lib/credentials";
import { birthYearProblem, bodyProblem } from "@/lib/profile-rules";
import { cleanLimits } from "@/lib/limits";
import { levelFor, sinceFor, TRAINING_IDS } from "@/lib/level";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const schemas = {
  about: z.object({ displayName: z.string().trim(), gender: z.enum(["male", "female", "other"]), birthYear: z.number().int() }),
  body: z.object({ units: z.enum(["kg", "lb"]), heightUnit: z.enum(["cm", "ft"]).default("cm"), heightCm: z.number().finite(), weight: z.number().finite().min(1).max(1500), goalWeight: z.number().finite().min(1).max(1500).nullable() }),
  goal: z.object({ goal: z.enum(["muscle", "lose", "recomp", "strength", "maintain", "endurance"]) }),
  experience: z.object({ trainingTime: z.enum(TRAINING_IDS) }),
  limits: z.object({ limits: z.record(z.string(), z.enum(["careful", "avoid"])), injuries: z.string().trim().max(500).nullable() }),
  where: z.object({ location: z.enum(["gym", "home", "both"]), equipment: z.array(z.enum(EQUIPMENT_OPTIONS.map((o) => o.id) as [string, ...string[]])).max(EQUIPMENT_OPTIONS.length) }),
  lifestyle: z.object({ activity: z.number().refine((n) => ACTIVITY.some((a) => a.id === n)), diet: z.enum(["omni", "veg", "vegan"]) }),
} as const;

export type SaveResult = { ok: true } | { ok: false; error: string };

export async function saveOnboardingStep(step: keyof typeof schemas, raw: unknown): Promise<SaveResult> {
  const user = await requireUser();
  const parsed = schemas[step].safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Please check the highlighted fields." };
  const d = parsed.data as Record<string, any>;
  if (step === "about") {
    const bad = usernameProblem(d.displayName) || birthYearProblem(d.birthYear);
    if (bad) return { ok: false, error: bad };
    const taken = await db.select({ id: profile.userId }).from(profile).where(and(sql`lower(${profile.displayName}) = ${d.displayName.toLowerCase()}`, ne(profile.userId, user.id))).limit(1);
    if (taken.length) return { ok: false, error: "That username is taken. Try another one." };
  }
  let values: Partial<typeof profile.$inferInsert> = {};
  if (step === "body" || step === "goal") {
    // the numbers have to fit together (height with weight, goal weight with the goal), not only each be in range
    const [cur] = await db.select().from(profile).where(eq(profile.userId, user.id));
    const units = step === "body" ? d.units : cur?.units === "lb" ? "lb" : "kg";
    const heightCm = step === "body" ? d.heightCm : cur?.heightCm;
    const weightKg = step === "body" ? fromDisplay(d.weight, d.units) : cur?.weightKg;
    const goalWeightKg = step === "body" ? (d.goalWeight == null ? null : fromDisplay(d.goalWeight, d.units)) : cur?.goalWeightKg;
    if (heightCm != null && weightKg != null) {
      const bad = bodyProblem({ heightCm, weightKg, goalWeightKg, goal: step === "goal" ? d.goal : cur?.goal, units });
      if (bad) return { ok: false, error: bad };
    }
  }
  if (step === "body") {
    values = { units: d.units, heightUnit: d.heightUnit, heightCm: d.heightCm, weightKg: fromDisplay(d.weight, d.units), goalWeightKg: d.goalWeight == null ? null : fromDisplay(d.goalWeight, d.units) };
  } else if (step === "experience") {
    // keep the running clock if they confirm the same answer again; a new answer restarts it
    const [cur] = await db.select().from(profile).where(eq(profile.userId, user.id));
    const since = cur?.trainingTime === d.trainingTime && cur.trainingSince != null ? cur.trainingSince : sinceFor(d.trainingTime);
    values = { trainingTime: d.trainingTime, trainingSince: since, experience: levelFor(since) };
  } else if (step === "limits") {
    values = { limits: cleanLimits(d.limits), injuries: d.injuries || null };
  } else if (step === "where") {
    values = { location: d.location, equipment: d.location === "gym" ? [] : [...new Set<string>(d.equipment)] };
  } else {
    values = d;
  }
  await db.insert(profile).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: profile.userId, set: { ...values, updatedAt: new Date() } });
  return { ok: true };
}

export async function finishOnboarding(): Promise<SaveResult> {
  const user = await requireUser();
  const [p] = await db.select().from(profile).where(eq(profile.userId, user.id));
  const need = [p?.displayName, p?.gender, p?.birthYear, p?.heightCm, p?.weightKg, p?.goal, p?.experience, p?.location, p?.activity, p?.diet];
  if (need.some((v) => v == null)) return { ok: false, error: "Some steps are missing. Please go back and complete them." };
  // everything again as a whole, in case a step was skipped by going to the address directly, or the numbers were saved by an older version
  const bad = usernameProblem(p!.displayName!) || birthYearProblem(p!.birthYear!)
    || bodyProblem({ heightCm: p!.heightCm!, weightKg: p!.weightKg!, goalWeightKg: p!.goalWeightKg, goal: p!.goal, units: p!.units === "lb" ? "lb" : "kg" });
  if (bad) return { ok: false, error: bad + " Go back to the step with the problem and fix it." };
  if (!ACTIVITY.some((a) => a.id === p!.activity)) return { ok: false, error: "Pick your activity level again." };
  await db.update(profile).set({ onboarded: true, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  const day = new Date().toISOString().slice(0, 10);
  const existing = await db.select().from(bodyWeight).where(eq(bodyWeight.userId, user.id));
  if (!existing.some((w) => w.day === day)) await db.insert(bodyWeight).values({ id: crypto.randomUUID(), userId: user.id, day, weightKg: p!.weightKg! });
  revalidatePath("/", "layout");
  return { ok: true };
}
