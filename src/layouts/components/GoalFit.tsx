"use client";

import { analyzeForGoal, type GoalFitResult } from "@/app/actions/analysis";
import type { Finding } from "@/lib/analyze-workout";
import type { Pick } from "@/lib/muscle-load";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import MuscleBalance from "./MuscleBalance";

export type FitExercise = { exerciseId: string; sets: number; repsMin: number; repsMax: number; restSeconds: number | null; linkNext?: boolean };
export type FitWorkout = { name: string; exercises: FitExercise[] };

/** Black and white: the verdict is a word first, then a line weight (thin, ink, thick) and a mark (outlined, half, filled). */
export const TONE = {
  fits: { ring: "border border-border dark:border-darkmode-border", dot: "border border-primary text-text-dark dark:border-darkmode-primary dark:text-darkmode-text-dark", text: "text-text-dark dark:text-darkmode-text-dark", icon: "✓", lvl: "good" },
  mostly: { ring: "border border-primary dark:border-darkmode-primary", dot: "border border-primary bg-light text-text-dark dark:border-darkmode-primary dark:bg-darkmode-light dark:text-darkmode-text-dark", text: "text-text-dark dark:text-darkmode-text-dark", icon: "!", lvl: "tip" },
  off: { ring: "border-2 border-primary dark:border-darkmode-primary", dot: "border border-primary bg-primary text-[color:var(--sk-ink)] dark:border-darkmode-primary dark:bg-darkmode-primary", text: "text-text-dark dark:text-darkmode-text-dark", icon: "!", lvl: "warn" },
} as const;
const LEVEL = {
  warn: { word: "Warning" },
  tip: { word: "Tip" },
  good: { word: "Good" },
} as const;

export function FindingRow({ f }: { f: Finding }) {
  return (
    <li className="flex gap-3 py-2.5">
      <span aria-hidden data-l={f.level} className="lvl mt-1.5 shrink-0" />
      <div className="min-w-0 text-sm">
        <p className="font-semibold text-text-dark dark:text-darkmode-text-dark"><span className="sr-only">{LEVEL[f.level].word}: </span>{f.title}</p>
        <p className="text-text dark:text-darkmode-text">{f.text}</p>
        {f.fix && <p className="mt-0.5 font-semibold text-primary dark:text-darkmode-primary">→ {f.fix}</p>}
      </div>
    </li>
  );
}

/**
 * "Does this fit your goal?" for one workout or a whole plan. Checks again by itself a moment after anything changes.
 * The checking happens on the server (src/lib/analyze-workout.ts), against the goal and level saved in the profile.
 */
export default function GoalFit({ workouts, title = "Does it fit your goal?", defaultOpen = false, className = "", routineId, onPick, onResult }: {
  workouts: FitWorkout[]; title?: string; defaultOpen?: boolean; className?: string;
  /** the saved workout being edited: the whole plan is then looked at too, and the suggestions for this workout can be applied */
  routineId?: string;
  onPick?: (p: Pick) => Promise<void> | void;
  /** called with every new result, so an editor can mark the exercises the advice is about */
  onResult?: (r: GoalFitResult) => void;
}) {
  const [res, setRes] = useState<GoalFitResult | null>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [which, setWhich] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const key = JSON.stringify(workouts);
  const seq = useRef(0);
  const first = useRef(true);
  useEffect(() => {
    const id = ++seq.current;
    setBusy(true);
    const t = setTimeout(() => {
      analyzeForGoal({ workouts, routineId }).then((r) => { if (id === seq.current) { setRes(r); if (r) onResult?.(r); setBusy(false); if (first.current && r) { first.current = false; if (r.verdict === "off") setOpen(true); } } }).catch(() => { if (id === seq.current) setBusy(false); });
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!workouts.some((w) => w.exercises.length)) return null;
  if (!res) return <div className={`rounded-2xl border-2 border-border p-4 text-sm dark:border-darkmode-border ${className}`} aria-busy>Checking against your goal…</div>;
  const muscleNotes = res.muscles.workouts.reduce((n, w) => n + w.findings.filter((f) => f.level !== "good").length, 0) + (res.muscles.plan?.findings.filter((f) => f.level !== "good").length ?? 0);
  const tone = TONE[res.verdict];
  const warns = res.workouts.flatMap((w) => w.findings).filter((f) => f.level === "warn").length + res.cycle.filter((f) => f.level === "warn").length;
  const tips = res.workouts.flatMap((w) => w.findings).filter((f) => f.level === "tip").length + res.cycle.filter((f) => f.level === "tip").length;
  const single = res.workouts.length === 1;
  const warnIds = res.workouts.flatMap((w) => w.findings).filter((f) => f.level === "warn").map((f) => f.id);
  const limitOnly = res.verdict === "off" && warnIds.length > 0 && warnIds.every((id) => id === "limit-avoid");
  const headline = limitOnly ? "Includes exercises you marked to avoid" : res.verdict === "fits" ? "Fits your goal" : res.verdict === "mostly" ? "Mostly fits your goal" : "Doesn't fit your goal yet";

  return (
    <div className={className}>
    <section className={tone.ring} data-testid="goal-fit" data-verdict={res.verdict} aria-label={title}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span aria-hidden className={`grid h-8 w-8 shrink-0 place-items-center text-sm font-bold ${tone.dot}`}>{tone.icon}</span>
        <span className="min-w-0 grow">
          <span className={`block font-semibold ${tone.text}`} data-testid="goal-fit-headline">{headline}</span>
          <span className="block truncate text-xs text-text-light dark:text-darkmode-text-light">
            Checked for: {res.goalTitle}{warns ? ` · ${warns} warning${warns > 1 ? "s" : ""}` : ""}{tips ? ` · ${tips} tip${tips > 1 ? "s" : ""}` : ""}{muscleNotes ? ` · ${muscleNotes} muscle note${muscleNotes > 1 ? "s" : ""}` : ""}{busy ? " · updating…" : ""}
          </span>
        </span>
        <span aria-hidden className={`shrink-0 text-lg transition-transform ${open ? "rotate-180" : ""}`}>⌄</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            <div className="border-t border-border/60 px-4 pb-3 dark:border-darkmode-border/60">
              <p className="pt-3 text-xs text-text-light dark:text-darkmode-text-light">{res.goalSummary} These are guidelines, not rules: you know your body and your week.</p>
              {single ? (
                <ul className="divide-y divide-border/50 dark:divide-darkmode-border/50">{res.workouts[0].findings.map((f) => <FindingRow key={f.id} f={f} />)}</ul>
              ) : (
                <>
                  {res.cycle.length > 0 && (<><p className="mt-3 text-xs font-bold uppercase tracking-[0.12em]">Whole plan</p><ul className="divide-y divide-border/50 dark:divide-darkmode-border/50">{res.cycle.map((f) => <FindingRow key={f.id} f={f} />)}</ul></>)}
                  <ul className="mt-2 space-y-1.5">
                    {res.workouts.map((w, i) => {
                      const t = TONE[w.verdict]; const isOpen = which === i;
                      return (
                        <li key={w.name + i} className="border border-border dark:border-darkmode-border">
                          <button type="button" onClick={() => setWhich(isOpen ? null : i)} aria-expanded={isOpen} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm">
                            <span aria-hidden data-l={t.lvl} className="lvl shrink-0" />
                            <span className="min-w-0 grow truncate font-semibold">{w.name}</span>
                            <span className={`shrink-0 text-xs ${t.text}`}>{w.label}</span>
                          </button>
                          {isOpen && <ul className="divide-y divide-border/50 px-3 pb-2 dark:divide-darkmode-border/50">{w.findings.map((f) => <FindingRow key={f.id} f={f} />)}</ul>}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
    <MuscleBalance muscles={res.muscles} editId={routineId} onPick={onPick} />
    </div>
  );
}
