"use client";

import { useEffect, useRef, useState, type MutableRefObject, type TouchEvent } from "react";
import { suggestVersions } from "@/app/actions/versions";
import type { ExerciseLite } from "@/lib/exercises";

export type VersionItem = { exerciseId: string; label: string; /** sets in this version right now (0 when it has not been used yet) */ count: number; active: boolean };

/** Sideways swipe on touch screens. Only a clearly horizontal movement counts, so scrolling up and down and typing in a box are left alone. `ref` keeps where the finger went down. */
export function swipeHandlers(ref: MutableRefObject<{ x: number; y: number } | null>, onLeft: () => void, onRight: () => void) {
  return {
    onTouchStart: (e: TouchEvent) => { const t = e.touches[0]; ref.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; },
    onTouchEnd: (e: TouchEvent) => {
      const s = ref.current; ref.current = null; if (!s) return;
      const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      if (dx < 0) onLeft(); else onRight();
    },
    onTouchCancel: () => { ref.current = null; },
  };
}

/**
 * The versions of one exercise (the same movement with other equipment): one chip each, the one in view marked, and "Other equipment" to add one.
 * Tapping a version that is not in use yet moves the sets still to do over to it (see moveToVersion); tapping one in use only shows it.
 */
export default function VersionStrip({ items, exerciseId, busy, hint, onPick, onBrowse }: { items: VersionItem[]; /** the exercise the suggestions are for (the first of the group) */ exerciseId: string; busy: boolean; hint: string; onPick: (exerciseId: string, lite?: ExerciseLite) => void; onBrowse: () => void }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<ExerciseLite[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loaded = useRef(false);
  useEffect(() => {
    if (!open || loaded.current) return;
    loaded.current = true;
    suggestVersions(exerciseId).then((r) => setList(r)).catch(() => { loaded.current = false; setFailed(true); });
  }, [open, exerciseId]);
  const have = new Set(items.map((i) => i.exerciseId));
  const more = (list ?? []).filter((l) => !have.has(l.id));
  const used = items.filter((i) => i.count > 0).length > 1;
  return (
    <div className="version-strip px-3 pb-2" data-testid="version-strip">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Versions of this exercise">
        {items.map((i) => (
          <button key={i.exerciseId} type="button" aria-pressed={i.active} disabled={busy} onClick={() => onPick(i.exerciseId)} data-testid="version-chip" data-active={i.active}
            className="version-chip">{i.label}{used || i.count > 0 ? <span className="tabular-nums"> · {i.count}</span> : null}<span aria-hidden>{i.active ? " ✓" : ""}</span></button>
        ))}
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="version-chip is-add" data-testid="version-add">+ Other equipment</button>
      </div>
      {open && (
        <div className="mt-2 rounded border border-border p-2 dark:border-darkmode-border" data-testid="version-tray">
          {failed ? <p className="text-sm">Could not load suggestions. You can still browse all exercises.</p>
            : list === null ? <p className="text-sm text-text-light dark:text-darkmode-text-light" role="status">Looking for the same exercise with other equipment…</p>
            : more.length === 0 ? <p className="text-sm text-text-light dark:text-darkmode-text-light">No other version found by name. Browse all exercises to pick one.</p>
            : (
              <ul className="flex flex-wrap gap-2">
                {more.map((l) => (
                  <li key={l.id}><button type="button" disabled={busy} className="version-chip" data-testid="version-suggestion" onClick={() => { setOpen(false); onPick(l.id, l); }}>{l.name}{l.equipment ? <span className="text-text-light dark:text-darkmode-text-light"> · {l.equipment}</span> : null}</button></li>
                ))}
              </ul>
            )}
          <button type="button" className="mt-2 text-sm font-semibold underline decoration-2 underline-offset-4" onClick={() => { setOpen(false); onBrowse(); }}>Browse all exercises</button>
        </div>
      )}
      {items.length > 1 && <p className="mt-1 text-xs text-text-light dark:text-darkmode-text-light">{hint}</p>}
    </div>
  );
}
