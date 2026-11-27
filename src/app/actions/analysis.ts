"use server";

import { getProfile, requireUser } from "@/lib/session";
import type { Finding, WorkoutAnalysis } from "@/lib/analyze-workout";
import { fitReport, type FitWorkoutResult } from "@/lib/fit-report";
import { PROFILES, goalOf } from "@/lib/goals";
import type { MuscleReport, WIn } from "@/lib/muscle-load";
import { buildCtx } from "@/lib/program";
import { listRoutines, trainingPace } from "@/lib/workouts";
import { z } from "zod";

const Ex = z.object({ exerciseId: z.string().max(120), sets: z.number().int().min(0).max(30), repsMin: z.number().int().min(0).max(200), repsMax: z.number().int().min(0).max(200), restSeconds: z.number().int().min(0).max(1800).nullable(), linkNext: z.boolean().optional() });
const Input = z.object({
  workouts: z.array(z.object({ name: z.string().max(80), exercises: z.array(Ex).max(40) })).max(14),
  /** the saved workout being edited: the other saved workouts are then loaded to look at the whole plan */
  routineId: z.string().max(80).optional(),
});

export type GoalFitResult = {
  goal: string; goalTitle: string; goalSummary: string; verdict: WorkoutAnalysis["verdict"];
  workouts: FitWorkoutResult[]; cycle: Finding[]; muscles: MuscleReport;
};

/** Check workouts against the signed-in person's goal and level (the numbers live in src/lib/goals.ts, analyze-workout.ts and muscle-load.ts). */
export async function analyzeForGoal(raw: unknown): Promise<GoalFitResult | null> {
  const user = await requireUser();
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return null;
  const p = await getProfile(user.id);
  const goal = goalOf(p.goal);
  const ctx = buildCtx(p.location, p.equipment, p.experience, "any", p.limits);
  const { routineId } = parsed.data;
  const workouts: WIn[] = parsed.data.workouts.map((w, i) => ({ name: w.name, exercises: w.exercises, id: routineId && parsed.data.workouts.length === 1 && i === 0 ? routineId : undefined }));

  // editing one saved workout: the whole plan is the rotation (or all workouts), with this workout as it is being edited right now
  let plan: WIn[] | null = null;
  if (routineId && workouts.length === 1) {
    const saved = await listRoutines(user.id);
    const byId = new Map(saved.map((r) => [r.id, r]));
    const rot = (p.rotation ?? []).filter((id) => byId.has(id));
    const seq = rot.length >= 2 ? rot : saved.map((r) => r.id);
    if (seq.includes(routineId)) {
      plan = seq.map((id) => {
        if (id === routineId) return workouts[0];
        const r = byId.get(id)!;
        return { id, name: r.name, exercises: r.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, restSeconds: e.restSeconds, linkNext: e.linkNext })) };
      });
    }
  }
  const r = fitReport({ goal, level: p.experience, limits: p.limits, ctx, perWeek: await trainingPace(user.id, p.daysPerWeek), workouts, plan });
  return { goal, goalTitle: PROFILES[goal].title, goalSummary: PROFILES[goal].summary, verdict: r.verdict, workouts: r.workouts, cycle: r.cycle, muscles: r.muscles };
}
