// Client-safe. An exercise done one arm or one leg at a time can be logged per side: each side gets its own weight and reps.
//
// How it is stored: when a set is logged per side, `weight_kg` and `reps` are the LEFT side and `weight_kg_r` and `reps_r` the RIGHT side.
// An ordinary set has no right-side numbers. Everything that adds numbers up (volume, records, charts, "last time") goes through the
// helpers below, so both sides always count and an old set (no right side) reads exactly as before.

export type Side = "L" | "R";
export type SideSet = { weightKg: number | null; reps: number | null; weightKgR?: number | null; repsR?: number | null };
export type SideNumbers = { side: Side | null; weightKg: number | null; reps: number | null };

/** A set was logged per side when it holds a right-side number. */
export const isSided = (s: SideSet) => s.weightKgR != null || s.repsR != null;

/** The numbers of each side of a set, left first. An ordinary set has one entry with no side. */
export function sidesOf(s: SideSet): SideNumbers[] {
  if (!isSided(s)) return [{ side: null, weightKg: s.weightKg, reps: s.reps }];
  return [{ side: "L", weightKg: s.weightKg, reps: s.reps }, { side: "R", weightKg: s.weightKgR ?? null, reps: s.repsR ?? null }];
}

/** A set logged per side whose two sides hold different numbers (so turning "each side" off would lose one of them). */
export const sidesDiffer = (s: SideSet) => isSided(s) && ((s.weightKgR ?? null) !== (s.weightKg ?? null) || (s.repsR ?? null) !== (s.reps ?? null));

/** Weight times reps, added over both sides (kg). */
export const setVolume = (s: SideSet) => sidesOf(s).reduce((a, x) => a + (x.weightKg ?? 0) * (x.reps ?? 0), 0);

// the same estimate as e1rm in units.ts; with no weight (bodyweight) more reps is stronger
const strength = (w: number | null, r: number | null) => (!r ? 0 : w ? w * (1 + Math.min(r, 12) / 30) : r);

/** The side that did less (by estimated strength). Progress is judged on it, so a strong side never hides a lagging one. An ordinary set is its own answer. */
export function weakerSide(s: SideSet): { weightKg: number | null; reps: number | null } {
  const [a, b] = sidesOf(s);
  if (!b) return { weightKg: a.weightKg, reps: a.reps };
  const pick = strength(b.weightKg, b.reps) < strength(a.weightKg, a.reps) ? b : a;
  return { weightKg: pick.weightKg, reps: pick.reps };
}

/** What one side did in a set. A set that was not logged per side counts as the same for both sides; `null` asks for the set as a whole (the weaker side when it was per side). */
export function sideNumbers(s: SideSet, side: Side | null): { weightKg: number | null; reps: number | null } {
  if (side === null) return weakerSide(s);
  if (side === "L" || !isSided(s)) return { weightKg: s.weightKg, reps: s.reps };
  return { weightKg: s.weightKgR ?? null, reps: s.repsR ?? null };
}

/** Any of these sets was logged per side. */
export const wasSided = (sets: SideSet[]) => sets.some(isSided);

export type StartNumbers = { weightKg: number | null; reps: number | null; weightKgR: number | null; repsR: number | null };

/**
 * The numbers a new set starts with, from the same set last time (`ref`, or nothing). `perSide` says whether the new set is logged per side.
 * Per side: each side starts from its own number last time, and when last time was one number for both, both sides start from it.
 * Not per side: it starts from the weaker side, the same side progress is judged on.
 */
export function startFrom(ref: SideSet | null | undefined, perSide: boolean): StartNumbers {
  if (!ref) return { weightKg: null, reps: null, weightKgR: null, repsR: null };
  if (!perSide) { const w = weakerSide(ref); return { weightKg: w.weightKg, reps: w.reps, weightKgR: null, repsR: null }; }
  if (isSided(ref)) return { weightKg: ref.weightKg, reps: ref.reps, weightKgR: ref.weightKgR ?? null, repsR: ref.repsR ?? null };
  return { weightKg: ref.weightKg, reps: ref.reps, weightKgR: ref.weightKg, repsR: ref.reps };
}

/** Names that look like one arm or one leg at a time. Only used to offer the option; it is never turned on by the name alone. */
export const ONE_SIDED = /\b(one|single)[- ](arm|leg|hand)(ed)?\b|one-legged|single-legged|unilateral|\bpistol\b|concentration curl|split squat|step[- ]?ups?\b|\blunges?\b|kickback|bulgarian|\bshrimp\b|cossack|suitcase|single-side|landmine press|one[- ]arm/i;
export const looksOneSided = (name: string) => ONE_SIDED.test(name);
