// Client-safe. Rules for a set that is ticked with numbers missing: what counts as "missing", and what to copy in.
import { sideNumbers } from "@/lib/sides";
import { toDisplay, type Units } from "@/lib/units";

export type SetNums = { weight: string; reps: string; weightR: string; repsR: string };
export type CopySet = SetNums & { id: string; kind: string; done: boolean };
export type PastLike = { weightKg: number | null; reps: number | null; weightKgR?: number | null; repsR?: number | null; kind: string };
export type CopyEx = { lite: { timed: boolean; equipment: string }; perSide: boolean; sets: CopySet[]; prev: PastLike[] };

export const parseNum = (v: string) => { const n = parseFloat(v.replace(",", ".")); return isNaN(n) ? null : n; };

/** A set only counts once it has what it needs: reps (or seconds), plus a weight unless the move is bodyweight. Per side: both sides need them. */
export const needsWeight = (e: Pick<CopyEx, "lite">) => !e.lite.timed && e.lite.equipment !== "Bodyweight" && e.lite.equipment !== "No equipment";
const missingOf = (e: Pick<CopyEx, "lite">, weight: string, reps: string) => ({
  weight: needsWeight(e) && (parseNum(weight) ?? 0) === 0, // a minus weight is fine (assisted machines)
  reps: !((parseNum(reps) ?? 0) > 0),
});
export const missing = (e: Pick<CopyEx, "lite" | "perSide">, s: SetNums) => {
  const l = missingOf(e, s.weight, s.reps), r = e.perSide ? missingOf(e, s.weightR, s.repsR) : { weight: false, reps: false };
  return { weight: l.weight, reps: l.reps, weightR: r.weight, repsR: r.reps };
};
export const isReady = (e: Pick<CopyEx, "lite" | "perSide">, s: SetNums) => { const m = missing(e, s); return !m.weight && !m.reps && !m.weightR && !m.repsR; };

export type CopyPlan = { patch: Partial<SetNums>; full: SetNums; from: "set" | "last"; /** where the numbers came from, in words */ fromText: string };

const dispW = (kg: number | null, units: Units) => { const v = toDisplay(kg, units); return v == null ? "" : String(v); };

/**
 * A set at position `i` was ticked with weight and/or reps still empty. Fill only what is empty, from
 * (1) the closest earlier set of the same exercise that is complete (working sets copy working sets, warm-ups copy warm-ups), else
 * (2) the number shown in the "Previous" column (the same set in the last workout). Returns null when there is nothing good to copy.
 */
export function copyPlan(e: CopyEx, s: CopySet, i: number, units: Units): CopyPlan | null {
  const m = missing(e, s);
  if (!(m.weight || m.reps || m.weightR || m.repsR)) return null;
  const warm = s.kind === "warmup";
  const earlier = e.sets.slice(0, i).filter((x) => x.kind !== "skipped" && (x.kind === "warmup") === warm && isReady(e, x)).reverse();
  const sources: { n: SetNums; from: CopyPlan["from"]; fromText: string }[] = earlier.map((x) => ({ n: x, from: "set", fromText: "the set above" }));
  const p = e.prev.length ? e.prev[Math.min(i, e.prev.length - 1)] : undefined;
  if (p) {
    const L = sideNumbers(p, e.perSide ? "L" : null), R = e.perSide ? sideNumbers(p, "R") : L;
    sources.push({ n: { weight: dispW(L.weightKg, units), reps: L.reps != null ? String(L.reps) : "", weightR: dispW(R.weightKg, units), repsR: R.reps != null ? String(R.reps) : "" }, from: "last", fromText: "your last workout" });
  }
  for (const src of sources) {
    const patch: Partial<SetNums> = {};
    // a bodyweight move has an optional weight box (a belt, a vest): repeat it too when the box is empty and the set above had one
    const wantW = (box: string, need: boolean) => (need ? true : !e.lite.timed && box.trim() === "");
    const useW = (v: string) => v !== "" && (needsWeight(e) || (parseNum(v) ?? 0) !== 0);
    if ((m.weight || wantW(s.weight, false)) && useW(src.n.weight)) patch.weight = src.n.weight;
    if (m.reps && src.n.reps) patch.reps = src.n.reps;
    if (e.perSide && (m.weightR || wantW(s.weightR, false)) && useW(src.n.weightR || src.n.weight)) patch.weightR = src.n.weightR || src.n.weight;
    if (m.repsR && (src.n.repsR || src.n.reps)) patch.repsR = src.n.repsR || src.n.reps;
    const full = { weight: s.weight, reps: s.reps, weightR: s.weightR, repsR: s.repsR, ...patch };
    if (isReady(e, full)) return { patch, full, from: src.from, fromText: src.fromText };
  }
  return null;
}

/** "60 kg × 8", "12 reps", "45 s"; per side: "L 20 kg × 10 · R 20 kg × 10". */
export function showNums(e: Pick<CopyEx, "lite" | "perSide">, n: SetNums, units: Units): string {
  const one = (w: string, r: string) => (e.lite.timed ? `${r} s` : needsWeight(e) || (parseNum(w) ?? 0) !== 0 ? `${w || 0} ${units} × ${r}` : `${r} ${r === "1" ? "rep" : "reps"}`);
  return e.perSide ? `L ${one(n.weight, n.reps)} · R ${one(n.weightR, n.repsR)}` : one(n.weight, n.reps);
}
