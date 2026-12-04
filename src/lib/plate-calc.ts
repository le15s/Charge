// Client-safe. Plate maths and "what to try next time" suggestions. All weights here are in the user's display unit unless a name says kg.
import { weakerSide, type SideSet } from "./sides";
import type { Units } from "./units";

/** Plates people commonly own, heaviest first, in each unit. */
export const PLATE_SIZES: Record<Units, number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5],
  lb: [55, 45, 35, 25, 10, 5, 2.5, 1.25],
};
export const DEFAULT_PLATES: Record<Units, number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lb: [45, 35, 25, 10, 5, 2.5],
};
export const BAR_CHOICES: Record<Units, number[]> = { kg: [20, 15, 10], lb: [45, 35, 25] };

/** Each plate size borrows one of the Charge plate colours (the --pc-N variables), so the stack looks like the rest of the app. */
const COLOR_ORDER = [0, 1, 2, 3, 5, 4, 6, 7, 10];
export const plateColorIndex = (size: number, units: Units) => {
  const i = PLATE_SIZES[units].indexOf(size);
  return COLOR_ORDER[i < 0 ? 0 : i % COLOR_ORDER.length];
};

export type PlateResult = { perSide: { size: number; count: number }[]; total: number; leftover: number; belowBar: boolean };

/** Plates to load on each side of the bar for a target weight, using only the plate sizes you own. */
export function calcPlates(target: number, bar: number, owned: number[]): PlateResult {
  const sizes = [...owned].sort((a, b) => b - a);
  const belowBar = target < bar;
  let side = Math.max(0, (target - bar) / 2);
  const perSide: { size: number; count: number }[] = [];
  let loaded = 0;
  for (const s of sizes) {
    const n = Math.floor((side + 1e-6) / s);
    if (n > 0) { perSide.push({ size: s, count: n }); side -= n * s; loaded += n * s; }
  }
  const total = Math.round((bar + loaded * 2) * 100) / 100;
  return { perSide, total, leftover: Math.round(Math.max(0, target - total) * 100) / 100, belowBar };
}

export { isStalled, nextTime, type NextKind, type NextOptions, type Suggestion } from "./next-time";
import { nextTime, type NextOptions, type Suggestion } from "./next-time";
type Past = SideSet & { kind: string };

/** What to try next time for one exercise (see next-time.ts for the rules). */
export function suggestNext(prev: Past[], repsMin: number, repsMax: number, units: Units, toDisplay: (kg: number | null) => number | null, equipment: string | null, earlier?: Past[][], opts?: NextOptions): Suggestion | null {
  return nextTime(prev, repsMin, repsMax, units, toDisplay, equipment, earlier, opts);
}
