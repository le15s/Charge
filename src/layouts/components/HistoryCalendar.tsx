"use client";

import type { WorkoutSummary } from "@/lib/progress-db";
import { toDisplay, type Units } from "@/lib/units";
import { dayKey, monthCells, weeksInARow } from "@/lib/weeks";
import { useEffect, useMemo, useState } from "react";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_BACK = 24; // months of history the page loads (see history/page.tsx)
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** A month of workouts: a filled day is a day you trained. Days are worked out in your own time zone, so this waits for the browser before it draws. */
export default function HistoryCalendar({ workouts, units }: { workouts: WorkoutSummary[]; units: Units }) {
  const [now, setNow] = useState<Date | null>(null);
  const [ym, setYm] = useState<{ y: number; m: number } | null>(null);
  useEffect(() => { const d = new Date(); setNow(d); setYm({ y: d.getFullYear(), m: d.getMonth() }); }, []);

  const byDay = useMemo(() => {
    const out = new Map<string, WorkoutSummary[]>();
    for (const w of workouts) { const k = dayKey(new Date(w.at)); out.set(k, [...(out.get(k) ?? []), w]); }
    return out;
  }, [workouts]);
  const streak = useMemo(() => (now ? weeksInARow(workouts.map((w) => w.at), now) : 0), [workouts, now]);

  if (!ym || !now) return <div className="min-h-[26rem]" aria-busy="true"><p className="text-text-light dark:text-darkmode-text-light">Loading your calendar…</p></div>;

  const here = now.getFullYear() * 12 + now.getMonth(), shown = ym.y * 12 + ym.m;
  const go = (by: number) => { const t = ym.y * 12 + ym.m + by; setYm({ y: Math.floor(t / 12), m: t % 12 }); };
  const rows = monthCells(ym.y, ym.m);
  const today = dayKey(now);
  const inMonth = workouts.filter((w) => { const d = new Date(w.at); return d.getFullYear() === ym.y && d.getMonth() === ym.m; });
  const sets = inMonth.reduce((a, w) => a + w.sets, 0);
  const kg = inMonth.reduce((a, w) => a + w.volumeKg, 0);
  const lifted = `${Math.round(toDisplay(kg, units) ?? 0).toLocaleString("en-US")} ${units}`;
  const title = `${MONTHS[ym.m]} ${ym.y}`;

  return (
    <div data-testid="calendar">
      <div className="cal-head">
        <h2 className="h4" aria-live="polite" data-testid="cal-title">{title}</h2>
        <div className="flex gap-2">
          <button type="button" className="cal-step" onClick={() => go(-1)} disabled={here - shown >= MAX_BACK} aria-label="Previous month">←</button>
          <button type="button" className="cal-step" onClick={() => go(1)} disabled={shown >= here} aria-label="Next month">→</button>
        </div>
      </div>
      <p className="mb-4 text-text-light dark:text-darkmode-text-light" data-testid="cal-summary">
        {inMonth.length ? `${plural(inMonth.length, "workout")} · ${plural(sets, "set")} · ${lifted} lifted` : "No workouts this month."}
      </p>

      <table className="cal">
        <caption className="sr-only">Workouts in {title}. A filled day is a day you trained.</caption>
        <thead><tr>{WEEKDAYS.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((d, c) => {
                if (d == null) return <td key={c} className="is-out" aria-hidden />;
                const key = `${ym.y}-${String(ym.m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                const list = byDay.get(key) ?? [];
                return (
                  <td key={c} className={`${list.length ? "is-trained" : ""} ${key === today ? "is-today" : ""}`} aria-current={key === today ? "date" : undefined} data-day={key} data-n={list.length}>
                    <span className="cal-num">{d}</span>
                    {list.length > 0 && <span className="sr-only">, {plural(list.length, "workout")}</span>}
                    {list.length > 1 && <span className="cal-n" aria-hidden>×{list.length}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-text-light dark:text-darkmode-text-light">Filled day: you trained. Underlined number: today. Weeks start on Monday.</p>
      <p className="mt-4 font-semibold" data-testid="streak">
        {streak > 0 ? `${plural(streak, "week")} in a row with at least one workout.` : "No streak right now. A workout this week or last week starts one."}
      </p>

      {inMonth.length > 0 && (
        <section className="mt-8" aria-labelledby="cal-list-h">
          <h3 id="cal-list-h" className="h5 mb-3">Workouts in {MONTHS[ym.m]}</h3>
          <ol className="rec-list" data-testid="cal-list">
            {inMonth.map((w) => {
              const d = new Date(w.at);
              return (
                <li key={w.id}>
                  <span className="font-semibold text-text-dark dark:text-darkmode-text-dark">{d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" })}</span>
                  {" · "}{w.name}
                  <span className="rec-was"> · {w.minutes != null ? `${w.minutes} min · ` : ""}{plural(w.sets, "set")} · {Math.round(toDisplay(w.volumeKg, units) ?? 0).toLocaleString("en-US")} {units} lifted</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
