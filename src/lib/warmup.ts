// Client-safe. The warm-up helper: which lifts get a suggestion, and the ramp of lighter sets that leads up to the working weight.
//
// Where it comes from (general guidance, not medical advice):
//  - StrengthLog's warm-up guide: a specific warm-up of 3 to 5 ramp-up sets, with the loads as a share of the working weight. Barbell bench press: empty bar x 12-15,
//    45% x 8, 60% x 5, 80% x 3. Squat: bar x 10-12, 40% x 8, 60% x 5, 80% x 3. Dumbbell bench: 30% x 8, 50% x 5, 70% x 3. Deadlift: 40% x 5, 55% x 3, 70% x 2, 80-85% x 1-2.
//    5 to 7 minutes of dynamic moves (leg swings, bodyweight squats, band pull-aparts, arm circles) before, and no long static stretches (a 2024 meta-analysis links them to a
//    temporary loss of strength). The guide notes that no study directly shows warming up prevents injury.
//  - Ramp-up sets seem to beat a few light reps: in 40 trained men (PubMed 32971729) warming up with a few reps at low load was not enough to optimise bar speed and work in the squat
//    and bench press; the effects were small, and it was about performance, not injuries.
// The percentages below are those examples spread over every lift; the "quick" and "long" versions are our own variations.
import type { ExerciseLite } from "./exercises";

export type WarmStyle = "standard" | "quick" | "long";
export const WARM_STYLES: WarmStyle[] = ["standard", "quick", "long"];
export const STYLE_LABEL: Record<WarmStyle, string> = { standard: "Standard ramp", quick: "Quick ramp (2 sets)", long: "Longer ramp (for very heavy work)" };

export type WarmSet = { weight: number | null; reps: number; note?: string };
export type Units = "kg" | "lb";

const LOADED = new Set(["Barbell", "Dumbbell", "Machine", "Cable", "Kettlebell", "EZ bar", "Other"]);
/** A lift that gets an automatic suggestion: a heavy or other multi-joint lift with an external load. Single-joint work and bodyweight moves do not (the button is still there). */
export const isWarmupLift = (l: Pick<ExerciseLite, "rc" | "equipment" | "timed">) => !l.timed && (l.rc === "heavy" || l.rc === "compound") && LOADED.has(l.equipment);
/** Any lift with a weight can have a warm-up on request. */
export const canWarmUp = (l: Pick<ExerciseLite, "equipment" | "timed" | "rc">) => !l.timed && l.rc !== "power" && LOADED.has(l.equipment);

const labels = (l: Pick<ExerciseLite, "muscles">) => l.muscles.split(",").map((s) => s.trim()).filter(Boolean);

/** A muscle counts as warm once a set (a warm-up set included) was done on an exercise that works it as a main muscle, earlier in this workout. */
export function warmedMuscles(others: { lite: Pick<ExerciseLite, "muscles">; sets: { done: boolean }[] }[]): Set<string> {
  const out = new Set<string>();
  for (const o of others) if (o.sets.some((s) => s.done)) for (const m of labels(o.lite)) out.add(m);
  return out;
}

/** Should the suggestion show by itself? Only for a lift that gets one, none of whose main muscles is warm yet (or always, when the person asked for it every time). */
export function suggestWarmup(lift: Pick<ExerciseLite, "rc" | "equipment" | "timed" | "muscles">, warm: Set<string>, everyTime: boolean): boolean {
  if (!isWarmupLift(lift)) return false;
  if (everyTime) return true;
  const ms = labels(lift);
  return ms.length === 0 || ms.every((m) => !warm.has(m));
}

const percents: Record<WarmStyle, [number, number][]> = {
  standard: [[0.4, 8], [0.6, 5], [0.8, 3]],
  quick: [[0.5, 5], [0.75, 3]],
  long: [[0.4, 8], [0.55, 5], [0.7, 3], [0.85, 1]],
};
const dumbbellPercents: Record<WarmStyle, [number, number][]> = {
  standard: [[0.3, 8], [0.5, 5], [0.7, 3]],
  quick: [[0.5, 5], [0.7, 3]],
  long: [[0.3, 8], [0.5, 5], [0.7, 3], [0.85, 1]],
};
const BAR_KG = 20, BAR_LB = 45;
const round = (n: number, step: number) => Math.round(n / step) * step;

/** The step weights come in, by equipment and unit. */
export function stepFor(equipment: string, units: Units, weight: number): number {
  const small = equipment === "Dumbbell" || equipment === "Kettlebell" || equipment === "EZ bar";
  if (units === "kg") return equipment === "Barbell" ? 2.5 : small && weight < 30 ? 1 : 2.5;
  return equipment === "Barbell" ? 5 : small && weight < 60 ? 2.5 : 5;
}

/**
 * The warm-up sets for a working weight (in the person's unit). Weights are rounded to what the equipment comes in and never reach the working weight;
 * on a barbell the first set is the empty bar. With no known working weight the sets have no weight: the person picks a light one.
 */
export function warmupSets(o: { workingWeight: number | null; equipment: string; units: Units; style: WarmStyle }): WarmSet[] {
  const { equipment, units, style } = o;
  const W = o.workingWeight && o.workingWeight > 0 ? o.workingWeight : null;
  if (W == null) {
    const light = "a weight you could lift about 20 times";
    return style === "quick" ? [{ weight: null, reps: 5, note: light }] : [{ weight: null, reps: 8, note: light }, { weight: null, reps: 5, note: "a weight you could lift about 12 times" }];
  }
  const step = stepFor(equipment, units, W);
  const bar = equipment === "Barbell" ? (units === "kg" ? BAR_KG : BAR_LB) : 0;
  const table = equipment === "Barbell" ? percents[style] : dumbbellPercents[style];
  const out: WarmSet[] = [];
  const seen = new Set<number>();
  const push = (weight: number, reps: number, note?: string) => { if (weight >= W * 0.95 || seen.has(weight)) return; seen.add(weight); out.push({ weight, reps, note }); };
  if (bar && style !== "quick" && W >= bar * 1.8) push(bar, 10, "empty bar");
  for (const [p, reps] of table) {
    const w = Math.max(bar || step, round(W * p, step));
    if (bar && w <= bar && out.some((s) => s.weight === bar)) continue; // the empty bar is already the first set
    push(w, reps);
  }
  return out;
}

/** The kinds of dynamic moves that suit the muscles (from the StrengthLog list), as a short line each. */
export function movementPrep(muscles: string[]): string[] {
  const lower = ["Quads", "Hamstrings", "Glutes", "Calves", "Lower back", "Adductors", "Abductors"];
  const hasLower = muscles.some((m) => lower.includes(m)), hasUpper = muscles.some((m) => !lower.includes(m) && m !== "Abs");
  const out: string[] = [];
  if (hasLower) out.push("Leg swings, 10 each leg", "Bodyweight squats, 10");
  if (hasUpper || !out.length) out.push("Arm circles, 10 each way", "Band pull-aparts, 15");
  return out;
}

/** Each press of "another warm-up" moves on to the next style. */
export const nextStyle = (s: WarmStyle): WarmStyle => WARM_STYLES[(WARM_STYLES.indexOf(s) + 1) % WARM_STYLES.length];

export const labelsOf = labels;
