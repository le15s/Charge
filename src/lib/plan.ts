// Client-safe. The planned-workouts calendar: what a plan item is, whether it was done, and how a plan is filled from the rotation.
// Days are plain "YYYY-MM-DD" strings in the person's own time zone (the browser decides what "today" is), so nothing here depends on the server clock.

export type PlanKind = "workout" | "rest";
export type PlanItem = { id: string; day: string; kind: PlanKind; routineId: string | null; label: string; seriesId: string | null };
/** A workout that was actually done (day is the person's local day). */
export type DoneWorkout = { day: string; routineId: string | null; name: string };
export type PlanStatus = "done" | "swapped" | "missed" | "today" | "upcoming" | "rest";

const MS = 86_400_000;
export const dayNum = (d: string) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / MS);
export const addDaysStr = (d: string, n: number) => new Date((dayNum(d) + n) * MS).toISOString().slice(0, 10);
/** 0 = Monday ... 6 = Sunday */
export const weekdayOf = (d: string) => (new Date(dayNum(d) * MS).getUTCDay() + 6) % 7;
export const mondayOf = (d: string) => addDaysStr(d, -weekdayOf(d));
export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(dayNum(s) * MS).toISOString().slice(0, 10) === s;

/** What happened to a plan item. A rest item is always "rest". A workout item is done when the same routine was trained that day, "swapped" when something else was trained instead. */
export function statusOf(item: PlanItem, today: string, done: DoneWorkout[]): PlanStatus {
  if (item.kind === "rest") return "rest";
  const that = done.filter((w) => w.day === item.day);
  if (that.some((w) => (item.routineId && w.routineId === item.routineId) || (!item.routineId && w.name === item.label))) return "done";
  if (that.length) return "swapped";
  if (item.day < today) return "missed";
  return item.day === today ? "today" : "upcoming";
}

export const STATUS_TEXT: Record<PlanStatus, string> = { done: "Done", swapped: "Trained something else", missed: "Missed", today: "Today", upcoming: "Planned", rest: "Rest day" };
export const STATUS_MARK: Record<PlanStatus, string> = { done: "✓", swapped: "~", missed: "×", today: "•", upcoming: "○", rest: "–" };

export type WeekSummary = { planned: number; done: number; missed: number; left: number };
/** The week (Monday to Sunday) that holds `day`: how many planned workouts, how many were done (or swapped for another), missed, still to come. */
export function weekSummary(items: PlanItem[], done: DoneWorkout[], day: string, today: string): WeekSummary {
  const from = mondayOf(day), to = addDaysStr(from, 6);
  const w = items.filter((i) => i.kind === "workout" && i.day >= from && i.day <= to);
  const st = w.map((i) => statusOf(i, today, done));
  return { planned: w.length, done: st.filter((s) => s === "done" || s === "swapped").length, missed: st.filter((s) => s === "missed").length, left: st.filter((s) => s === "today" || s === "upcoming").length };
}

/** Training days (Monday = 0) for a number of days a week, spread so there is rest in between where possible. */
export const WEEKDAY_PATTERN: Record<number, number[]> = { 1: [2], 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 3, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
export const patternFor = (perWeek: number | null | undefined) => WEEKDAY_PATTERN[Math.max(1, Math.min(6, Math.round(perWeek || 3)))];

export const MAX_PER_DAY = 3;
export const MAX_FUTURE_ITEMS = 400;

/**
 * Plan the next `weeks` weeks from the rotation: the person's training weekdays, in order, each getting the next routine of the rotation (starting at `startPos`,
 * wrapping round). Days that already have a workout planned are left alone and do not use up a routine. Starts on `startDay` (today or later).
 */
export function fillPlan(o: { startDay: string; weeks: number; perWeek: number | null | undefined; rotation: { id: string; name: string }[]; startPos: number; busy: Set<string> }): { day: string; routineId: string; label: string }[] {
  const { rotation } = o;
  if (!rotation.length) return [];
  const pat = patternFor(o.perWeek);
  const out: { day: string; routineId: string; label: string }[] = [];
  let pos = ((o.startPos % rotation.length) + rotation.length) % rotation.length;
  const last = addDaysStr(o.startDay, o.weeks * 7 - 1);
  for (let d = o.startDay; d <= last; d = addDaysStr(d, 1)) {
    if (!pat.includes(weekdayOf(d)) || o.busy.has(d)) continue;
    const r = rotation[pos % rotation.length]; pos++;
    out.push({ day: d, routineId: r.id, label: r.name });
  }
  return out;
}

/** The days a repeating item covers: the day itself, then the same weekday for `weeks` more weeks. */
export const repeatDays = (day: string, weeks: number) => Array.from({ length: Math.max(0, Math.min(12, Math.floor(weeks))) + 1 }, (_, k) => addDaysStr(day, 7 * k));
