"use client";

import { fmtDay, todayStr } from "@/lib/body";
import { buildReview, PERIOD_DAYS, type ReviewKind } from "@/lib/review";
import type { ReviewData } from "@/lib/review-db";
import { toDisplay, type Units } from "@/lib/units";
import { dayKey } from "@/lib/weeks";
import { trendLine } from "@/lib/weight-trend";
import { useEffect, useMemo, useState } from "react";

const sgn = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");
const pct = (p: number | null) => (p == null ? "no earlier period to compare" : p === 0 ? "no change" : `${sgn(p)}${Math.abs(p)}%`);
const VERDICT = { none: "Not trained", under: "Under the range", in: "In the range", over: "Over the range" } as const;

/**
 * Your last 7 or 30 days next to the 7 or 30 before. Everything is worked out here in the browser so days follow your own time zone.
 * The muscle table shows sets, and strength change on that muscle's exercises. It does not claim to measure muscle size (see lib/review.ts).
 */
export default function ReviewPanel({ data, units }: { data: ReviewData; units: Units }) {
  const [kind, setKind] = useState<ReviewKind>("week");
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(todayStr()), []);

  const r = useMemo(() => (today ? buildReview({ ...data, kind, today, nowMs: Date.now(), done: data.done.map((d) => ({ ...d, day: dayKey(new Date(d.at)) })) }) : null), [data, kind, today]);

  const toggle = (
    <div role="group" aria-label="Review period" className="hist-nav">
      {(["week", "month"] as const).map((k) => (
        <button key={k} type="button" className="atlas-chip" aria-pressed={kind === k} data-testid={`review-${k}`} onClick={() => setKind(k)}>{k === "week" ? "Last 7 days" : "Last 30 days"}</button>
      ))}
    </div>
  );
  if (!r) return <div className="min-h-[26rem]" aria-busy="true">{toggle}<p className="mt-4 text-text-light dark:text-darkmode-text-light">Loading your review…</p></div>;

  const kg = (v: number) => `${Math.round(toDisplay(v, units) ?? 0).toLocaleString("en-US")} ${units}`;
  const next = kind === "week" ? "next week" : "next month";
  const nothing = r.sets.cur === 0;
  const trained = r.muscles.filter((m) => m.sets > 0 || m.prevSets > 0 || m.verdict === "none");

  return (
    <div data-testid="review" className="space-y-5">
      {toggle}
      <p className="text-sm text-text-light dark:text-darkmode-text-light" data-testid="review-range">{fmtDay(r.start)} to {fmtDay(r.end)}, against the {PERIOD_DAYS[kind]} days before ({fmtDay(r.prevStart)} on).</p>

      <section aria-label="Focus" className="card border-2 border-[color:var(--sk-accent)] p-4 sm:p-5" data-testid="review-focus">
        <h2 className="h6 !mb-1">One thing to focus on {next}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">{r.focus.map((f) => <li key={f}>{f}</li>)}</ul>
      </section>

      <section aria-label="Training" className="card p-4 sm:p-5" data-testid="review-training">
        <h2 className="h6 !mb-2">Training</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
          <div><dt className="text-text-light dark:text-darkmode-text-light">Workouts</dt><dd data-testid="review-sessions"><b className="text-lg">{r.sessions.cur}</b>{r.sessions.goal != null ? ` of ${r.sessions.goal} aimed for` : ""}<br /><span className="text-xs">{r.sessions.prev} before ({pct(r.sessions.pct)})</span></dd></div>
          <div><dt className="text-text-light dark:text-darkmode-text-light">Working sets</dt><dd data-testid="review-sets"><b className="text-lg">{r.sets.cur}</b><br /><span className="text-xs">{r.sets.prev} before ({pct(r.sets.pct)})</span></dd></div>
          <div><dt className="text-text-light dark:text-darkmode-text-light">Weight lifted (sets × reps × weight)</dt><dd data-testid="review-volume"><b className="text-lg">{kg(r.volumeKg.cur)}</b><br /><span className="text-xs">{kg(r.volumeKg.prev)} before ({pct(r.volumeKg.pct)})</span></dd></div>
        </dl>
        {r.plan && <p className="mt-3 text-sm" data-testid="review-plan">Your plan had {r.plan.planned} workout{r.plan.planned === 1 ? "" : "s"} in this period: {r.plan.done} done{r.plan.missed ? `, ${r.plan.missed} missed or swapped` : ""}.</p>}
        {r.records.count > 0 && (
          <p className="mt-3 text-sm" data-testid="review-records">
            <b>{r.records.count} personal record{r.records.count === 1 ? "" : "s"}</b>
            {r.records.top.length ? `: ${r.records.top.map((x) => data.names[x.ex] ?? x.ex).filter((v, i, a) => a.indexOf(v) === i).join(", ")}` : ""}.
          </p>
        )}
      </section>

      <section aria-label="Muscles" className="card p-4 sm:p-5" data-testid="review-muscles">
        <h2 className="h6 !mb-1">Muscle by muscle</h2>
        {nothing ? <p className="text-sm">No finished workouts in this period yet.</p> : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Muscle table, scrolls sideways on a small screen">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <caption className="sr-only">Hard sets and strength change for each muscle</caption>
              <thead><tr className="text-xs font-bold uppercase tracking-wide text-text-light dark:text-darkmode-text-light">
                <th scope="col" className="py-1 pr-2 font-medium">Muscle</th><th scope="col" className="py-1 pr-2 font-medium">Hard sets</th><th scope="col" className="py-1 pr-2 font-medium">A week</th><th scope="col" className="py-1 pr-2 font-medium">Against the goal</th><th scope="col" className="py-1 font-medium">Strength</th>
              </tr></thead>
              <tbody>
                {trained.map((m) => (
                  <tr key={m.group} className="border-t border-border dark:border-darkmode-border" data-testid="review-muscle" data-group={m.group}>
                    <th scope="row" className="py-1.5 pr-2 font-semibold">{m.label}</th>
                    <td className="py-1.5 pr-2">{m.sets}{(m.sets > 0 || m.prevSets > 0) && <span className="text-xs text-text-light dark:text-darkmode-text-light"> ({m.setsPct == null ? "new" : pct(m.setsPct)})</span>}</td>
                    <td className="py-1.5 pr-2">{m.perWeek}</td>
                    <td className="py-1.5 pr-2">{m.verdict ? VERDICT[m.verdict] : "—"}</td>
                    <td className="py-1.5" data-testid="review-strength">{m.strengthPct == null ? "—" : <>{pct(m.strengthPct)}<span className="text-xs text-text-light dark:text-darkmode-text-light"> ({m.strengthN} lift{m.strengthN === 1 ? "" : "s"})</span></>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-text-light dark:text-darkmode-text-light" data-testid="review-muscle-note">
          Hard sets are finished working sets on exercises built for the muscle. The goal range is {data.weeklySets[0]} to {data.weeklySets[1]} a week. Strength is the change in your best estimated one-rep max on that muscle&apos;s exercises, against the period before (the middle value when there are several, and only lifts done in both periods).
          {" "}<b>This shows strength and training volume. It is not a measure of muscle size</b>, and a change of a few percent can be a good or a bad day.
        </p>
      </section>

      {kind === "month" && (
        <section aria-label="Tape measurements" className="card p-4 sm:p-5" data-testid="review-measures">
          <h2 className="h6 !mb-1">Tape measurements</h2>
          {r.measures.length ? (
            <>
              <ul className="space-y-1 text-sm">
                {r.measures.map((m) => <li key={m.key} data-testid="review-measure" data-key={m.key}><b>{m.label}</b>: {m.from} → {m.to} cm ({sgn(m.diff)}{Math.abs(m.diff)} cm, {sgn(m.pct)}{Math.abs(m.pct)}%)</li>)}
              </ul>
              <p className="mt-2 text-xs text-text-light dark:text-darkmode-text-light">Newest reading this month against the newest the month before. A tape can be off by about a centimetre, so a change under 1% is likely noise. Waist, hips and neck are not muscles: a smaller waist is not muscle loss.</p>
            </>
          ) : <p className="text-sm" data-testid="review-measures-empty">{r.measuresNote}</p>}
        </section>
      )}

      <section aria-label="Body, food and sleep" className="card p-4 sm:p-5" data-testid="review-body">
        <h2 className="h6 !mb-2">Weight, food and sleep</h2>
        <ul className="space-y-1 text-sm">
          <li data-testid="review-weight">{r.weight.trend.state === "none" ? "No morning weigh-ins in this period." : trendLine(r.weight.trend, units)}</li>
          <li data-testid="review-food">{r.food.days ? `Food: you logged ${r.food.days} day${r.food.days === 1 ? "" : "s"}, averaging ${r.food.kcal} kcal and ${r.food.protein} g protein${r.food.target ? ` (target ${r.food.target.kcal} kcal, ${r.food.target.protein} g)` : ""}.` : "Food: nothing logged in this period."}</li>
          <li data-testid="review-sleep">{r.sleep.nights ? `Sleep: ${r.sleep.nights} night${r.sleep.nights === 1 ? "" : "s"} logged, averaging ${r.sleep.avg} hours.` : "Sleep: nothing logged in this period."}</li>
        </ul>
      </section>
      <p className="text-xs text-text-light dark:text-darkmode-text-light">General guidance from your own logs, not medical advice.</p>
    </div>
  );
}
