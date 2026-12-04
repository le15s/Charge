/**
 * What a believable body profile looks like. Client-safe, so the sign-up questions can warn at once and the server can refuse again
 * (every place that saves one of these numbers uses this file: the set-up steps, the profile editor, weigh-ins).
 * A function returns "" when everything is fine, otherwise one plain sentence saying what does not fit.
 */
import { fromDisplay, type Units } from "./units";

export const RULES = {
  heightCm: [120, 230] as const,
  weightKg: [30, 300] as const,
  /** a body mass index outside this range is not a living adult (or the number was typed in the wrong unit) */
  bmi: [14, 60] as const,
  /** a goal that gives a body mass index outside this range is not a sensible target */
  goalBmi: [17, 45] as const,
  ageMin: 14,
  ageMax: 90,
};

export type { Units };
const show = (kg: number, u: Units) => (u === "lb" ? `${Math.round(kg * 2.20462)} lb` : `${Math.round(kg * 10) / 10} kg`);
export const bmiOf = (kg: number, cm: number) => kg / ((cm / 100) ** 2);

export function birthYearProblem(year: number, now = new Date()): string {
  const y = now.getFullYear();
  if (!Number.isInteger(year)) return "Enter your birth year, like 1998.";
  if (year > y - RULES.ageMin) return `You must be at least ${RULES.ageMin} years old to use Charge.`;
  if (year < y - RULES.ageMax) return `Enter a birth year after ${y - RULES.ageMax - 1}.`;
  return "";
}

export function heightProblem(cm: number): string {
  if (!Number.isFinite(cm)) return "Enter your height.";
  if (cm < RULES.heightCm[0] || cm > RULES.heightCm[1]) return `A height of ${Math.round(cm)} cm is outside what we accept (${RULES.heightCm[0]} to ${RULES.heightCm[1]} cm).`;
  return "";
}

/** The body weight itself (always in kg here), against the height when it is known. */
export function weightProblem(kg: number, heightCm?: number | null, units: Units = "kg"): string {
  if (!Number.isFinite(kg)) return "Enter your weight.";
  if (kg < RULES.weightKg[0] || kg > RULES.weightKg[1]) return `A weight of ${show(kg, units)} is outside what we accept (${show(RULES.weightKg[0], units)} to ${show(RULES.weightKg[1], units)}). Check the number and the unit.`;
  if (heightCm && heightCm > 0) {
    const b = bmiOf(kg, heightCm);
    if (b < RULES.bmi[0] || b > RULES.bmi[1]) return `${show(kg, units)} at ${Math.round(heightCm)} cm does not fit together. Check your height, your weight and the unit.`;
  }
  return "";
}

/** The goal weight against the body and against the goal that was chosen. */
export function goalWeightProblem(goalKg: number | null | undefined, kg: number, heightCm: number, goal: string | null | undefined, units: Units = "kg"): string {
  if (goalKg == null) return "";
  if (!Number.isFinite(goalKg)) return "Enter a goal weight, or leave it empty.";
  if (goalKg < RULES.weightKg[0] || goalKg > RULES.weightKg[1]) return `A goal weight of ${show(goalKg, units)} is outside what we accept (${show(RULES.weightKg[0], units)} to ${show(RULES.weightKg[1], units)}).`;
  const b = bmiOf(goalKg, heightCm);
  if (b < RULES.goalBmi[0]) return `A goal of ${show(goalKg, units)} at ${Math.round(heightCm)} cm is too low to be healthy. Pick a higher goal weight.`;
  if (b > RULES.goalBmi[1]) return `A goal of ${show(goalKg, units)} at ${Math.round(heightCm)} cm is too high for a training goal. Pick a lower goal weight.`;
  const diff = goalKg - kg, near = Math.abs(diff) <= 0.5;
  if (Math.abs(diff) > kg * 0.5) return `A goal weight of ${show(goalKg, units)} is too far from your ${show(kg, units)} to plan for. Pick a goal closer to where you are now; you can set a new one later.`;
  switch (goal) {
    case "lose":
      if (!near && diff > 0) return `You chose "Lose fat", but your goal weight (${show(goalKg, units)}) is higher than your weight now (${show(kg, units)}). Lower the goal weight, or choose another goal.`;
      if (near) return `You chose "Lose fat", but your goal weight is the same as your weight now (${show(kg, units)}). Set a lower goal weight, leave it empty, or choose another goal.`;
      break;
    case "muscle":
      if (!near && diff < 0) return `You chose "Build muscle", but your goal weight (${show(goalKg, units)}) is lower than your weight now (${show(kg, units)}). Raise the goal weight, or choose "Lose fat" or "Recomposition".`;
      if (diff > kg * 0.4) return `A goal weight of ${show(goalKg, units)} is more than 40% above your weight now. Pick a goal you can reach in a year or two.`;
      break;
    case "recomp":
      if (Math.abs(diff) > Math.max(3, kg * 0.06)) return `"Recomposition" means changing your shape at about the same weight, but your goal (${show(goalKg, units)}) is far from your weight now (${show(kg, units)}). Choose "Lose fat" or "Build muscle" instead, or set a closer goal weight.`;
      break;
    case "maintain":
      if (Math.abs(diff) > Math.max(2, kg * 0.04)) return `"Stay in shape" means keeping your weight, but your goal (${show(goalKg, units)}) is far from your weight now (${show(kg, units)}). Choose "Lose fat" or "Build muscle" instead, or set a closer goal weight.`;
      break;
    default:
  }
  return "";
}

/** The chosen goal against the body alone (when no goal weight was given). */
export function goalProblem(goal: string | null | undefined, kg: number, heightCm: number): string {
  if (goal === "lose" && bmiOf(kg, heightCm) < 18.5) return `You chose "Lose fat", but ${show(kg, "kg")} at ${Math.round(heightCm)} cm is already underweight. Choose "Build muscle" or "Stay in shape" instead.`;
  return "";
}

/** Height, weight and goal weight together, in the order a person would fix them. */
export function bodyProblem(p: { heightCm: number; weightKg: number; goalWeightKg?: number | null; goal?: string | null; units?: Units }): string {
  const u = p.units ?? "kg";
  return heightProblem(p.heightCm) || weightProblem(p.weightKg, p.heightCm, u) || goalWeightProblem(p.goalWeightKg, p.weightKg, p.heightCm, p.goal, u) || goalProblem(p.goal, p.weightKg, p.heightCm);
}

/** The same check with the numbers as typed (in the person's unit), for the sign-up form. Returns "" while a field is still empty. */
export function bodyProblemTyped(t: { heightCm: number; weight: string; goalWeight: string; goal?: string | null; units: Units }): string {
  const w = parseFloat(t.weight.replace(",", ".")), g = parseFloat(t.goalWeight.replace(",", "."));
  if (!Number.isFinite(w) || !Number.isFinite(t.heightCm) || t.heightCm <= 0) return "";
  return bodyProblem({ heightCm: t.heightCm, weightKg: fromDisplay(w, t.units) ?? NaN, goalWeightKg: Number.isFinite(g) ? fromDisplay(g, t.units) ?? NaN : null, goal: t.goal, units: t.units });
}

/** A weigh-in against the last one: a jump of more than 20% inside a month is almost always a typo or the wrong unit. */
export function weighInProblem(kg: number, last: { kg: number; day: string } | null, today = new Date().toISOString().slice(0, 10), units: Units = "kg"): string {
  if (!last) return "";
  const days = Math.abs(Date.parse(today) - Date.parse(last.day)) / 86_400_000;
  if (!(days <= 30)) return "";
  if (Math.abs(kg - last.kg) > last.kg * 0.2) return `${show(kg, units)} is very different from your last weigh-in (${show(last.kg, units)}, ${last.day}). Check the number and the unit.`;
  return "";
}
