// Server-side only. One call that answers "does this fit your goal?" for workouts: the goal checks (reps, rests, length...) from
// analyze-workout.ts and the muscle-by-muscle look from muscle-load.ts, merged into one verdict.
import { analyzeCycle, type Finding, type WorkoutAnalysis } from "./analyze-workout";
import type { Limits } from "./limits";
import { muscleReport, type MuscleReport, type WIn } from "./muscle-load";
import type { Ctx } from "./program";

export type FitWorkoutResult = WorkoutAnalysis & { name: string; id?: string; muscleTips: number };
export type FitReport = { verdict: WorkoutAnalysis["verdict"]; workouts: FitWorkoutResult[]; cycle: Finding[]; muscles: MuscleReport };

const notes = (fs: Finding[]) => fs.filter((f) => f.level !== "good").length;

export function fitReport(input: {
  goal: string | null | undefined; level?: string | null; limits?: Limits | null; ctx: Ctx; perWeek?: { days: number; source: string } | null;
  workouts: WIn[]; plan?: WIn[] | null; picks?: boolean;
}): FitReport {
  const base = analyzeCycle({ goal: input.goal, level: input.level, limits: input.limits, workouts: input.workouts.map((w) => ({ name: w.name, exercises: w.exercises })) });
  const muscles = muscleReport({ goal: input.goal, level: input.level, ctx: input.ctx, workouts: input.workouts, plan: input.plan, picks: input.picks, perWeek: input.perWeek });
  // a muscle note is a tip: it can turn "Fits your goal" into "Mostly fits your goal", never into a warning
  const workouts = base.workouts.map((w, i) => {
    const muscleTips = notes(muscles.workouts[i].findings);
    const soften = muscleTips > 0 && w.verdict === "fits";
    return { ...w, id: input.workouts[i].id, muscleTips, ...(soften ? { verdict: "mostly" as const, label: "Mostly fits your goal" } : {}) };
  });
  const planNotes = muscles.plan ? notes(muscles.plan.findings) : 0;
  const verdict: WorkoutAnalysis["verdict"] = workouts.some((w) => w.verdict === "off") ? "off" : workouts.some((w) => w.verdict === "mostly") || base.cycle.length > 0 || planNotes > 0 ? "mostly" : "fits";
  return { verdict, workouts, cycle: base.cycle, muscles };
}
