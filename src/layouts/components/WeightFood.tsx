"use client";

import { applyCalorieAdvice, resetCalorieAdvice } from "@/app/actions/body";
import { fmtDay, todayStr } from "@/lib/body";
import { toDisplay, type Units } from "@/lib/units";
import { calorieAdvice, MIN_ENTRIES, MIN_SPAN, trendLine, weightTrend, type WeighIn } from "@/lib/weight-trend";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";

export type WeightLink = { goal: string; experience: string | null; gender: string | null; kcal: number | null; adjust: number; adjustDay: string | null; weightKg: number | null; bmi: number | null };

const fmtPct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n * 100) / 100)}%`;
const SIGNED = (n: number, u: string) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n * 10) / 10)} ${u}`;

/**
 * Your weight trend, and what it means for what you eat. The same card sits on the Body page and at the top of Food.
 * The trend only counts morning weigh-ins; a calorie change is only suggested after about two weeks of them, and only when the pace is off what the goal asks for.
 */
export default function WeightFood({ weights, link, units, compact = false }: { weights: WeighIn[]; link: WeightLink | null; units: Units; compact?: boolean }) {
  const router = useRouter();
  const [today, setToday] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [hidden, setHidden] = useState(false);
  const [pending, start] = useTransition();
  useEffect(() => setToday(todayStr()), []);

  const tr = useMemo(() => (today && link ? weightTrend(weights, { goal: link.goal, experience: link.experience, today, since: link.adjustDay }) : null), [weights, link, today]);
  const advice = useMemo(() => (tr && link && link.kcal && link.weightKg ? calorieAdvice(tr, { currentKcal: link.kcal, weightKg: link.weightKg, gender: link.gender, goal: link.goal, bmi: link.bmi }) : null), [tr, link]);
  const key = advice ? `wf-dismiss-${today}-${advice.kcal}` : "";
  useEffect(() => { try { setHidden(!!key && localStorage.getItem(key) === "1"); } catch { /* storage can be blocked */ } }, [key]);

  if (!link || !tr || !today) return null;
  const f = (kg: number) => `${toDisplay(kg, units)} ${units}`;
  const band = `${fmtPct(tr.band[0])} to ${fmtPct(tr.band[1])}`;
  const lose = link.goal === "lose";
  const verdict = tr.pace === "on" ? "On pace" : tr.pace === "below" ? (lose ? "Faster than the goal asks" : "Under what the goal asks") : tr.pace === "above" ? (lose ? "Slower than the goal asks" : "Over what the goal asks") : "";

  const use = () => start(async () => {
    const r = await applyCalorieAdvice(today);
    if (!r.ok) return setMsg(r.error);
    setMsg(`Done. Your daily target is now ${r.kcal} kcal.`); router.refresh();
  });
  const undo = () => start(async () => { await resetCalorieAdvice(); setMsg("Back to the target your goal gives."); router.refresh(); });
  const dismiss = () => { setHidden(true); try { localStorage.setItem(key, "1"); } catch { /* ignore */ } };

  return (
    <section aria-label="Weight trend and food" data-testid="weight-food" className={`card ${compact ? "p-4" : "p-4 sm:p-5"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="h6 !mb-0">Weight trend</h2>
        {compact && <Link href="/body" className="text-sm underline">Body</Link>}
      </div>
      <p className="mt-1 text-sm" data-testid="trend-line">{tr.state === "none" ? "No morning weigh-ins yet. Weigh in first thing, before you eat or drink, and this fills in." : trendLine(tr, units)}</p>
      {tr.skipped > 0 && <p className="mt-1 text-xs text-text-light dark:text-darkmode-text-light">{tr.skipped} weigh-in{tr.skipped === 1 ? "" : "s"} not taken in the morning {tr.skipped === 1 ? "is" : "are"} left out, because later weights run higher.</p>}

      {tr.state === "few" && (
        <p className="mt-2 text-sm text-text-light dark:text-darkmode-text-light" data-testid="trend-few">
          Charge judges your pace after {MIN_ENTRIES} morning weigh-ins spread over {MIN_SPAN} days or more. So far: {tr.used} over {tr.span} day{tr.span === 1 ? "" : "s"}{link.adjustDay ? ` since your calorie change on ${fmtDay(link.adjustDay)}` : ""}.
        </p>
      )}

      {tr.state === "ok" && tr.rateKg != null && tr.ratePct != null && (
        <div className="mt-3" data-testid="trend-pace">
          <p className="text-sm"><b>{SIGNED(toDisplay(tr.rateKg, units)!, units)} a week</b> ({fmtPct(tr.ratePct)} of your weight). {verdict}.</p>
          <p className="mt-0.5 text-xs text-text-light dark:text-darkmode-text-light">This goal aims for {band} a week{tr.bandSource === "study" ? "" : " (our rule of thumb, not a study figure)"}.</p>
        </div>
      )}

      {advice && !hidden && (
        <div className="mt-4 border border-border p-3 dark:border-darkmode-border" role="group" aria-label="Suggested calorie change" data-testid="trend-advice">
          <p className="text-sm font-semibold">{advice.text}</p>
          <p className="mt-1 text-sm">{advice.why}</p>
          <p className="mt-1 text-xs text-text-light dark:text-darkmode-text-light">It is an estimate (about 7,700 kcal per kilo of body weight; bodies adapt). Charge changes at most 300 kcal at once and waits for two more weeks of weigh-ins before suggesting again.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={use}>Use {advice.kcal} kcal</button>
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={dismiss}>Not now</button>
          </div>
        </div>
      )}
      {tr.state === "ok" && !advice && tr.pace !== "on" && link.bmi != null && link.bmi < 18.5 && link.goal === "lose" && (
        <p className="mt-3 text-sm">Your BMI is under 18.5, so Charge will not suggest eating less. A doctor or dietitian is the right person for a weight goal here.</p>
      )}

      {link.adjust !== 0 && (
        <p className="mt-3 text-sm" data-testid="trend-adjust">
          Your daily target includes {link.adjust > 0 ? "+" : "−"}{Math.abs(link.adjust)} kcal from your trend{link.adjustDay ? ` (since ${fmtDay(link.adjustDay)})` : ""}.{" "}
          <button type="button" className="underline" disabled={pending} onClick={undo}>Go back to the goal&apos;s own target</button>
        </p>
      )}
      {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
      {!compact && <p className="mt-3 text-xs text-text-light dark:text-darkmode-text-light">Not medical advice. Day-to-day weight moves a kilo or more with water, salt and food in the gut, which is why Charge looks at weeks, not days.</p>}
    </section>
  );
}
