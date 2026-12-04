// Personal records, worked out from the sets a person finished. Pure functions, safe to use in the browser: no database in here (see progress-db.ts).
//
// What counts as a record, and what does not:
//   - Four kinds. Weighted exercises: the heaviest weight, and the best estimated 1RM (the same estimate as e1rm in units.ts).
//     Bodyweight exercises (no weight logged): the most reps. Timed holds: the longest hold.
//   - A record has to BEAT what you had before for that exercise and that kind. The first time you ever log something is the starting point, not a record.
//   - Warm-up sets and skipped sets never count. A set logged per side counts each side by itself (the better side is the one that shows what you can do).
//   - A minus weight (an assisted machine) is left out, because a bigger number there is not a stronger lift.
//   - Equal is not a record: it has to be higher.
import { sidesOf, type SideSet } from "./sides";
import { e1rm } from "./units";

export type RecordKind = "weight" | "e1rm" | "reps" | "hold";
export type Best = Partial<Record<RecordKind, number>>;

export const KIND_ORDER: RecordKind[] = ["weight", "e1rm", "reps", "hold"];
export const KIND_LABEL: Record<RecordKind, string> = { weight: "Heaviest weight", e1rm: "Estimated 1RM", reps: "Most reps", hold: "Longest hold" };

/** A tiny amount, so that 116.66666 and 116.66667 (the same lift added up in a different order) are not called a record. */
const EPS = 1e-6;

export type SetRow = SideSet & { kind: string };

/** The best of each kind over the sets of ONE exercise (warm-ups and skipped sets ignored). Empty when nothing counts. */
export function bestOf(sets: SetRow[], timed: boolean): Best {
  const out: Best = {};
  const up = (k: RecordKind, v: number) => { if (v > 0 && (out[k] == null || v > out[k]!)) out[k] = v; };
  for (const s of sets) {
    if (s.kind === "warmup" || s.kind === "skipped") continue;
    for (const x of sidesOf(s)) {
      const w = x.weightKg ?? 0, r = x.reps ?? 0;
      if (!(r > 0)) continue;
      if (timed) up("hold", r);
      else if (w > 0) { up("weight", w); up("e1rm", e1rm(w, r)); }
      else if (w === 0) up("reps", r);
    }
  }
  return out;
}

/** The better of two bests, kind by kind. */
export function mergeBest(a: Best | undefined, b: Best | undefined): Best {
  const out: Best = { ...(a ?? {}) };
  for (const k of KIND_ORDER) { const v = b?.[k]; if (v != null && (out[k] == null || v > out[k]!)) out[k] = v; }
  return out;
}

/** The kinds in which `now` is higher than `before`. Only kinds `before` already has: a first time is a starting point, not a record. */
export function beats(before: Best | undefined, now: Best): RecordKind[] {
  if (!before) return [];
  return KIND_ORDER.filter((k) => before[k] != null && now[k] != null && now[k]! > before[k]! + EPS);
}

/**
 * Which sets of the workout in progress are records. `before` is the best from every FINISHED workout, `sets` are this exercise's sets in order.
 * A set is a record when it beats `before` and everything you did earlier in the same workout. Gives set id -> the kinds.
 * No `before` (the first time you do this exercise) means no records yet.
 */
export function liveRecords(before: Best | undefined, sets: (SetRow & { id: string })[], timed: boolean): Map<string, RecordKind[]> {
  const out = new Map<string, RecordKind[]>();
  if (!before) return out;
  let run: Best = { ...before };
  for (const s of sets) {
    const b = bestOf([s], timed);
    const hit = KIND_ORDER.filter((k) => before[k] != null && b[k] != null && b[k]! > run[k]! + EPS);
    if (hit.length) out.set(s.id, hit);
    run = mergeBest(run, b);
  }
  return out;
}

/** One finished set, with the workout and exercise it belongs to. */
export type Row = SetRow & { at: number; wid: string; ex: string; timed: boolean };
export type RecordEvent = { ex: string; kind: RecordKind; value: number; previous: number; at: number; wid: string };
export type ExerciseRecords = { ex: string; timed: boolean; best: Best; when: Partial<Record<RecordKind, number>>; lastAt: number; sessions: number };

/**
 * Goes through every workout oldest to newest. Gives each exercise's bests (and the day each was set) and every record event:
 * "in this workout, kind K went from `previous` to `value`". One event per workout, exercise and kind (the best set of that workout).
 */
export function analyse(rows: Row[]): { byExercise: Map<string, ExerciseRecords>; events: RecordEvent[] } {
  const workouts = new Map<string, { at: number; byEx: Map<string, { timed: boolean; sets: SetRow[] }> }>();
  for (const r of rows) {
    const w = workouts.get(r.wid) ?? { at: r.at, byEx: new Map() };
    const g = w.byEx.get(r.ex) ?? { timed: r.timed, sets: [] };
    g.sets.push(r);
    w.byEx.set(r.ex, g); workouts.set(r.wid, w);
  }
  const order = [...workouts.entries()].sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const byExercise = new Map<string, ExerciseRecords>();
  const events: RecordEvent[] = [];
  for (const [wid, w] of order) {
    for (const [ex, g] of w.byEx) {
      const wk = bestOf(g.sets, g.timed);
      if (!KIND_ORDER.some((k) => wk[k] != null)) continue; // only warm-ups or skipped sets
      const cur = byExercise.get(ex) ?? { ex, timed: g.timed, best: {}, when: {}, lastAt: 0, sessions: 0 };
      for (const k of KIND_ORDER) {
        const v = wk[k];
        if (v == null) continue;
        const b = cur.best[k];
        if (b == null) { cur.best[k] = v; cur.when[k] = w.at; }
        else if (v > b + EPS) { events.push({ ex, kind: k, value: v, previous: b, at: w.at, wid }); cur.best[k] = v; cur.when[k] = w.at; }
      }
      cur.lastAt = Math.max(cur.lastAt, w.at);
      cur.sessions += 1;
      byExercise.set(ex, cur);
    }
  }
  return { byExercise, events };
}

/** "100 kg", "116.67 kg", "12 reps", "45 s". */
export function showValue(kind: RecordKind, v: number, toDisp: (kg: number) => number | null, unit: string): string {
  if (kind === "weight" || kind === "e1rm") { const d = toDisp(v); return `${d == null ? "—" : Math.round(d * 10) / 10} ${unit}`; }
  return kind === "reps" ? `${v} ${v === 1 ? "rep" : "reps"}` : `${v} s`;
}
