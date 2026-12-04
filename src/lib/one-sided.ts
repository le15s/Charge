// Which exercises have a version done one arm or one leg at a time, and which are that version of what.
// The list (src/data/one-sided.json) says: two-sided exercise -> its one-arm / one-leg versions. It was built from the exercise names plus a hand check,
// and npm run check:sides keeps it honest (every id exists, a one-sided exercise is never listed as a two-sided one).
import pairs from "@/data/one-sided.json";
import { EXERCISE_BY_ID } from "./exercises";

const P = pairs as Record<string, string[]>;
const BASES: Record<string, string[]> = {};
for (const [base, ones] of Object.entries(P)) for (const o of ones) (BASES[o] ??= []).push(base);

export type SideLink = { id: string; name: string };
const link = (id: string): SideLink | null => { const e = EXERCISE_BY_ID[id]; return e ? { id, name: e.name } : null; };
const links = (ids: string[] | undefined) => (ids ?? []).map(link).filter((x): x is SideLink => !!x);

/** `oneSide`: versions of this exercise done one arm or one leg at a time. `bothSides`: the two-arm / two-leg exercises this one is a one-sided version of. */
export function sideLinks(id: string): { oneSide: SideLink[]; bothSides: SideLink[] } {
  return { oneSide: links(P[id]), bothSides: links(BASES[id]) };
}
export const ONE_SIDED_PAIRS = P;
