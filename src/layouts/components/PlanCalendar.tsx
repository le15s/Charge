"use client";

import { addPlan, fillFromRotation, movePlan, removePlan } from "@/app/actions/plan";
import { patternFor, statusOf, STATUS_MARK, STATUS_TEXT, weekSummary, type DoneWorkout, type PlanItem } from "@/lib/plan";
import { dayKey, monthCells } from "@/lib/weeks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MAX_BACK = 6, MAX_AHEAD = 12; // months you can page to
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const nice = (day: string) => new Date(day + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" });
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

type Routine = { id: string; name: string };
type Props = { items: PlanItem[]; routines: Routine[]; done: { at: number; routineId: string | null; name: string }[]; perWeek: number | null; hasRotation: boolean };

/** A month of planned workouts. Days are worked out in your own time zone, so it waits for the browser before drawing. */
export default function PlanCalendar({ items, routines, done, perWeek, hasRotation }: Props) {
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);
  const [ym, setYm] = useState<{ y: number; m: number } | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const [pick, setPick] = useState("");
  const [repeat, setRepeat] = useState(0);
  const [weeks, setWeeks] = useState(4);
  const [moveTo, setMoveTo] = useState<Record<string, string>>({});
  useEffect(() => { const d = new Date(); setNow(d); setYm({ y: d.getFullYear(), m: d.getMonth() }); setSel(dayKey(d)); }, []);

  const doneDays = useMemo<DoneWorkout[]>(() => done.map((w) => ({ day: dayKey(new Date(w.at)), routineId: w.routineId, name: w.name })), [done]);
  const byDay = useMemo(() => { const m = new Map<string, PlanItem[]>(); for (const i of items) m.set(i.day, [...(m.get(i.day) ?? []), i]); return m; }, [items]);

  if (!now || !ym || !sel) return <div className="min-h-[26rem]" aria-busy="true"><p className="text-text-light dark:text-darkmode-text-light">Loading your plan…</p></div>;

  const today = dayKey(now);
  const here = now.getFullYear() * 12 + now.getMonth(), shown = ym.y * 12 + ym.m;
  const go = (by: number) => { const t = shown + by; setYm({ y: Math.floor(t / 12), m: t % 12 }); };
  const rows = monthCells(ym.y, ym.m);
  const title = `${MONTHS[ym.m]} ${ym.y}`;
  const dayItems = byDay.get(sel) ?? [];
  const past = sel < today;
  const wk = weekSummary(items, doneDays, sel, today);
  const flash = (t: string) => { setMsg(t); };
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) => start(async () => { const r = await fn(); if (!r.ok) return flash(r.error ?? "That did not work."); flash(ok); router.refresh(); });
  const choose = pick || routines[0]?.id || "rest";
  const trainDays = patternFor(perWeek).map((d) => LONG_DAYS[d].slice(0, 3)).join(", ");

  const add = () => run(() => addPlan(choose === "rest" ? { day: sel, kind: "rest", repeatWeeks: repeat } : { day: sel, kind: "workout", routineId: choose, repeatWeeks: repeat }), repeat ? `Added, and repeated for ${plural(repeat, "more week")}.` : "Added.");

  return (
    <div data-testid="plan">
      <div className="cal-head">
        <h2 className="h4" aria-live="polite" data-testid="plan-title">{title}</h2>
        <div className="flex gap-2">
          <button type="button" className="cal-step" onClick={() => { setYm({ y: now.getFullYear(), m: now.getMonth() }); setSel(today); }} aria-label="Go to today">Today</button>
          <button type="button" className="cal-step" onClick={() => go(-1)} disabled={here - shown >= MAX_BACK} aria-label="Previous month">←</button>
          <button type="button" className="cal-step" onClick={() => go(1)} disabled={shown - here >= MAX_AHEAD} aria-label="Next month">→</button>
        </div>
      </div>
      <p className="mb-4 text-text-light dark:text-darkmode-text-light" data-testid="plan-week">
        {wk.planned ? `Week of ${nice(sel).split(",")[1]?.trim() ?? ""}: ${wk.done} of ${plural(wk.planned, "planned workout")} done${wk.left ? `, ${wk.left} to come` : ""}${wk.missed ? `, ${wk.missed} missed` : ""}.` : "Nothing planned in the week you picked."}
      </p>

      <table className="cal plan-cal">
        <caption className="sr-only">Planned workouts in {title}. Pick a day to see or change its plan.</caption>
        <thead><tr>{WEEKDAYS.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((d, c) => {
                if (d == null) return <td key={c} className="is-out" aria-hidden />;
                const key = keyOf(ym.y, ym.m, d);
                const list = byDay.get(key) ?? [];
                const trained = doneDays.some((w) => w.day === key);
                const sts = list.map((i) => statusOf(i, today, doneDays));
                const label = `${nice(key)}${list.length ? ": " + list.map((i, k) => `${i.label}, ${STATUS_TEXT[sts[k]].toLowerCase()}`).join("; ") : trained ? ": you trained" : ""}`;
                return (
                  <td key={c} className={`${key === today ? "is-today" : ""} ${key === sel ? "is-sel" : ""}`} data-day={key} data-n={list.length}>
                    <button type="button" className="plan-cell" aria-pressed={key === sel} aria-label={label} onClick={() => setSel(key)}>
                      <span className="cal-num">{d}</span>
                      {list.slice(0, 2).map((i, k) => <span key={i.id} className="plan-chip" data-state={sts[k]} aria-hidden>{STATUS_MARK[sts[k]]} {i.kind === "rest" ? "Rest" : i.label}</span>)}
                      {list.length > 2 && <span className="plan-chip" aria-hidden>+{list.length - 2}</span>}
                      {!list.length && trained && <span className="plan-chip" data-state="done" aria-hidden>✓</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-text-light dark:text-darkmode-text-light">✓ done · ○ planned · • today · × missed · ~ trained something else · – rest day. Underlined number: today. Weeks start on Monday.</p>

      <section className="card mt-6 p-4 sm:p-5" aria-labelledby="plan-day-h" data-testid="plan-day">
        <h3 id="plan-day-h" className="h5 mb-3">{nice(sel)}{sel === today ? " (today)" : ""}</h3>
        {dayItems.length === 0 && <p className="text-sm text-text-light dark:text-darkmode-text-light" data-testid="plan-empty">Nothing planned{past ? "" : " yet. A day with nothing planned is a rest day."}</p>}
        <ul className="space-y-3">
          {dayItems.map((i) => {
            const st = statusOf(i, today, doneDays);
            return (
              <li key={i.id} className="border border-border p-3 dark:border-darkmode-border" data-testid="plan-item" data-state={st}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold"><span aria-hidden>{STATUS_MARK[st]} </span>{i.kind === "rest" ? "Rest day" : i.label} <span className="font-normal text-text-light dark:text-darkmode-text-light">· {STATUS_TEXT[st]}</span></p>
                  <div className="flex flex-wrap gap-2">
                    {i.kind === "workout" && i.routineId && routines.some((r) => r.id === i.routineId) && st !== "done" && <Link href={`/workouts/${i.routineId}`} className="btn btn-primary btn-sm">Open to start</Link>}
                    <button type="button" className="btn btn-outline-primary btn-sm" disabled={pending} onClick={() => run(() => removePlan(i.id, "one"), "Removed.")}>Remove</button>
                    {i.seriesId && <button type="button" className="btn btn-outline-primary btn-sm" disabled={pending} onClick={() => run(() => removePlan(i.id, "later"), "Removed this and the later weeks.")}>Remove this and later weeks</button>}
                  </div>
                </div>
                {st !== "done" && st !== "swapped" && sel >= today && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label htmlFor={`mv-${i.id}`} className="text-sm">Move to</label>
                    <input id={`mv-${i.id}`} type="date" min={today} className="form-input !w-auto !py-1.5" value={moveTo[i.id] ?? ""} onChange={(e) => setMoveTo((m) => ({ ...m, [i.id]: e.target.value }))} />
                    <button type="button" className="btn btn-outline-primary btn-sm" disabled={pending || !moveTo[i.id]} onClick={() => run(() => movePlan(i.id, moveTo[i.id]), "Moved.")}>Move</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {past ? <p className="mt-4 text-sm text-text-light dark:text-darkmode-text-light">Days that are over cannot be planned. What you trained shows as done.</p> : (
          <form className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); add(); }} aria-label="Add a plan">
            <div>
              <label htmlFor="plan-what" className="form-label">Plan</label>
              <select id="plan-what" className="form-input" value={choose} onChange={(e) => setPick(e.target.value)}>
                {routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                <option value="rest">Rest day</option>
              </select>
            </div>
            <div>
              <label htmlFor="plan-repeat" className="form-label">Repeat</label>
              <select id="plan-repeat" className="form-input" value={repeat} onChange={(e) => setRepeat(parseInt(e.target.value))}>
                <option value={0}>Just this day</option>
                <option value={3}>Every {LONG_DAYS[(new Date(sel + "T12:00:00").getDay() + 6) % 7]} for 4 weeks</option>
                <option value={7}>Every {LONG_DAYS[(new Date(sel + "T12:00:00").getDay() + 6) % 7]} for 8 weeks</option>
                <option value={11}>Every {LONG_DAYS[(new Date(sel + "T12:00:00").getDay() + 6) % 7]} for 12 weeks</option>
              </select>
            </div>
            <button className="btn btn-primary" disabled={pending}>Add to this day</button>
          </form>
        )}
        {!routines.length && !past && <p className="mt-2 text-sm">You have no saved workouts yet. <Link href="/workouts" className="underline">Create one</Link>, or plan a rest day.</p>}
        {msg && <p role="status" className="mt-3 text-sm" data-testid="plan-msg">{msg}</p>}
      </section>

      <section className="card mt-6 p-4 sm:p-5" aria-labelledby="plan-fill-h" data-testid="plan-fill">
        <h3 id="plan-fill-h" className="h5 mb-1">Plan my weeks for me</h3>
        <p className="mb-3 text-sm text-text-light dark:text-darkmode-text-light">
          {routines.length ? `Puts your workouts on ${perWeek ? plural(perWeek, "day") : "3 days"} a week (${trainDays}), in the order of your ${hasRotation ? "rotation" : "workouts"}. Days that already have a plan are kept. You can move anything afterwards.` : "Create a workout first, then Charge can plan it for you."}
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="plan-weeks" className="form-label">For the next</label>
            <select id="plan-weeks" className="form-input" value={weeks} onChange={(e) => setWeeks(parseInt(e.target.value))}>
              <option value={2}>2 weeks</option><option value={4}>4 weeks</option><option value={8}>8 weeks</option>
            </select>
          </div>
          <button type="button" className="btn btn-outline-primary" disabled={pending || !routines.length} onClick={() => run(() => fillFromRotation({ startDay: today, weeks }), `Planned the next ${plural(weeks, "week")}.`)}>Fill my plan</button>
        </div>
      </section>
    </div>
  );
}
