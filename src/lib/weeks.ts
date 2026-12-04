// Calendar and weekly-total helpers. Safe in the browser: no database in here.
// Weeks start on Monday, and everything uses the viewer's own time zone (the local Date methods), so a workout at 11 pm lands on the day it happened for that person.

const pad = (n: number) => String(n).padStart(2, "0");
/** "2026-11-24" in the viewer's own time zone. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** Midnight on the Monday of the week the date is in. */
export const weekStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));

/** How many weeks in a row have at least one workout, counting back from this week. A week that has not had a workout yet does not break the streak until it is over: then counting starts from last week. */
export function weeksInARow(times: number[], now: Date): number {
  const weeks = new Set(times.map((t) => dayKey(weekStart(new Date(t)))));
  let cur = weekStart(now);
  if (!weeks.has(dayKey(cur))) cur = addDays(cur, -7);
  let n = 0;
  while (weeks.has(dayKey(cur))) { n++; cur = addDays(cur, -7); }
  return n;
}

export type Totals = { workouts: number; sets: number; volumeKg: number };
/** The last `count` weeks, oldest first; the last one is the week of `now`. */
export function weeklyTotals(items: { at: number; sets: number; volumeKg: number }[], now: Date, count = 12): (Totals & { start: Date })[] {
  const last = weekStart(now);
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(last, -7 * (count - 1 - i));
    const from = start.getTime(), to = addDays(start, 7).getTime();
    const inside = items.filter((w) => w.at >= from && w.at < to);
    return { start, workouts: inside.length, sets: inside.reduce((a, w) => a + w.sets, 0), volumeKg: inside.reduce((a, w) => a + w.volumeKg, 0) };
  });
}

/** One month as rows of seven days, Monday first. `null` marks the empty cells before the 1st and after the last day. `m` is 0 for January. */
export function monthCells(y: number, m: number): (number | null)[][] {
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
}
