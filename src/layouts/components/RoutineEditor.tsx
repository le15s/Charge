"use client";

import type { GoalFitResult } from "@/app/actions/analysis";
import { addRoutineExercise, deleteRoutine, moveRoutineExercise, removeRoutineExercise, renameRoutine, replaceRoutineExercise, updateRoutineExercise } from "@/app/actions/routines";
import { startWorkout } from "@/app/actions/workouts";
import type { ExerciseLite } from "@/lib/exercises";
import type { Pick } from "@/lib/muscle-load";
import { fmtRest, restForGroup } from "@/lib/rest";
import { groupInfo, linksToClearAfterMove, linksToClearAfterRemove } from "@/lib/superset";
import type { SwapOption } from "@/lib/swap";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import ExerciseImage from "./ExerciseImage";
import ExercisePicker, { type PickerTab } from "./ExercisePicker";
import ExerciseSheet from "./ExerciseSheet";
import GoalFit from "./GoalFit";
import RoutineVersions from "./RoutineVersions";
import { setRoutineVersions } from "@/app/actions/versions";
import { MAX_VERSIONS } from "@/lib/version-labels";
import SwapTray from "./SwapTray";

export type EditorExercise = { id: string; exerciseId: string; sets: number; repsMin: number; repsMax: number; restSeconds: number | null; linkNext: boolean; /** log the left and the right side with their own weight and reps */ perSide: boolean; lite: ExerciseLite; /** other equipment the workout offers for this exercise */ alts?: ExerciseLite[] };

/** Slides: the old exercise leaves to the left, the new one comes in from the right. Rows that are added or removed slide too, the rest move smoothly out of the way. */
const SLIDE = { initial: { opacity: 0, x: 44 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -44 }, transition: { duration: 0.26, ease: "easeOut" as const } };

export default function RoutineEditor({ routineId, initialName, initialExercises, goal }: { routineId: string; initialName: string; initialExercises: EditorExercise[]; goal: string | null }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [rows, setRows] = useState(initialExercises);
  const [picker, setPicker] = useState<null | { mode: "add"; tab?: PickerTab } | { mode: "replace"; id: string } | { mode: "version"; id: string }>(null);
  /** exercises added from the open picker are saved one after the other, so their places in the list never clash */
  const adding = useRef<Promise<unknown>>(Promise.resolve());
  const [tray, setTray] = useState<string | null>(null);
  const [hints, setHints] = useState<Map<string, string>>(new Map());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const info = groupInfo(rows);

  const patch = (id: string, data: Partial<EditorExercise>) => {
    setRows((cur) => cur.map((r) => (r.id === id ? { ...r, ...data } : r)));
    const { sets, repsMin, repsMax, restSeconds, linkNext, perSide } = data;
    start(() => updateRoutineExercise(id, { sets, repsMin, repsMax, restSeconds, linkNext, perSide }));
  };
  const num = (v: string, min: number, max: number, fallback: number) => { const n = parseInt(v, 10); return isNaN(n) ? fallback : Math.min(max, Math.max(min, n)); };

  /** The rest that suits row i and the goal (rest.ts). After a superset it is the longest of the group's, because the rest comes once, after the last exercise. null for a row linked to the next one: it has no rest. */
  const suggestOf = (i: number): number | null => {
    const r = rows[i], g = info[i];
    if (!r || r.linkNext) return null;
    const members = g?.last ? rows.slice(i - g.place + 1, i + 1) : [r];
    return restForGroup(members.map((m) => m.lite.rc), goal);
  };
  const restChanges = rows.flatMap((r, i) => { const sg = suggestOf(i); return sg != null && r.restSeconds !== sg ? [{ id: r.id, sg }] : []; });
  function useSuggestedRest() {
    const by = new Map(restChanges.map((c) => [c.id, c.sg]));
    setRows((cur) => cur.map((r) => (by.has(r.id) ? { ...r, restSeconds: by.get(r.id)! } : r)));
    start(async () => { await Promise.all(restChanges.map((c) => updateRoutineExercise(c.id, { restSeconds: c.sg }))); });
  }

  /** Put another exercise in a row's place (the row keeps its place, its superset link and, when both count the same thing, its sets and reps). */
  async function swapRow(rowId: string, e: ExerciseLite, rx?: { sets: number; repsMin: number; repsMax: number; restSeconds: number | null }) {
    const row = rows.find((r) => r.id === rowId);
    if (!row) return;
    // one counts seconds and the other reps: start from the usual numbers for the new one
    const fix = rx ?? (e.timed !== row.lite.timed ? { sets: row.sets, repsMin: e.timed ? 30 : 8, repsMax: e.timed ? 60 : 12, restSeconds: row.restSeconds } : undefined);
    const res = await replaceRoutineExercise(rowId, e.id, fix);
    if (!res) return;
    setRows((cur) => cur.map((r) => (r.id === rowId ? { ...r, exerciseId: e.id, lite: res.lite, sets: res.sets, repsMin: res.repsMin, repsMax: res.repsMax, restSeconds: res.restSeconds, perSide: res.perSide, alts: [] } : r)));
  }

  /** Adding keeps the picker open (so several exercises can be added in a row) and says whether it saved; swapping closes it. */
  function pick(e: ExerciseLite): Promise<boolean> | void {
    const p = picker;
    if (!p) return;
    if (p.mode === "add") {
      const run = adding.current.catch(() => {}).then(async () => {
        const row = await addRoutineExercise(routineId, e.id);
        if (!row) return false;
        setRows((cur) => [...cur, { id: row.id, exerciseId: row.exerciseId, sets: row.sets, repsMin: row.repsMin, repsMax: row.repsMax, restSeconds: row.restSeconds, linkNext: false, perSide: row.perSide, lite: row.lite }]);
        return true;
      });
      adding.current = run;
      return run;
    }
    if (p.mode === "version") {
      setPicker(null);
      const row = rows.find((r) => r.id === p.id);
      if (row && !(row.alts ?? []).some((a) => a.id === e.id) && e.id !== row.exerciseId && (row.alts ?? []).length < MAX_VERSIONS) {
        const next = [...(row.alts ?? []), e];
        setRows((cur) => cur.map((r) => (r.id === p.id ? { ...r, alts: next } : r)));
        void setRoutineVersions(p.id, next.map((x) => x.id)).then((saved) => { if (!saved) setRows((cur) => cur.map((r) => (r.id === p.id ? { ...r, alts: row.alts ?? [] } : r))); });
      }
      return;
    }
    setPicker(null);
    setTray(null);
    void swapRow(p.id, e);
  }

  /** From the swap slider: one exercise, or a superset (the row becomes the first of two exercises done back to back). */
  async function applySwap(rowId: string, o: SwapOption) {
    const i = rows.findIndex((r) => r.id === rowId);
    if (i < 0) return;
    const [a, b] = o.items;
    const res = await replaceRoutineExercise(rowId, a.exerciseId, { sets: a.sets, repsMin: a.repsMin, repsMax: a.repsMax, restSeconds: o.kind === "superset" ? null : a.restSeconds });
    if (!res) return;
    setRows((cur) => cur.map((r) => (r.id === rowId ? { ...r, exerciseId: a.exerciseId, lite: res.lite, sets: res.sets, repsMin: res.repsMin, repsMax: res.repsMax, restSeconds: res.restSeconds, perSide: res.perSide, alts: [] } : r)));
    if (o.kind === "superset" && b) {
      const added = await addRoutineExercise(routineId, b.exerciseId, { sets: b.sets, repsMin: b.repsMin, repsMax: b.repsMax, restSeconds: b.restSeconds }, i + 1);
      if (added) {
        setRows((cur) => {
          const next = [...cur];
          next.splice(added.at, 0, { id: added.id, exerciseId: added.exerciseId, sets: added.sets, repsMin: added.repsMin, repsMax: added.repsMax, restSeconds: added.restSeconds, linkNext: false, perSide: added.perSide, lite: added.lite });
          return next.map((r) => (r.id === rowId ? { ...r, linkNext: true, restSeconds: null } : r));
        });
        start(() => updateRoutineExercise(rowId, { linkNext: true, restSeconds: null }));
      }
    }
    setTray(null);
  }

  /** From the muscle balance advice: add an exercise where it fits the workout, or swap one for a better choice. */
  async function applyPick(p: Pick) {
    const rx = { sets: p.sets, repsMin: p.repsMin, repsMax: p.repsMax, restSeconds: p.restSeconds };
    if (p.kind === "swap" && p.replaceId) {
      const row = rows.find((r) => r.exerciseId === p.replaceId);
      if (!row) throw new Error("gone");
      const res = await replaceRoutineExercise(row.id, p.exerciseId, rx);
      if (!res) throw new Error("failed");
      setRows((cur) => cur.map((r) => (r.id === row.id ? { ...r, exerciseId: p.exerciseId, lite: res.lite, sets: res.sets, repsMin: res.repsMin, repsMax: res.repsMax, restSeconds: res.restSeconds, perSide: res.perSide, alts: [] } : r)));
      return;
    }
    const added = await addRoutineExercise(routineId, p.exerciseId, rx, p.at);
    if (!added) throw new Error("failed");
    setRows((cur) => { const next = [...cur]; next.splice(Math.min(added.at, next.length), 0, { id: added.id, exerciseId: added.exerciseId, sets: added.sets, repsMin: added.repsMin, repsMax: added.repsMax, restSeconds: added.restSeconds, linkNext: false, perSide: added.perSide, lite: added.lite }); return next; });
  }

  /** Exercises the analysis would like to see swapped, with the reason in a few words. */
  function learn(r: GoalFitResult) {
    const m = new Map<string, string>();
    for (const f of r.muscles.workouts[0]?.findings ?? []) for (const p of f.picks ?? []) if (p.kind === "swap" && p.replaceId && !m.has(p.replaceId)) m.set(p.replaceId, "Repeats another movement");
    for (const f of r.workouts[0]?.findings ?? []) {
      const why = f.id === "limit-avoid" ? "Loads an area you marked avoid" : f.id === "limit-careful" ? "Hard on an area you marked careful" : f.id === "level" ? "Rated for experienced lifters" : null;
      if (!why) continue;
      for (const id of f.exerciseIds ?? []) if (f.id === "limit-avoid" || !m.has(id)) m.set(id, why);
    }
    setHints(m);
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir; if (j < 0 || j >= rows.length) return;
    // moving an exercise unlinks it and its neighbours, so no superset changes partner by surprise
    const clear = linksToClearAfterMove(rows, i, j);
    const next = [...rows]; [next[i], next[j]] = [next[j], next[i]];
    setRows(next.map((r) => (clear.includes(r.id) ? { ...r, linkNext: false } : r)));
    start(() => moveRoutineExercise(rows[i].id, dir));
  }

  return (
    <MotionConfig reducedMotion="user">
    <div>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="min-w-0 grow">
          <label htmlFor="rname" className="mb-1 block text-sm text-text-light dark:text-darkmode-text-light">Workout name</label>
          <input id="rname" className="form-input !py-3 font-marker text-3xl font-normal tracking-normal" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && start(() => renameRoutine(routineId, name))} />
        </div>
        <form action={startWorkout.bind(null, routineId)}><button className="btn btn-primary" disabled={!rows.length}>Start workout</button></form>
      </div>
      <GoalFit className="mb-6" routineId={routineId} onPick={applyPick} onResult={learn} workouts={[{ name, exercises: rows.map((r) => ({ exerciseId: r.exerciseId, sets: r.sets, repsMin: r.repsMin, repsMax: r.repsMax, restSeconds: r.restSeconds, linkNext: r.linkNext })) }]} />

      {!rows.length && <p className="mb-4 rounded-lg border border-dashed border-border p-8 text-center dark:border-darkmode-border">No exercises yet. Add your first one.</p>}

      <ol className="space-y-3">
        <AnimatePresence initial={false} mode="popLayout">
        {rows.map((r, i) => { const g = info[i]; const hint = hints.get(r.exerciseId); return (
          <motion.li key={r.id} layout="position" {...SLIDE} className={`card p-4 ${g ? "ss-card" : ""} ${r.linkNext ? "ss-linked" : ""}`} data-group={g ? g.letter : undefined} data-testid="routine-row">
            <div className="relative flex items-start gap-3">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div key={r.exerciseId} {...SLIDE} className="flex min-w-0 grow items-start gap-3" data-testid="row-exercise">
                  <ExerciseImage id={r.exerciseId} className="h-14 w-14" />
                  <div className="min-w-0 grow">
                    {g && <p className="ss-badge" data-testid="ss-badge">{g.name} {g.letter}{g.place}</p>}
                    <button type="button" onClick={() => setSheetId(r.exerciseId)} className="block max-w-full truncate text-left font-semibold text-text-dark hover:underline dark:text-darkmode-text-dark">{r.lite.name}</button>
                    <p className="truncate text-sm text-text-light dark:text-darkmode-text-light">{r.lite.muscles} · {r.lite.equipment}</p>
                    {hint && <button type="button" className="row-hint" data-testid="row-hint" onClick={() => setTray(r.id)}>▲ Better option: {hint.toLowerCase()}</button>}
                  </div>
                </motion.div>
              </AnimatePresence>
              <div className="flex shrink-0 gap-1 text-sm">
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="px-2 py-1 disabled:opacity-30">↑</button>
                <button type="button" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="px-2 py-1 disabled:opacity-30">↓</button>
                <button type="button" onClick={() => setTray((t) => (t === r.id ? null : r.id))} aria-expanded={tray === r.id} className="px-2 py-1 underline" data-testid="swap-open">Swap</button>
                <button type="button" onClick={() => { const clear = linksToClearAfterRemove(rows, r.id); setRows((c) => c.filter((x) => x.id !== r.id).map((x) => (clear.includes(x.id) ? { ...x, linkNext: false } : x))); if (tray === r.id) setTray(null); start(() => removeRoutineExercise(r.id)); }} className="px-2 py-1 text-red-700 dark:text-red-400" aria-label={`Remove ${r.lite.name}`}>Remove</button>
              </div>
            </div>
            <AnimatePresence initial={false}>
              {tray === r.id && (
                <SwapTray key="tray" rows={rows} index={i} onApply={(o) => applySwap(r.id, o)} onBrowse={() => setPicker({ mode: "replace", id: r.id })} onClose={() => setTray(null)} />
              )}
            </AnimatePresence>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="text-sm">Sets<input className="form-input !px-3 !py-2" inputMode="numeric" value={r.sets} onChange={(e) => patch(r.id, { sets: num(e.target.value, 1, 15, 1) })} /></label>
              <label className="text-sm">{r.lite.timed ? "Min sec" : "Min reps"}<input className="form-input !px-3 !py-2" inputMode="numeric" value={r.repsMin} onChange={(e) => { const v = num(e.target.value, 1, 200, 1); patch(r.id, { repsMin: v, repsMax: Math.max(v, r.repsMax) }); }} /></label>
              <label className="text-sm">{r.lite.timed ? "Max sec" : "Max reps"}<input className="form-input !px-3 !py-2" inputMode="numeric" value={r.repsMax} onChange={(e) => { const v = num(e.target.value, 1, 200, 1); patch(r.id, { repsMax: v, repsMin: Math.min(v, r.repsMin) }); }} /></label>
              <div>
                <label className="text-sm">{g?.last ? "Rest after group (sec)" : "Rest (sec)"}<input className="form-input !px-3 !py-2 disabled:opacity-60" inputMode="numeric" placeholder={r.linkNext ? "none: next exercise" : "auto"} disabled={r.linkNext} value={r.linkNext ? "" : r.restSeconds ?? ""} onChange={(e) => patch(r.id, { restSeconds: e.target.value === "" ? null : num(e.target.value, 10, 900, 90) })} /></label>
                {(() => {
                  const sg = suggestOf(i); if (sg == null) return null;
                  return (
                    <p className="mt-1 text-xs text-text-light dark:text-darkmode-text-light" data-testid="rest-hint">
                      {r.restSeconds == null ? `Auto: ${fmtRest(sg)} for your goal` : r.restSeconds === sg ? `Suggested for your goal: ${fmtRest(sg)} ✓` : <>Suggested for your goal: {fmtRest(sg)}. <button type="button" className="font-bold underline decoration-2 underline-offset-2" aria-label={`Use it: the suggested rest of ${fmtRest(sg)} for ${r.lite.name}`} onClick={() => patch(r.id, { restSeconds: sg })} data-testid="rest-use">Use it</button></>}
                    </p>
                  );
                })()}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
              {i < rows.length - 1 && (
                <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" className="h-4 w-4" checked={r.linkNext} onChange={(e) => patch(r.id, { linkNext: e.target.checked })} data-testid="link-next" />
                  Superset with next exercise
                </label>
              )}
              <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-semibold" title="One arm or one leg at a time: the workout gives the left and the right side their own weight and reps">
                <input type="checkbox" className="h-4 w-4" checked={r.perSide} onChange={(e) => patch(r.id, { perSide: e.target.checked })} data-testid="per-side-row" />
                Each side separately
              </label>
            </div>
            <RoutineVersions rowId={r.id} exerciseId={r.exerciseId} name={r.lite.name} alts={r.alts ?? []} onSet={(list) => setRows((cur) => cur.map((x) => (x.id === r.id ? { ...x, alts: list } : x)))} onBrowse={() => setPicker({ mode: "version", id: r.id })} />
          </motion.li>
        ); })}
        </AnimatePresence>
      </ol>
      {restChanges.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="rest-all">
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={useSuggestedRest}>Set the suggested rest on {restChanges.length === 1 ? "1 exercise" : `${restChanges.length} exercises`}</button>
          <p className="text-sm text-text-light dark:text-darkmode-text-light">Worked out from each exercise and your goal. <Link href="/exercises/methods#rest" className="underline">How</Link></p>
        </div>
      )}
      {rows.length > 1 && <p className="mt-3 text-sm text-text-light dark:text-darkmode-text-light">A superset is two exercises back to back with no rest between them. <Link href="/exercises/methods#superset" className="underline">What the research says</Link>. Moving an exercise unlinks it from its neighbours.</p>}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-outline-primary" onClick={() => setPicker({ mode: "add" })}>+ Add exercise</button>
          <button type="button" className="btn btn-outline-primary" onClick={() => setPicker({ mode: "add", tab: "map" })} data-testid="add-by-map">Pick on body map</button>
        </span>
        {confirmDelete ? (
          <span className="flex items-center gap-3 text-sm">Delete this workout?
            <button type="button" className="btn btn-sm border-red-600 bg-red-600 text-white" onClick={async () => { await deleteRoutine(routineId); router.replace("/workouts"); }}>Yes, delete</button>
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
          </span>
        ) : <button type="button" className="text-sm text-red-700 underline dark:text-red-400" onClick={() => setConfirmDelete(true)}>Delete workout</button>}
      </div>
      <p className="mt-4 text-sm text-text-light dark:text-darkmode-text-light" aria-live="polite">{pending ? "Saving…" : "All changes are saved automatically."}</p>

      <ExerciseSheet exerciseId={sheetId} onClose={() => setSheetId(null)} onOpen={setSheetId} />
      {picker && <ExercisePicker title={picker.mode === "add" ? "Add exercises" : picker.mode === "version" ? "Other equipment for this exercise" : "Swap exercise"} onPick={pick} multi={picker.mode === "add"} have={rows.map((r) => r.exerciseId)} startTab={picker.mode === "add" ? picker.tab : undefined} onClose={() => setPicker(null)} />}
    </div>
    </MotionConfig>
  );
}
