"use server";

import { getProfile, requireUser } from "@/lib/session";
import { EXERCISE_BY_ID, toLite, type ExerciseLite } from "@/lib/exercises";
import { buildCtx, generatePlan, inferSessionSize, planForGroups, slotOf, SPLITS, type SplitId } from "@/lib/program";
import { GROUPS, GROUP_LABEL, type Group } from "@/lib/recovery";
import { HEADS, type HeadKey } from "@/lib/heads";
import { MAP_MAX_GROUPS } from "@/lib/body-map";
import { db } from "@/db";
import { workout } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";

export type ProposalExercise = { exerciseId: string; slot: string | null; sets: number; repsMin: number; repsMax: number; restSeconds: number; lite: ExerciseLite };
export type Proposal = { name: string; exercises: ProposalExercise[] };

type Where = "gym" | "home" | "any";

async function ctxFor(where?: Where) {
  const user = await requireUser();
  const p = await getProfile(user.id);
  return { user, p, ctx: buildCtx(p.location, p.equipment, p.experience, where, p.limits) };
}

/** Minutes of the user's last finished workouts, so the site can learn how long they really train. */
async function recentMinutes(userId: string) {
  const rows = await db.select().from(workout).where(and(eq(workout.userId, userId), eq(workout.status, "finished"))).orderBy(desc(workout.startedAt)).limit(6);
  return rows.filter((w) => w.finishedAt).map((w) => (w.finishedAt!.getTime() - w.startedAt.getTime()) / 60000);
}

export async function assistantContext() {
  const { p } = await ctxFor();
  return { name: p.displayName ?? "", goal: p.goal ?? "muscle", location: (p.location ?? "gym") as "gym" | "home" | "both" };
}

/** Every person gets their own variation of the plan, and every new request (the "different plan" button, or a new chat) another one. */
function mixSeed(userId: string, n: number) {
  let h = 2166136261;
  for (const c of userId) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h ^ Math.imul(Math.floor(n) || 1, 2654435761)) >>> 0) % 2147483647;
}

export async function proposePlan(input: { split: SplitId; rotationId: string; seed: number; where?: Where; minutes?: (number | null)[] }): Promise<Proposal[]> {
  const { user, p, ctx } = await ctxFor(input.where);
  const opt = SPLITS.find((s) => s.id === input.split);
  if (!opt) return [];
  const size = inferSessionSize({ experience: p.experience, goal: p.goal, recentMinutes: await recentMinutes(user.id) });
  const plan = generatePlan({ split: opt.id, rotationId: input.rotationId, size, goal: p.goal ?? "muscle", seed: mixSeed(user.id, input.seed), ctx, minutes: (input.minutes ?? []).slice(0, 14).map((m) => (typeof m === "number" && m >= 20 && m <= 150 ? Math.round(m) : null)) });
  return plan.map((w) => ({ name: w.name, exercises: w.exercises.map((e) => ({ ...e, lite: toLite(e.exerciseId) })) }));
}

/** One workout for the muscles (and parts of muscles) the person tapped on the body map in the assistant. */
export async function proposeFromMuscles(input: { groups: string[]; heads?: string[]; seed: number; where?: Where; avoid?: string[] }): Promise<{ workout: Proposal | null; missing: string[] }> {
  const { user, p, ctx } = await ctxFor(input.where);
  const groups = [...new Set(input.groups.filter((g): g is Group => (GROUPS as string[]).includes(g)))].slice(0, MAP_MAX_GROUPS);
  if (!groups.length) return { workout: null, missing: [] };
  const heads = (input.heads ?? []).filter((h): h is HeadKey => h in HEADS).slice(0, 12);
  const size = inferSessionSize({ experience: p.experience, goal: p.goal, recentMinutes: await recentMinutes(user.id) });
  const r = planForGroups({ groups, heads, goal: p.goal ?? "muscle", level: ctx.level, size, seed: mixSeed(user.id, input.seed), ctx, avoid: (input.avoid ?? []).slice(0, 40) });
  const names = GROUPS.filter((g) => groups.includes(g)).map((g) => GROUP_LABEL[g]);
  const name = names.length <= 3 ? (names.length === 1 ? names[0] : names.slice(0, -1).join(", ") + " & " + names[names.length - 1]) : "Custom workout";
  return {
    workout: r.exercises.length ? { name, exercises: r.exercises.map((e) => ({ ...e, lite: toLite(e.exerciseId) })) } : null,
    missing: r.missing.map((g) => GROUP_LABEL[g]),
  };
}
