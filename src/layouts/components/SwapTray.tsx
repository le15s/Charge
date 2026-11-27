"use client";

// "Better fits for you": ranked replacements for one exercise, in a row that slides sideways. Picking one swaps it in (the row slides too).
import { getSwapOptions } from "@/app/actions/swap";
import type { SwapItem, SwapOption } from "@/lib/swap";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import ExerciseImage from "./ExerciseImage";

type Row = { exerciseId: string; sets: number; repsMin: number; repsMax: number; restSeconds: number | null; linkNext: boolean };

const rx = (it: SwapItem, first: boolean, superset: boolean) => {
  const reps = it.repsMin === it.repsMax ? `${it.repsMin}` : `${it.repsMin}-${it.repsMax}`;
  const rest = superset && first ? "straight into the next one" : it.restSeconds ? `rest ${it.restSeconds} s` : "your usual rest";
  return `${it.sets} × ${reps} ${it.timed ? "seconds" : "reps"} · ${rest}`;
};

export default function SwapTray({ rows, index, onApply, onBrowse, onClose }: { rows: Row[]; index: number; onApply: (o: SwapOption) => Promise<void>; onBrowse?: () => void; onClose: () => void }) {
  const reduce = useReducedMotion();
  const [opts, setOpts] = useState<SwapOption[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const scroller = useRef<HTMLUListElement>(null);
  const snapshot = useRef({ rows, index });
  useEffect(() => {
    let live = true;
    const { rows: r, index: i } = snapshot.current;
    getSwapOptions({ workout: r.map((x) => ({ exerciseId: x.exerciseId, sets: x.sets, repsMin: x.repsMin, repsMax: x.repsMax, restSeconds: x.restSeconds, linkNext: x.linkNext })), index: i })
      .then((o) => { if (live) setOpts(o); })
      .catch(() => { if (live) { setFailed(true); setOpts([]); } });
    return () => { live = false; };
  }, []);
  const slide = (dir: -1 | 1) => scroller.current?.scrollBy({ left: dir * (scroller.current.clientWidth * 0.8), behavior: reduce ? "auto" : "smooth" });

  return (
    <motion.div className="swap-tray" data-testid="swap-tray" role="region" aria-label="Better options for this exercise"
      initial={{ opacity: 0, y: reduce ? 0 : -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : -10 }} transition={{ duration: 0.2, ease: "easeOut" }}>
      <div className="flex items-center justify-between gap-2">
        <p className="swap-title">Better fits for you</p>
        <div className="flex items-center gap-1">
          <button type="button" className="swap-nav" aria-label="Previous options" onClick={() => slide(-1)}>‹</button>
          <button type="button" className="swap-nav" aria-label="More options" onClick={() => slide(1)}>›</button>
          <button type="button" className="ml-1 px-2 py-1 text-sm underline" onClick={onClose}>Close</button>
        </div>
      </div>
      <p className="swap-sub">Same muscles, the equipment you have, your goal and your injury settings. Slide sideways to see more.</p>
      {opts === null && <p className="py-4 text-sm" aria-busy>Finding better fits…</p>}
      {opts && opts.length === 0 && <p className="py-3 text-sm">{failed ? "Could not load suggestions." : "Nothing fits better with your equipment and settings."}{onBrowse ? " Browse all exercises instead." : ""}</p>}
      {opts && opts.length > 0 && (
        <ul ref={scroller} className="swap-scroll" tabIndex={0} aria-label="Options, scroll sideways">
          {opts.map((o, i) => (
            <motion.li key={o.id} className="swap-card" data-kind={o.kind} data-testid="swap-option"
              initial={{ opacity: 0, x: reduce ? 0 : 36 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: reduce ? 0 : i * 0.05, duration: 0.24, ease: "easeOut" }}>
              <span className="swap-tag">{o.kind === "superset" ? "Superset: two back to back" : "Exercise"}</span>
              <div className="grid gap-2">
                {o.items.map((it, k) => (
                  <div key={it.exerciseId} className="flex items-center gap-2.5">
                    <ExerciseImage id={it.exerciseId} className="h-12 w-12" />
                    <div className="min-w-0 text-sm">
                      <p className="truncate font-semibold text-text-dark dark:text-darkmode-text-dark">{o.kind === "superset" ? `${k === 0 ? "A" : "B"}. ` : ""}{it.name}</p>
                      <p className="truncate text-xs text-text-light dark:text-darkmode-text-light">{it.muscles} · {it.equipment}</p>
                      <p className="truncate text-xs">{rx(it, k === 0, o.kind === "superset")}</p>
                    </div>
                  </div>
                ))}
              </div>
              <ul className="swap-why">{o.why.map((w) => <li key={w}>{w}</li>)}</ul>
              <button type="button" className="btn btn-primary btn-sm mt-auto" disabled={busy !== null} data-testid="swap-apply"
                onClick={async () => { setBusy(o.id); try { await onApply(o); } finally { setBusy(null); } }}>
                {busy === o.id ? "Swapping…" : o.kind === "superset" ? "Swap in as a superset" : "Swap in"}
              </button>
            </motion.li>
          ))}
        </ul>
      )}
      {onBrowse && <button type="button" className="btn btn-outline-primary btn-sm mt-2" onClick={onBrowse}>Browse all exercises</button>}
    </motion.div>
  );
}
