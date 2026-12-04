// Client-safe. "What to try next time" for one exercise, from how the last sessions went. All weights are in the person's display unit unless a name says kg.
//
// The rules, and where they come from:
//  - Double progression: keep the weight until every set reaches the top of the rep range, then add weight and start the range again at the bottom.
//  - The size of the jump is a percent of the weight, not a fixed step: the American College of Sports Medicine (2009 position stand on resistance training progression)
//    suggests raising the load by 2 to 10% once the person can do 1 to 2 reps over the target. Charge uses about 5% for light loads, 3.5% in the middle and 2.5% for heavy ones,
//    twice that when the sets ran 3 or more reps over, never more than 10%, and always rounded to what the equipment comes in (never less than one step).
//    When one step of the equipment is already more than 10% of the weight (a 6 kg dumbbell), Charge says to add reps first.
//  - Bodyweight moves (no weight logged) go by reps, and at the top of the range the next step is a harder version. Holds go by seconds.
//  - Partial hits: if at least half the sets reached the top and the others were within 2 reps, stay one more session rather than add weight or ease off.
//  - Back from a break: after 3 weeks without this exercise Charge starts 10% lighter, 15% after 6 weeks and 20% after 12. These figures are our own rule of thumb
//    (strength fades slowly and returns quickly, so the weight comes back fast); they are not from a study.
//  - A stall (3 sessions without a gain) means a lighter week, as before.
import { weakerSide, type SideSet } from "./sides";
import type { Units } from "./units";

export type NextKind = "up" | "stay" | "down" | "deload" | "comeback" | "hold" | "harder";
export type Suggestion = {
  kind: NextKind;
  /** Weight in the person's unit; null when there is no weight to set (bodyweight, holds) */
  weight: number | null;
  /** Rep target (seconds for a hold) */
  reps: number;
  text: string;
  /** One line on why, for a small "Why?" under the suggestion */
  why: string;
};
type Past = SideSet & { kind: string };
export type NextOptions = { timed?: boolean; /** days since the exercise was last done, when known */ daysSince?: number | null };

const round = (n: number, step: number) => Math.round(n / step) * step;
const KG_PER_LB = 0.45359237;

const e1 = (p: Past) => { const s = weakerSide(p); return s.weightKg && s.reps ? s.weightKg * (1 + Math.min(s.reps, 12) / 30) : 0; };
const best = (l: Past[]) => Math.max(0, ...l.filter((x) => x.kind !== "warmup").map(e1));
/** Three sessions in a row with no gain (the newest two are no better than the one before them), and the last one was not already a lighter week. */
export function isStalled(latest: Past[], earlier: Past[][] | undefined) {
  if (!earlier || earlier.length < 2) return false;
  const [s0, s1, s2] = [best(latest), best(earlier[0]), best(earlier[1])];
  if (!s0 || !s1 || !s2) return false;
  if (s0 < s1 * 0.92) return false; // already took it easier last time
  return Math.max(s0, s1) <= s2 * 1.01;
}

/** The share of the weight to add: about 5% for light loads, 3.5% in the middle, 2.5% for heavy ones (ACSM: 2 to 10%). `over`: the sets ran 3 or more reps over the target. */
export function jumpPct(weightKg: number, over: boolean): number {
  const base = weightKg < 40 ? 0.05 : weightKg < 100 ? 0.035 : 0.025;
  return Math.min(0.1, over ? base * 2 : base);
}
/** How much lighter to start after a break: none under 3 weeks. */
export function comebackCut(daysSince: number | null | undefined): number {
  if (!daysSince || daysSince < 21) return 0;
  return daysSince >= 84 ? 0.2 : daysSince >= 42 ? 0.15 : 0.1;
}
const weeks = (d: number) => `${Math.round(d / 7)} weeks`;

export function nextTime(prev: Past[], repsMin: number, repsMax: number, units: Units, toDisplay: (kg: number | null) => number | null, equipment: string | null, earlier?: Past[][], opts: NextOptions = {}): Suggestion | null {
  const sets = prev.map((p) => ({ ...weakerSide(p), kind: p.kind })).filter((p) => p.kind !== "warmup" && p.reps && p.reps > 0);
  if (!sets.length) return null;
  const fmt = (n: number) => `${Math.round(n * 100) / 100} ${units}`;

  // holds: seconds
  if (opts.timed) {
    const top = Math.max(...sets.map((s) => s.reps!));
    if (top >= 60) return { kind: "harder", weight: null, reps: 30, text: `You held ${top} s. A harder version (or some added weight) is the next step.`, why: "Past about a minute a hold trains endurance more than strength, so a harder version is a better step than a longer hold. This 60 s mark is our own rule of thumb." };
    const target = top + (top < 30 ? 5 : 10);
    return { kind: "hold", weight: null, reps: target, text: `Last time you held ${top} s. Aim for ${target} s.`, why: "A small, steady step each session: 5 s on short holds, 10 s once you reach 30 s. Our own rule of thumb." };
  }
  if (repsMax <= 0) return null;

  const loaded = sets.filter((s) => s.weightKg != null && s.weightKg !== 0);
  // bodyweight: no weight logged, so reps and harder versions
  if (!loaded.length) {
    const reps = sets.map((s) => s.reps!);
    const topReps = Math.max(...reps), avg = reps.reduce((a, b) => a + b, 0) / reps.length;
    const cut = comebackCut(opts.daysSince);
    if (cut) { const t = Math.max(1, Math.round(topReps * (1 - cut))); return { kind: "comeback", weight: null, reps: t, text: `Back after ${weeks(opts.daysSince!)}. Start easier: about ${t} reps a set, then build back up.`, why: `Starting ${Math.round(cut * 100)}% under what you did lets the muscles and joints get used to the work again. Our own rule of thumb, not a study figure.` }; }
    if (reps.every((r) => r >= repsMax)) return { kind: "harder", weight: null, reps: repsMin, text: `You hit ${repsMax} reps on every set. Time for a harder version: a slower lowering, added weight, or a tougher variation.`, why: "At the top of the rep range the next step is more load, and with bodyweight that means a harder version." };
    if (avg < repsMin - 2) return { kind: "down", weight: null, reps: repsMin, text: `That looked hard. Aim for ${repsMin} reps a set, or use an easier version.`, why: "Sets well under the bottom of the rep range are too hard to build on." };
    const t = Math.min(repsMax, topReps + 1);
    return { kind: "stay", weight: null, reps: t, text: `Aim for ${t} reps on each set. At ${repsMax} on every set, make it harder.`, why: "Add a rep at a time until every set reaches the top of the range." };
  }

  // weighted
  const top = Math.max(...loaded.map((s) => s.weightKg!));
  if (top < 0) return null; // an assisted machine (minus weight): more weight is easier, so no automatic step
  const at = loaded.filter((s) => s.weightKg === top);
  const w = toDisplay(top) ?? 0;
  const reps = at.map((s) => s.reps!);
  const avg = reps.reduce((a, b) => a + b, 0) / reps.length;
  const small = equipment === "dumbbell" || equipment === "kettlebells" || equipment === "e-z curl bar";
  const step = units === "kg" ? (small ? 1 : 2.5) : (small ? 2.5 : 5);

  const cut = comebackCut(opts.daysSince);
  if (cut) {
    const lighter = Math.max(step, round(w * (1 - cut), step));
    return { kind: "comeback", weight: lighter, reps: repsMax, text: `Back after ${weeks(opts.daysSince!)}. Start at ${fmt(lighter)} for ${repsMax} reps (you used ${fmt(w)}), then build back up.`, why: `Starting ${Math.round(cut * 100)}% lighter after a break (10% after 3 weeks, 15% after 6, 20% after 12) lets you get back into it safely, and the weight usually returns within a few sessions. Our own rule of thumb, not a study figure.` };
  }
  if (isStalled(prev, earlier) && !reps.every((r) => r >= repsMax)) {
    const lighter = Math.max(step, round(w * 0.9, step));
    return { kind: "deload", weight: lighter, reps: repsMax, text: `No progress for 3 sessions at ${fmt(w)}. Take a lighter week: ${fmt(lighter)} for ${repsMax} reps, then build back up.`, why: "Three sessions with no gain is a common sign you need a lighter week. 10% off for one week, then build back." };
  }
  if (reps.every((r) => r >= repsMax)) {
    const wKg = units === "lb" ? w * KG_PER_LB : w;
    const over = reps.every((r) => r >= repsMax + 3);
    const pct = jumpPct(wKg, over);
    if (step > w * 0.1 + 1e-9) {
      return { kind: "stay", weight: w, reps: repsMax + 2, text: `You hit ${repsMax} reps on every set. The smallest jump (${fmt(step)}) is a big one at ${fmt(w)}, so add reps first: aim for ${repsMax + 2}.`, why: "Raising the load by more than about 10% at once is too much (ACSM: 2 to 10%), so with light weights reps come first." };
    }
    const inc = Math.max(step, round(Math.min(w * pct, w * 0.1), step));
    return { kind: "up", weight: Math.round((w + inc) * 100) / 100, reps: repsMin, text: `You hit ${repsMax} reps on every set. Try ${fmt(w + inc)} for ${repsMin}+ reps.`, why: `The jump is ${fmt(inc)} (${Math.round((inc / w) * 1000) / 10}%): the ACSM suggests 2 to 10% once you beat the target${over ? ", and the sets ran 3 or more reps over, so Charge goes bigger" : ""}. It is rounded to what the equipment comes in.` };
  }
  if (avg < repsMin - 2) {
    const lighter = Math.max(step, round(w * 0.9, step));
    return { kind: "down", weight: lighter, reps: repsMax, text: `That looked heavy. Ease off to ${fmt(lighter)} and build back up.`, why: "Sets well under the bottom of the rep range at this weight say it is too heavy for now. 10% lighter, then add reps." };
  }
  // partial hit: at least half the sets reached the top and the rest were within 2 reps
  const hit = reps.filter((r) => r >= repsMax).length;
  if (reps.length >= 2 && hit * 2 >= reps.length && reps.every((r) => r >= repsMax - 2)) {
    return { kind: "stay", weight: w, reps: repsMax, text: `${hit} of ${reps.length} sets reached ${repsMax} reps. Stay at ${fmt(w)} and get every set there, then add weight.`, why: "Close, but not every set made it. One more session at the same weight is better than adding load too soon." };
  }
  const target = Math.min(repsMax, Math.max(...reps) + 1);
  return { kind: "stay", weight: w, reps: target, text: `Stay at ${fmt(w)} and aim for ${target} reps. Add weight once every set reaches ${repsMax}.`, why: "Add a rep at a time. When every set reaches the top of the range, the weight goes up." };
}
