"use client";

import type { ExerciseLite } from "@/lib/exercises";
import { canWarmUp, labelsOf, movementPrep, nextStyle, STYLE_LABEL, warmupSets, type WarmSet, type WarmStyle } from "@/lib/warmup";
import { useState } from "react";

type Units = "kg" | "lb";

const lineOf = (s: WarmSet, units: Units) => (s.weight == null ? `${s.reps} reps` : `${s.weight} ${units} × ${s.reps}`) + (s.note ? ` (${s.note})` : "");

/** Whether the small "Warm-up" chip belongs in the exercise's tool row: a lift with a weight, nothing done yet, no warm-up sets yet, and the card is not already showing. */
export const warmupChipShown = (a: { lift: ExerciseLite; auto: boolean; hasWarm: boolean; started: boolean; skipped: boolean; open: boolean }) =>
  !a.started && !a.hasWarm && !((a.auto && !a.skipped) || a.open) && canWarmUp(a.lift);

/**
 * The warm-up helper on an exercise card. It offers itself when a heavy or other multi-joint lift starts on muscles that are not warm yet (nothing done earlier in the workout
 * that works them), or for every such lift when the person asked for that this session. A "Warm-up" button is there on any lift with a weight, and "Another warm-up" tries the next style.
 */
export default function WarmupCard({ lift, workingWeight, units, auto, hasWarm, started, open, onOpen, everyTime, onEvery, onApply, skipped, onSkip }: {
  lift: ExerciseLite; workingWeight: number | null; units: Units;
  /** the suggestion applies by itself (heavy lift, muscles not warm yet) */
  auto: boolean;
  /** warm-up sets are already on the exercise */
  hasWarm: boolean;
  /** a set of this exercise is already done: too late for a warm-up */
  started: boolean;
  /** the person opened the card by hand (the "Warm-up" chip in the tool row) */
  open: boolean; onOpen: (open: boolean) => void;
  everyTime: boolean; onEvery: (on: boolean) => void;
  onApply: (sets: WarmSet[]) => Promise<void>;
  skipped: boolean; onSkip: () => void;
}) {
  const [style, setStyle] = useState<WarmStyle>("standard");
  const [busy, setBusy] = useState(false);
  if (started) return null;

  const sets = warmupSets({ workingWeight, equipment: lift.equipment, units, style });
  const muscles = labelsOf(lift);
  const add = async (st: WarmStyle) => { setBusy(true); try { await onApply(warmupSets({ workingWeight, equipment: lift.equipment, units, style: st })); } finally { setBusy(false); } };

  const everyBox = (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" className="h-4 w-4" checked={everyTime} onChange={(ev) => onEvery(ev.target.checked)} data-testid="warmup-every" />
      Suggest it for every heavy lift this workout
    </label>
  );

  if (hasWarm) {
    return (
      <div className="mx-3.5 mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 border border-border px-3 py-2.5 text-sm dark:border-darkmode-border" data-testid="warmup-added">
        <span><b>Warm-up sets added.</b> Tick them as you do them.</span>
        <button type="button" className="underline" disabled={busy} data-testid="warmup-another" onClick={() => { const st = nextStyle(style); setStyle(st); void add(st); }}>Another warm-up ({STYLE_LABEL[nextStyle(style)].toLowerCase()})</button>
        {auto && everyBox}
      </div>
    );
  }

  const show = (auto && !skipped) || open;
  if (!show) return null; // the "Warm-up" chip that opens it lives in the exercise's tool row

  return (
    <section aria-label="Warm-up suggestion" data-testid="warmup-card" className="mx-3.5 mb-3 border-2 border-[color:var(--sk-accent)] p-3.5 text-sm">
      <p className="font-semibold">{auto ? `Warm up your ${muscles.join(" and ").toLowerCase() || "muscles"} before this lift.` : "Warm-up for this lift."}</p>
      <p className="mt-0.5 text-text-light dark:text-darkmode-text-light">{auto ? "Nothing you did so far today works them. " : ""}{STYLE_LABEL[style]}, then your working sets:</p>
      <ul className="mt-2 list-decimal pl-5" data-testid="warmup-sets">
        {sets.map((s, i) => <li key={i}>{lineOf(s, units)}</li>)}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} data-testid="warmup-add" onClick={() => void add(style)}>Add warm-up sets</button>
        <button type="button" className="btn btn-outline-primary btn-sm" data-testid="warmup-other" onClick={() => setStyle(nextStyle(style))}>Another warm-up</button>
        <button type="button" className="btn btn-outline-primary btn-sm" data-testid="warmup-skip" onClick={() => { onOpen(false); onSkip(); }}>Skip</button>
      </div>
      <div className="mt-3">{everyBox}</div>
      <details className="mt-2">
        <summary className="cursor-pointer underline">Moves first, and why</summary>
        <p className="mt-1">Before the ramp, a few minutes of easy movement: {movementPrep(muscles).join("; ").toLowerCase()}. Skip long static stretches here, since they can briefly lower strength.</p>
        <p className="mt-1 text-xs text-text-light dark:text-darkmode-text-light">
          The ramp follows StrengthLog&apos;s warm-up guide (lighter sets as a share of the working weight, with fewer reps each). A study of 40 trained men (PubMed 32971729) found a few light reps alone did not do as well as a ramp for bar speed and work done.
          No study shows a warm-up prevents injury, so this is about lifting better, not a promise of safety. General guidance, not medical advice.
        </p>
      </details>
    </section>
  );
}
