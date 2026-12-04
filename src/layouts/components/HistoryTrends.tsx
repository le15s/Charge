"use client";

import type { WorkoutSummary } from "@/lib/progress-db";
import { toDisplay, type Units } from "@/lib/units";
import { weeklyTotals } from "@/lib/weeks";
import { useEffect, useMemo, useState } from "react";

type Metric = "volume" | "sets" | "workouts";
const METRICS: [Metric, string][] = [["volume", "Weight lifted"], ["sets", "Sets"], ["workouts", "Workouts"]];
const WEEKS = 12;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** The last 12 weeks, one bar per week. Weeks start on Monday and are worked out in your own time zone, so this waits for the browser before it draws. */
export default function HistoryTrends({ workouts, units }: { workouts: WorkoutSummary[]; units: Units }) {
  const [now, setNow] = useState<Date | null>(null);
  const [metric, setMetric] = useState<Metric>("volume");
  useEffect(() => { setNow(new Date()); }, []);
  const weeks = useMemo(() => (now ? weeklyTotals(workouts, now, WEEKS) : []), [workouts, now]);

  if (!now) return <div className="min-h-[26rem]" aria-busy="true"><p className="text-text-light dark:text-darkmode-text-light">Loading your weekly totals…</p></div>;

  const disp = (kg: number) => Math.round(toDisplay(kg, units) ?? 0);
  const value = (w: (typeof weeks)[number]) => (metric === "volume" ? disp(w.volumeKg) : metric === "sets" ? w.sets : w.workouts);
  const text = (w: (typeof weeks)[number]) => (metric === "volume" ? `${disp(w.volumeKg).toLocaleString("en-US")} ${units}` : metric === "sets" ? plural(w.sets, "set") : plural(w.workouts, "workout"));
  const max = Math.max(1, ...weeks.map(value));
  const total = weeks.reduce((a, w) => ({ workouts: a.workouts + w.workouts, sets: a.sets + w.sets, kg: a.kg + w.volumeKg }), { workouts: 0, sets: 0, kg: 0 });
  const active = weeks.filter((w) => w.workouts > 0).length;
  const label = (d: Date) => d.toLocaleDateString("en-US", { day: "numeric", month: "short" });

  return (
    <div data-testid="trends">
      <div role="group" aria-label="What to total" className="mb-5 flex flex-wrap gap-2">
        {METRICS.map(([k, l]) => <button key={k} type="button" className="atlas-chip" aria-pressed={metric === k} onClick={() => setMetric(k)}>{l}</button>)}
      </div>
      <p className="mb-4 text-text-light dark:text-darkmode-text-light" data-testid="trend-summary">
        Last {WEEKS} weeks: {plural(total.workouts, "workout")} · {plural(total.sets, "set")} · {disp(total.kg).toLocaleString("en-US")} {units} lifted. You trained in {active} of {WEEKS} weeks.
      </p>
      <ol className="trend-list" aria-label={`${METRICS.find((m) => m[0] === metric)![1]} per week, oldest first`}>
        {weeks.map((w, i) => (
          <li key={w.start.getTime()} data-testid="trend-row" data-week={`${w.start.getFullYear()}-${w.start.getMonth() + 1}-${w.start.getDate()}`}>
            <span>{i === WEEKS - 1 ? "This week" : <><span className="sr-only">Week of </span>{label(w.start)}</>}</span>
            <span className="trend-bar" aria-hidden><i style={{ width: `${(100 * value(w)) / max}%` }} /></span>
            <span className="trend-value">{text(w)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-text-light dark:text-darkmode-text-light">Only finished workouts count. Warm-up and skipped sets are left out of sets and weight lifted. Weeks start on Monday.</p>
    </div>
  );
}
