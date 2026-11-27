/* Sharing: what a shared workout, plan or week of meals contains, and the checks on it (server side).
   Everything that comes out of the database or from a person is checked here before it is shown or saved: unknown exercises and recipes are dropped, numbers are held
   to sensible ranges, text loses < > and control characters. Only exercise ids, sets, reps and rest are shared: never weights, history, body data or your email. */
import { EXERCISE_BY_ID } from "@/lib/exercises";
import { RECIPE_BY_ID } from "@/lib/recipes";
import type { ShareKind } from "@/lib/share-ui";
import { looksOneSided } from "@/lib/sides";

/** restSeconds null = "your usual rest" (the app picks it for the person who saves it), the same as in a workout you made yourself. */
export type SharedExercise = { exerciseId: string; sets: number; repsMin: number; repsMax: number; restSeconds: number | null; linkNext?: boolean; perSide?: boolean };
export type SharedWorkout = { name: string; exercises: SharedExercise[] };
export type MealSlot = "b" | "l" | "d" | "s";
export type SharedDay = { d: number; items: { m: MealSlot; r: string; s: number }[] };
export type SharePayload =
  | { v: 1; kind: "workout"; workouts: [SharedWorkout] }
  | { v: 1; kind: "plan"; workouts: SharedWorkout[]; order: number[] }
  | { v: 1; kind: "meals"; days: SharedDay[]; skipped: number };

/** Limits (the same as what saving a workout accepts). */
export const MAX_PLAN_WORKOUTS = 8;
export const MAX_EXERCISES = 20;
const MAX_ORDER = 16;
const MEAL_SLOTS: readonly MealSlot[] = ["b", "l", "d", "s"];
const MEAL_NAME: Record<MealSlot, string> = { b: "Breakfast", l: "Lunch", d: "Dinner", s: "Snacks" };
const DAY_NAME = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Plain text only: no < >, no control characters, one space between words, at most `max` characters. */
export function cleanText(v: unknown, max: number, fallback = ""): string {
  if (typeof v !== "string") return fallback;
  // eslint-disable-next-line no-control-regex
  const t = v.replace(/[<>\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
  return t || fallback;
}
const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);

function cleanWorkout(w: unknown): SharedWorkout | null {
  if (!w || typeof w !== "object") return null;
  const o = w as { name?: unknown; exercises?: unknown };
  if (!Array.isArray(o.exercises)) return null;
  const exercises = o.exercises.slice(0, MAX_EXERCISES).flatMap((e): SharedExercise[] => {
    if (!e || typeof e !== "object") return [];
    const x = e as Record<string, unknown>;
    if (typeof x.exerciseId !== "string" || !EXERCISE_BY_ID[x.exerciseId]) return [];
    const a = int(x.repsMin, 1, 200, 8), b = int(x.repsMax, 1, 200, 12);
    const rest = x.restSeconds === null ? null : int(x.restSeconds, 10, 900, 90);
    // "each side separately" only makes sense for one arm or one leg at a time (the same rule as when swapping an exercise)
    const perSide = x.perSide === true && looksOneSided(EXERCISE_BY_ID[x.exerciseId].name);
    return [{ exerciseId: x.exerciseId, sets: int(x.sets, 1, 15, 3), repsMin: Math.min(a, b), repsMax: Math.max(a, b), restSeconds: rest, ...(x.linkNext === true ? { linkNext: true } : {}), ...(perSide ? { perSide: true } : {}) }];
  });
  if (!exercises.length) return null;
  const last = exercises[exercises.length - 1];
  if (last.linkNext) delete last.linkNext; // nothing after the last exercise to link to
  return { name: cleanText(o.name, 80, "Shared workout"), exercises };
}

export function cleanPayload(raw: unknown): SharePayload | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  if (p.kind === "workout" || p.kind === "plan") {
    if (!Array.isArray(p.workouts)) return null;
    const src = p.workouts.slice(0, MAX_PLAN_WORKOUTS);
    const kept: SharedWorkout[] = [];
    const remap = new Map<number, number>(); // position in the share -> position after dropping empty ones
    src.forEach((w, i) => { const c = cleanWorkout(w); if (c) { remap.set(i, kept.length); kept.push(c); } });
    if (!kept.length) return null;
    if (p.kind === "workout") return { v: 1, kind: "workout", workouts: [kept[0]] };
    if (kept.length < 2) return { v: 1, kind: "workout", workouts: [kept[0]] };
    const wanted = Array.isArray(p.order) ? p.order.slice(0, MAX_ORDER) : [];
    let order = wanted.flatMap((i) => (typeof i === "number" && Number.isInteger(i) && remap.has(i) ? [remap.get(i)!] : []));
    if (!order.length) order = kept.map((_, i) => i);
    // every workout must appear, so nothing in the plan is unreachable
    kept.forEach((_, i) => { if (!order.includes(i) && order.length < MAX_ORDER) order.push(i); });
    return { v: 1, kind: "plan", workouts: kept, order };
  }
  if (p.kind === "meals") {
    if (!Array.isArray(p.days)) return null;
    const days: SharedDay[] = [];
    for (const d of p.days.slice(0, 7)) {
      if (!d || typeof d !== "object") continue;
      const o = d as { d?: unknown; items?: unknown };
      const day = typeof o.d === "number" && Number.isInteger(o.d) && o.d >= 0 && o.d <= 6 ? o.d : -1; // a day outside Monday-Sunday is dropped, not moved
      if (day < 0 || !Array.isArray(o.items) || days.some((x) => x.d === day)) continue;
      const seen = new Set<string>();
      const items = o.items.slice(0, 12).flatMap((it): SharedDay["items"] => {
        if (!it || typeof it !== "object") return [];
        const x = it as { m?: unknown; r?: unknown; s?: unknown };
        if (!MEAL_SLOTS.includes(x.m as MealSlot) || typeof x.r !== "string" || !RECIPE_BY_ID.has(x.r)) return [];
        const key = `${x.m}:${x.r}`;
        if (seen.has(key)) return [];
        seen.add(key);
        return [{ m: x.m as MealSlot, r: x.r, s: int(x.s, 1, 24, 1) }];
      });
      if (items.length) days.push({ d: day, items });
    }
    if (!days.length) return null;
    return { v: 1, kind: "meals", days: days.sort((a, b) => a.d - b.d), skipped: int(p.skipped, 0, 100, 0) };
  }
  return null;
}

/** Reads the JSON text stored in the database. Null when it is damaged, so nothing broken is ever shown. */
export function parsePayload(json: string): SharePayload | null {
  try { return cleanPayload(JSON.parse(json)); } catch { return null; }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One line about what is inside: "6 exercises · 18 sets". */
export function summaryLine(p: SharePayload): string {
  if (p.kind === "meals") return `${plural(p.days.length, "day")} · ${plural(p.days.reduce((a, d) => a + d.items.length, 0), "meal")}`;
  const ex = p.workouts.reduce((a, w) => a + w.exercises.length, 0);
  if (p.kind === "workout") return `${plural(ex, "exercise")} · ${plural(p.workouts[0].exercises.reduce((a, e) => a + e.sets, 0), "set")}`;
  return `${plural(p.workouts.length, "workout")} · ${plural(ex, "exercise")}`;
}

export const titleFallback = (p: SharePayload) => (p.kind === "workout" ? p.workouts[0].name : p.kind === "plan" ? "My training plan" : "My week of meals");

export type ViewWorkout = { name: string; items: { name: string; line: string; tags: string[] }[] };
export type ShareView =
  | { kind: "workout" | "plan"; workouts: ViewWorkout[]; order: string[] }
  | { kind: "meals"; days: { day: string; items: { meal: string; name: string; servings: number }[] }[]; skipped: number };

/** What the share page shows (names instead of ids). */
export function viewOf(p: SharePayload): ShareView {
  if (p.kind === "meals") {
    return { kind: "meals", skipped: p.skipped, days: p.days.map((d) => ({ day: DAY_NAME[d.d], items: d.items.map((i) => ({ meal: MEAL_NAME[i.m], name: RECIPE_BY_ID.get(i.r)?.name ?? "Recipe", servings: i.s })) })) };
  }
  const workouts = p.workouts.map((w) => ({
    name: w.name,
    items: w.exercises.map((e) => ({
      name: EXERCISE_BY_ID[e.exerciseId]?.name ?? "Exercise",
      // the first exercise of a superset goes straight on to the next one, so it has no rest of its own to show
      line: `${e.sets} × ${e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin}–${e.repsMax}`}${e.linkNext ? "" : e.restSeconds != null ? ` · rest ${e.restSeconds} s` : " · your usual rest"}`,
      tags: [...(e.perSide ? ["Each side"] : []), ...(e.linkNext ? ["Superset with the next one"] : [])],
    })),
  }));
  return { kind: p.kind, workouts, order: p.kind === "plan" ? p.order.map((i) => p.workouts[i].name) : [] };
}
