"use client";

import { useEffect, useRef, useState } from "react";
import { setRoutineVersions, suggestVersions } from "@/app/actions/versions";
import type { ExerciseLite } from "@/lib/exercises";
import { MAX_VERSIONS } from "@/lib/version-labels";

/**
 * In a routine: the other versions of an exercise (the same movement with other equipment) that the workout offers. In the workout they are one swipe away,
 * for all the sets that are left or for single sets.
 */
export default function RoutineVersions({ rowId, exerciseId, name, alts, onSet, onBrowse }: { rowId: string; exerciseId: string; name: string; alts: ExerciseLite[]; onSet: (list: ExerciseLite[]) => void; onBrowse: () => void }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<ExerciseLite[] | null>(null);
  const [error, setError] = useState("");
  const loaded = useRef(false);
  useEffect(() => { loaded.current = false; setList(null); }, [exerciseId]);
  useEffect(() => {
    if (!open || loaded.current) return;
    loaded.current = true;
    suggestVersions(exerciseId).then(setList).catch(() => { loaded.current = false; setError("Could not load suggestions. You can still browse all exercises."); });
  }, [open, exerciseId]);

  async function save(next: ExerciseLite[]) {
    const before = alts;
    setError(""); onSet(next);
    try {
      const saved = await setRoutineVersions(rowId, next.map((x) => x.id));
      if (!saved) { onSet(before); setError("Could not save. Try again."); return; }
      const byId = new Map(next.map((x) => [x.id, x]));
      onSet(saved.map((x) => byId.get(x.id) ?? x));
    } catch { onSet(before); setError("Could not save. Check your connection and try again."); }
  }
  const have = new Set([exerciseId, ...alts.map((a) => a.id)]);
  const more = (list ?? []).filter((l) => !have.has(l.id));
  const full = alts.length >= MAX_VERSIONS;
  return (
    <div className="mt-3 border-t border-border pt-3 dark:border-darkmode-border" data-testid="routine-versions">
      <p className="text-sm font-semibold">Other equipment <span className="font-normal text-text-light dark:text-darkmode-text-light">(optional)</span></p>
      <p className="text-xs text-text-light dark:text-darkmode-text-light">During the workout you can swipe {name} over to one of these, for the sets that are left or for single sets.</p>
      <ul className="mt-2 flex flex-wrap items-center gap-2">
        {alts.map((a) => (
          <li key={a.id} className="flex items-center border border-border dark:border-darkmode-border" data-testid="routine-version">
            <span className="px-2.5 py-1.5 text-sm font-semibold">{a.name}{a.equipment ? <span className="font-normal text-text-light dark:text-darkmode-text-light"> · {a.equipment}</span> : null}</span>
            <button type="button" className="px-2.5 py-1.5 text-sm" aria-label={`Remove ${a.name} from the other equipment of ${name}`} onClick={() => void save(alts.filter((x) => x.id !== a.id))}>✕</button>
          </li>
        ))}
        {!full && <li><button type="button" className="version-chip is-add" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-testid="routine-version-add">+ Add</button></li>}
      </ul>
      {open && !full && (
        <div className="mt-2 rounded border border-border p-2 dark:border-darkmode-border" data-testid="routine-version-tray">
          {list === null && !error ? <p className="text-sm text-text-light dark:text-darkmode-text-light" role="status">Looking for the same exercise with other equipment…</p>
            : more.length === 0 ? <p className="text-sm text-text-light dark:text-darkmode-text-light">No other version found by name. Browse all exercises to pick one.</p>
            : (
              <ul className="flex flex-wrap gap-2">
                {more.map((l) => <li key={l.id}><button type="button" className="version-chip" data-testid="routine-version-suggestion" onClick={() => { setOpen(false); void save([...alts, l]); }}>{l.name}{l.equipment ? <span className="text-text-light dark:text-darkmode-text-light"> · {l.equipment}</span> : null}</button></li>)}
              </ul>
            )}
          <button type="button" className="mt-2 text-sm font-semibold underline decoration-2 underline-offset-4" onClick={() => { setOpen(false); onBrowse(); }}>Browse all exercises</button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-red-700 dark:text-red-400">{error}</p>}
    </div>
  );
}
