"use client";

import { addWorkoutExercise, addWorkoutSet, discardWorkout, finishWorkout, removeWorkoutExercise, removeWorkoutSet, renameWorkout, replaceWorkoutExercise, skipWorkoutSets, updateWorkoutExercise, updateWorkoutSet } from "@/app/actions/workouts";
import type { SwapOption } from "@/lib/swap";
import type { ExerciseLite } from "@/lib/exercises";
import { REST_CLASS_LABEL, restForClass, restForGroup } from "@/lib/rest";
import { fromDisplay, toDisplay, type Units } from "@/lib/units";
import { useRouter } from "next/navigation";
import { MusicSheet } from "./MusicLinks";
import type { MusicItem } from "@/lib/music";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { looksOneSided, sideNumbers, sidesDiffer, type Side } from "@/lib/sides";
import { soundAddSet, soundFinish, soundKind, soundMinus15, soundPlus15, soundRemoveSet, soundRestOver, soundSetDone, soundSkip, soundUntick, unlockAudio, vibrate, VIBRATE_REST_OVER, VIBRATE_SET, type FeedbackPrefs } from "@/lib/feedback";
import ExerciseImage from "./ExerciseImage";
import ExercisePicker, { type PickerTab } from "./ExercisePicker";
import ExerciseSheet from "./ExerciseSheet";
import PlateCalc from "./PlateCalc";
import SwapTray from "./SwapTray";
import { suggestNext } from "@/lib/plate-calc";
import { groupInfo, linksToClearAfterRemove } from "@/lib/superset";

/** `weight` and `reps` are the whole set, or the LEFT side when the exercise is logged per side; `weightR` and `repsR` are the right side (empty otherwise). */
export type TSet = { id: string; kind: string; weight: string; reps: string; weightR: string; repsR: string; done: boolean };
export type PastSet = { weightKg: number | null; reps: number | null; weightKgR?: number | null; repsR?: number | null; kind: string };
export type TExercise = { id: string; exerciseId: string; lite: ExerciseLite; restSeconds: number | null; repsMin: number; repsMax: number; note: string; linkNext: boolean; perSide: boolean; sets: TSet[]; prev: PastSet[]; earlier?: PastSet[][] };
export type TWorkout = { id: string; name: string; startedAt: number; exercises: TExercise[] };

const KINDS = ["normal", "warmup", "drop", "restpause", "failure", "skipped"] as const;
const KIND_LABEL: Record<string, string> = { warmup: "W", drop: "D", restpause: "R", failure: "F", skipped: "S" };
const KIND_NAME: Record<string, string> = { normal: "normal set", warmup: "warm-up", drop: "drop set", restpause: "rest-pause", failure: "to failure", skipped: "skipped" };
/** A skipped set was not done (too tired, no time): it is never counted in volume, records or recovery. */
const isSkipped = (s: Pick<TSet, "kind">) => s.kind === "skipped";
type Rx = { sets: number; repsMin: number; repsMax: number; restSeconds: number | null };
const SLIDE = { initial: { opacity: 0, x: 44 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -44 }, transition: { duration: 0.26, ease: "easeOut" as const } };
const REST_PRESETS = [30, 45, 60, 90, 120, 150, 180, 240, 300];
const mmss = (s: number) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const parseNum = (v: string) => { const n = parseFloat(v.replace(",", ".")); return isNaN(n) ? null : n; };
/** Weight box: digits, one decimal point (or comma) and a minus sign at the start (assisted machines use a minus). Nothing else gets in. */
const cleanWeight = (v: string) => { const neg = v.trimStart().startsWith("-"); const body = v.replace(/[^0-9.,]/g, ""); const i = body.search(/[.,]/); const one = i < 0 ? body : body.slice(0, i + 1) + body.slice(i + 1).replace(/[.,]/g, ""); return (neg ? "-" : "") + one; };
const dispW = (kg: number | null, units: Units) => { const v = toDisplay(kg, units); return v == null ? "" : String(v); };

const toReps = (v: string) => { const n = parseNum(v); return n == null ? null : Math.round(n); };
type Numbers = Pick<TSet, "weight" | "reps" | "weightR" | "repsR">;
/** The numbers of a set the way the server stores them (kg, whole reps). The right side only goes along for an exercise logged per side. */
const nums = (e: TExercise, s: Numbers, units: Units) => ({
  weightKg: fromDisplay(parseNum(s.weight), units), reps: toReps(s.reps),
  ...(e.perSide ? { weightKgR: fromDisplay(parseNum(s.weightR), units), repsR: toReps(s.repsR) } : {}),
});

/** A set only counts once it has what it needs: reps (or seconds), plus a weight unless the move is bodyweight. Per side: both sides need them. */
const needsWeight = (e: TExercise) => !e.lite.timed && e.lite.equipment !== "Bodyweight" && e.lite.equipment !== "No equipment";
const missingOf = (e: TExercise, weight: string, reps: string) => ({
  weight: needsWeight(e) && (parseNum(weight) ?? 0) === 0, // a minus weight is fine (assisted machines)
  reps: !((parseNum(reps) ?? 0) > 0),
});
const missing = (e: TExercise, s: Numbers) => {
  const l = missingOf(e, s.weight, s.reps), r = e.perSide ? missingOf(e, s.weightR, s.repsR) : { weight: false, reps: false };
  return { weight: l.weight, reps: l.reps, weightR: r.weight, repsR: r.reps };
};
const isReady = (e: TExercise, s: Numbers) => { const m = missing(e, s); return !m.weight && !m.reps && !m.weightR && !m.repsR; };
/** What to tell the person when they tick a set that is not complete. */
function missingText(e: TExercise, m: ReturnType<typeof missing>) {
  const unit = e.lite.timed ? "seconds" : "reps";
  const what = (w: boolean, r: boolean) => (w && r ? `weight and ${unit}` : w ? "weight" : unit);
  if (!e.perSide) return `Enter the ${what(m.weight, m.reps)} first.`;
  const left = m.weight || m.reps, right = m.weightR || m.repsR;
  if (left && right) { const a = what(m.weight, m.reps), b = what(m.weightR, m.repsR); return a === b ? `Enter the ${a} for both sides first.` : `Enter the left ${a} and the right ${b} first.`; }
  return `Enter the ${left ? "left" : "right"} ${left ? what(m.weight, m.reps) : what(m.weightR, m.repsR)} first.`;
}

/** A gentle line under the workout name that follows how far along you are. */
function moodLine(done: number, total: number, skipped = 0) {
  if (total === 0 && skipped > 0) return "Skipping is fine. Listening to your body is part of training.";
  if (total === 0) return "Add an exercise whenever you feel like it.";
  if (done === 0) return "Easy does it. Start whenever you're ready.";
  const f = done / total;
  if (f >= 1) return "All done. Lovely work. Finish when you're ready.";
  if (f >= 0.75) return "Nearly there. You're making this look easy.";
  if (f >= 0.4) return "Nice rhythm. Keep it smooth.";
  return "Good start. Breathe and keep going.";
}
const exComplete = (e: TExercise) => e.sets.length > 0 && e.sets.some((s) => s.done) && e.sets.every((s) => s.done || isSkipped(s));
const exSkipped = (e: TExercise) => e.sets.length > 0 && e.sets.every(isSkipped);
/** Working sets still to do: not ticked, not skipped, not a warm-up. */
const unresolved = (e: TExercise) => e.sets.filter((s) => !s.done && !isSkipped(s) && s.kind !== "warmup").length;

function DoneCheck({ done, burst }: { done: boolean; burst: boolean }) {
  return (
    <span className="relative flex h-full w-full items-center justify-center">
      {burst && <motion.span aria-hidden className="absolute inset-0 bg-primary dark:bg-darkmode-primary" initial={{ opacity: 0.35 }} animate={{ opacity: 0 }} transition={{ duration: 0.4, ease: "easeOut" }} />}
      <svg viewBox="0 0 24 24" className="relative h-5 w-5" fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" opacity={done ? 0 : 0.45} />
        {done && <motion.path key={burst ? "draw" : "still"} d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" initial={burst ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 0.32, ease: "easeOut", delay: burst ? 0.08 : 0 }} />}
      </svg>
    </span>
  );
}

export default function WorkoutTracker({ initial, units, defaultRest, goal, prefs, music = [] }: { music?: MusicItem[]; initial: TWorkout; units: Units; defaultRest: number; goal: string | null; prefs: FeedbackPrefs }) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [exs, setExs] = useState(initial.exercises);
  const [now, setNow] = useState(() => Date.now());
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [autoRest, setAutoRest] = useState(true);
  const [picker, setPicker] = useState<null | { mode: "add"; tab?: PickerTab } | { mode: "replace"; id: string }>(null);
  /** exercises added from the open picker are saved one after the other, so their places in the list never clash */
  const adding = useRef<Promise<unknown>>(Promise.resolve());
  const [swapFor, setSwapFor] = useState<string | null>(null);
  const [restFor, setRestFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | "finish" | "discard">(null);
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [plateFor, setPlateFor] = useState<string | null>(null);
  const [burst, setBurst] = useState<string | null>(null);
  const [nudge, setNudge] = useState<{ id: string; weight: boolean; reps: boolean; weightR: boolean; repsR: boolean; text: string } | null>(null);
  const [error, setError] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  /** Why "Each side" would not switch off, shown on the exercise itself (the pop-up hint is hidden while the rest timer is on screen, which is right after a set is ticked). */
  const [sideNote, setSideNote] = useState<{ id: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const beeped = useRef(false);

  const prefsRef = useRef(prefs);
  useEffect(() => { prefsRef.current = prefs; }, [prefs]);
  /** Play one of the action sounds, if sounds are on. */
  const fx = (f: (volume: number) => void) => { const pr = prefsRef.current; if (pr.soundEnabled) { unlockAudio(); f(pr.soundVolume); } };
  const restOverFeedback = () => {
    const pr = prefsRef.current;
    if (pr.soundEnabled) soundRestOver(pr.soundVolume);
    if (pr.vibrationEnabled) vibrate(VIBRATE_REST_OVER);
  };

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);

  // keep the screen awake during the workout so the rest timer and its alarm keep running
  useEffect(() => {
    if (!prefs.keepAwake || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null; let cancelled = false;
    const grab = async () => { try { lock = await navigator.wakeLock.request("screen"); if (cancelled) void lock.release(); } catch { /* not allowed */ } };
    const onVis = () => { if (document.visibilityState === "visible") void grab(); };
    void grab(); document.addEventListener("visibilitychange", onVis);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onVis); void lock?.release(); };
  }, [prefs.keepAwake]);
  useEffect(() => {
    if (rest && now >= rest.endsAt) { if (!beeped.current) { beeped.current = true; restOverFeedback(); } const t = setTimeout(() => setRest(null), 2500); return () => clearTimeout(t); }
    if (rest) beeped.current = false;
  }, [now, rest]);

  const mut = useCallback((weId: string, fn: (e: TExercise) => TExercise) => setExs((cur) => cur.map((e) => (e.id === weId ? fn(e) : e))), []);
  const mutSet = (weId: string, setId: string, patch: Partial<TSet>) => mut(weId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));

  const restOf = (e: TExercise) => e.restSeconds ?? defaultRest;

  function toggleDone(e: TExercise, s: TSet) {
    const done = !s.done;
    unlockAudio();
    if (done) {
      const m = missing(e, s);
      if (m.weight || m.reps || m.weightR || m.repsR) {
        setNudge({ id: s.id, ...m, text: missingText(e, m) }); window.setTimeout(() => setNudge((n) => (n?.id === s.id ? null : n)), 2600);
        return;
      }
      if (prefs.soundEnabled) soundSetDone(prefs.soundVolume);
      if (prefs.vibrationEnabled) vibrate(VIBRATE_SET);
      setBurst(s.id); window.setTimeout(() => setBurst((b) => (b === s.id ? null : b)), 800);
    }
    setNudge(null);
    mutSet(e.id, s.id, { done });
    updateWorkoutSet(s.id, { done, ...nums(e, s, units) });
    // in a superset there is no rest until the last exercise of the group: go straight to the partner while it still has sets to do
    const at = exs.findIndex((x) => x.id === e.id), partner = e.linkNext ? exs[at + 1] : undefined;
    const goNext = !!partner && partner.sets.some((x) => !x.done && x.kind !== "warmup" && !isSkipped(x));
    if (done && goNext) { setRest(null); setHint(`Superset: now ${partner!.lite.name}. No rest.`); window.setTimeout(() => setHint(null), 4000); }
    else if (done && autoRest && s.kind !== "warmup") { const total = restOf(e); beeped.current = false; setHint(null); setRest({ endsAt: Date.now() + total * 1000, total }); }
    if (!done) { setRest(null); setHint(null); fx(soundUntick); }
  }
  /** Editing a checked set so it is no longer complete (weight or reps cleared) takes the check off again. */
  function editSet(e: TExercise, s: TSet, patch: Partial<Numbers>) {
    // per side: the right side follows the left while it is still empty or the same, so only the side that differs needs typing
    const full = { ...patch };
    if (e.perSide) {
      if (patch.weight !== undefined && (s.weightR === "" || s.weightR === s.weight)) full.weightR = patch.weight;
      if (patch.reps !== undefined && (s.repsR === "" || s.repsR === s.reps)) full.repsR = patch.reps;
    }
    const stillOk = isReady(e, { ...s, ...full });
    if (s.done && !stillOk) { mutSet(e.id, s.id, { ...full, done: false }); updateWorkoutSet(s.id, { done: false }); }
    else mutSet(e.id, s.id, full);
    if (nudge?.id === s.id) setNudge(null);
  }
  /** Tap on "Previous": use those numbers for this set (for one side when the exercise is per side). */
  function fillFromLast(e: TExercise, s: TSet, side: Side | null, p: PastSet | undefined) {
    if (!p || s.done) return;
    const n = sideNumbers(p, side), w = n.weightKg ? dispW(n.weightKg, units) : null, r = n.reps != null ? String(n.reps) : null;
    const patch: Partial<Numbers> = side === "R" ? { weightR: w ?? s.weightR, repsR: r ?? s.repsR } : { weight: w ?? s.weight, reps: r ?? s.reps };
    mutSet(e.id, s.id, patch);
    updateWorkoutSet(s.id, nums(e, { ...s, ...patch }, units));
  }
  /** Put a weight (and, if the set has none yet, a rep target) on every set that is not done or a warm-up. Per side: on both sides. */
  function applyWeight(e: TExercise, w: number, reps?: number) {
    const ws = String(Math.round(w * 100) / 100);
    const to = (s: TSet): TSet => ({ ...s, weight: ws, reps: reps && !s.reps ? String(reps) : s.reps, ...(e.perSide ? { weightR: ws, repsR: reps && !s.repsR ? String(reps) : s.repsR } : {}) });
    mut(e.id, (x) => ({ ...x, sets: x.sets.map((s) => (s.done || s.kind === "warmup" || isSkipped(s) ? s : to(s))) }));
    for (const s of e.sets) {
      if (s.done || s.kind === "warmup" || isSkipped(s)) continue;
      updateWorkoutSet(s.id, nums(e, to(s), units));
    }
  }
  const plateEx = exs.find((x) => x.id === plateFor);
  function cycleKind(e: TExercise, s: TSet) {
    // a set that is already ticked cannot be skipped, so "skipped" is left out of its cycle
    const order: readonly string[] = s.done ? KINDS.filter((k) => k !== "skipped") : KINDS;
    const kind = order[(order.indexOf(s.kind) + 1) % order.length];
    fx(soundKind); mutSet(e.id, s.id, kind === "skipped" ? { kind, done: false } : { kind }); updateWorkoutSet(s.id, { kind });
    if (kind === "skipped") setNudge(null);
  }
  /** Too tired for the next sets: every set not done yet becomes skipped. No rest timer, nothing counted. */
  function skipRest(e: TExercise) {
    fx(soundKind); setRest(null); setNudge(null);
    mut(e.id, (x) => ({ ...x, sets: x.sets.map((s) => (s.done ? s : { ...s, kind: "skipped" })) }));
    skipWorkoutSets(e.id, true);
  }
  function undoSkip(e: TExercise, s?: TSet) {
    fx(soundKind);
    if (s) { mutSet(e.id, s.id, { kind: "normal" }); updateWorkoutSet(s.id, { kind: "normal" }); return; }
    mut(e.id, (x) => ({ ...x, sets: x.sets.map((y) => (isSkipped(y) ? { ...y, kind: "normal" } : y)) }));
    skipWorkoutSets(e.id, false);
  }
  async function addSet(e: TExercise) {
    fx(soundAddSet);
    const row = await addWorkoutSet(e.id); if (!row) return;
    mut(e.id, (x) => ({ ...x, sets: [...x.sets, ...toTSets([row])] }));
  }
  function removeSet(e: TExercise, s: TSet) { fx(soundRemoveSet); mut(e.id, (x) => ({ ...x, sets: x.sets.filter((y) => y.id !== s.id) })); removeWorkoutSet(s.id); }

  const toTSets = (list: { id: string; kind: string; weightKg: number | null; reps: number | null; weightKgR?: number | null; repsR?: number | null }[]): TSet[] =>
    list.map((n) => ({ id: n.id, kind: n.kind, weight: dispW(n.weightKg, units), reps: n.reps == null ? "" : String(n.reps), weightR: dispW(n.weightKgR ?? null, units), repsR: n.repsR == null ? "" : String(n.repsR), done: false }));

  /** Switch "each side separately" on or off for one exercise. On: the right side starts equal to the left. Off: the right side goes, unless a finished set has different numbers on the two sides. */
  async function setPerSide(e: TExercise, on: boolean) {
    const differs = (s: TSet) => s.done && sidesDiffer(nums(e, s, units)); // the same rule the server applies
    if (!on && e.sets.some(differs)) { noteSide(e.id, "Finished sets have different left and right numbers, so this stays on."); return; }
    fx(soundKind);
    const before = e;
    setSideNote(null);
    mut(e.id, (x) => ({ ...x, perSide: on, sets: x.sets.map((s) => (on ? { ...s, weightR: s.weightR || s.weight, repsR: s.repsR || s.reps } : { ...s, weightR: "", repsR: "" })) }));
    const r = await updateWorkoutExercise(e.id, { perSide: on });
    if (!r.ok) { mut(e.id, () => before); noteSide(e.id, r.error); }
  }
  const noteSide = (id: string, text: string) => { setSideNote({ id, text }); window.setTimeout(() => setSideNote((n) => (n && n.id === id && n.text === text ? null : n)), 6000); };
  const flash = (text: string) => { setHint(text); window.setTimeout(() => setHint((h) => (h === text ? null : h)), 3500); };

  /** Put another exercise in place of this one. Sets already ticked stay with the old exercise; the sets still to do move to the new one. Returns the id of the row that now holds the new exercise. */
  async function replaceWith(e: TExercise, exerciseId: string, rx?: Rx): Promise<string | null> {
    const r = await replaceWorkoutExercise(e.id, exerciseId, rx); if (!r) return null;
    const row = r.row;
    setExs((cur) => {
      const i = cur.findIndex((x) => x.id === e.id); if (i < 0) return cur;
      const old = cur[i];
      const fresh: TExercise = { ...old, id: row.id, exerciseId, lite: row.lite, prev: row.prev, earlier: undefined, repsMin: row.repsMin ?? old.repsMin, repsMax: row.repsMax ?? old.repsMax, restSeconds: row.restSeconds, linkNext: row.linkNext, perSide: row.perSide, sets: toTSets(row.sets) };
      if (!r.split) return cur.map((x, j) => (j === i ? fresh : x));
      return [...cur.slice(0, i), { ...old, linkNext: false, sets: old.sets.filter((s) => s.done || isSkipped(s)) }, { ...fresh, note: "" }, ...cur.slice(i + 1)];
    });
    return row.id;
  }

  /** Adding keeps the picker open (so several exercises can be added in a row) and says whether it saved; swapping closes it. */
  function pick(l: ExerciseLite): Promise<boolean> | void {
    const p = picker; if (!p) return;
    if (p.mode === "add") {
      const run = adding.current.catch(() => {}).then(async () => {
        const r = await addWorkoutExercise(initial.id, l.id); if (!r) return false;
        setExs((cur) => [...cur, { id: r.id, exerciseId: r.exerciseId, lite: r.lite, restSeconds: r.restSeconds, repsMin: r.repsMin, repsMax: r.repsMax, note: "", linkNext: false, perSide: r.perSide, prev: r.prev, sets: toTSets(r.sets) }]);
        return true;
      });
      adding.current = run;
      return run;
    }
    setPicker(null);
    const e = exs.find((x) => x.id === p.id); if (!e) return;
    setSwapFor(null);
    void replaceWith(e, l.id);
  }

  /** From the swap slider: one exercise, or a superset (the exercise becomes the first of two done back to back). */
  async function applyTray(e: TExercise, ei: number, o: SwapOption) {
    const [a, b] = o.items;
    const sup = o.kind === "superset" && !!b;
    const id = await replaceWith(e, a.exerciseId, { sets: a.sets, repsMin: a.repsMin, repsMax: a.repsMax, restSeconds: sup ? null : a.restSeconds });
    if (!id) return;
    if (sup) {
      const added = await addWorkoutExercise(initial.id, b.exerciseId, { sets: b.sets, repsMin: b.repsMin, repsMax: b.repsMax, restSeconds: b.restSeconds }, ei + 1 + (id !== e.id ? 1 : 0));
      if (added) {
        await updateWorkoutExercise(id, { linkNext: true });
        setExs((cur) => {
          const next = [...cur];
          next.splice(Math.min(added.at, next.length), 0, { id: added.id, exerciseId: added.exerciseId, lite: added.lite, restSeconds: added.restSeconds, repsMin: added.repsMin, repsMax: added.repsMax, note: "", linkNext: false, perSide: added.perSide, prev: added.prev, sets: toTSets(added.sets) });
          return next.map((x) => (x.id === id ? { ...x, linkNext: true } : x));
        });
      }
    }
    setSwapFor(null);
    flash(sup ? `Swapped in ${a.name} + ${b.name} as a superset.` : `Swapped in ${a.name}.`);
  }
  const swapRows = () => exs.map((x) => ({ exerciseId: x.exerciseId, sets: Math.max(1, x.sets.filter((s) => s.kind !== "warmup" && !isSkipped(s)).length), repsMin: x.repsMin, repsMax: x.repsMax, restSeconds: x.restSeconds, linkNext: x.linkNext }));

  const done = exs.flatMap((e) => e.sets.filter((s) => s.done && s.kind !== "warmup").map((s) => ({ e, s })));
  const sideKg = (w: string, r: string) => Math.max(0, fromDisplay(parseNum(w), units) ?? 0) * (parseNum(r) ?? 0);
  const volumeKg = done.reduce((a, { e, s }) => a + (e.lite.timed ? 0 : sideKg(s.weight, s.reps) + (e.perSide ? sideKg(s.weightR, s.repsR) : 0)), 0);
  const volumeDisp = Math.round(toDisplay(volumeKg, units) ?? 0);
  const totalDone = exs.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const skippedCount = exs.reduce((a, e) => a + e.sets.filter(isSkipped).length, 0);
  const totalSets = exs.reduce((a, e) => a + e.sets.filter((s) => !isSkipped(s)).length, 0); // sets still in play: skipped ones are out
  const unchecked = totalSets - totalDone;

  async function finish() {
    setBusy(true); setError("");
    const r = await finishWorkout(initial.id);
    setBusy(false);
    if (!r.ok) { setError(r.error); setConfirm(null); return; }
    fx(soundFinish);
    router.replace("/history?done=1");
  }
  async function discard() { setBusy(true); await discardWorkout(initial.id); router.replace("/dashboard"); }

  const remaining = rest ? Math.max(0, (rest.endsAt - now) / 1000) : 0;
  const info = groupInfo(exs);
  /** The rest that suits this exercise and the goal (rest.ts). After a superset it is the longest of the group's, because the rest comes once, after the last exercise. */
  const suggestOf = (ei: number): { seconds: number; label: string } | null => {
    const e = exs[ei], g = info[ei];
    if (!e || e.linkNext) return null;
    const members = g?.last ? exs.slice(ei - g.place + 1, ei + 1) : [e];
    const seconds = restForGroup(members.map((m) => m.lite.rc), goal);
    const hardest = members.reduce((a, m) => (restForClass(m.lite.rc, goal) > restForClass(a.lite.rc, goal) ? m : a), members[0]);
    return { seconds, label: members.length > 1 ? `the longest rest in the group, set by ${hardest.lite.name}` : REST_CLASS_LABEL[e.lite.rc].toLowerCase() };
  };
  const setRestTo = (e: TExercise, seconds: number) => { mut(e.id, (x) => ({ ...x, restSeconds: seconds })); updateWorkoutExercise(e.id, { restSeconds: seconds }); };

  return (
    <MotionConfig reducedMotion="user">
    <div className="pb-28">
      <div className="session-bar sticky top-14 z-20 -mx-4 bg-body/95 px-4 pb-4 pt-3 backdrop-blur dark:bg-darkmode-body/95 lg:top-0">
        <div className="flex items-center gap-3">
          <span className="live-dot shrink-0" role="img" aria-label="Workout in progress" />
          <h1 className="sr-only">Workout: {name}</h1>
          <input aria-label="Workout name" className="min-w-0 grow !border-0 !bg-transparent !p-0 !shadow-none font-secondary text-2xl font-extrabold text-text-dark outline-none focus:underline dark:text-darkmode-text-dark" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && renameWorkout(initial.id, name)} />
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setConfirm("finish")}>Finish</button>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={moodLine(totalDone, totalSets, skippedCount)} className="mood mt-0.5" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>{moodLine(totalDone, totalSets, skippedCount)}</motion.p>
        </AnimatePresence>
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm">
        <dl className="contents">
          <div><dt className="sr-only">Time</dt><dd className="timer-chip" suppressHydrationWarning>{mmss((now - initial.startedAt) / 1000)}</dd></div>
          <div className="stat-pill"><dt className="text-text-light dark:text-darkmode-text-light">Volume</dt><dd><b>{volumeDisp}</b> {units}</dd></div>
          <div className="stat-pill"><dt className="text-text-light dark:text-darkmode-text-light">Sets</dt><dd><b>{totalDone}/{totalSets}</b></dd></div>
          {skippedCount > 0 && <div className="stat-pill" data-testid="skipped-pill"><dt className="text-text-light dark:text-darkmode-text-light">Skipped</dt><dd><b>{skippedCount}</b></dd></div>}
        </dl>
          <MusicSheet links={music} />
          <label className="stat-pill ml-auto cursor-pointer"><input type="checkbox" checked={autoRest} onChange={(e) => { setAutoRest(e.target.checked); if (!e.target.checked) setRest(null); }} /> Rest timer</label>
        </div>
        <div className="pace mt-3" aria-hidden>
          <motion.div className="pace-fill" initial={false} animate={{ width: `${totalSets ? Math.max(4, (totalDone / totalSets) * 100) : 4}%` }} transition={{ type: "spring", stiffness: 120, damping: 18 }}>
            <span className="pace-knob" />
          </motion.div>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}

      <ol className="mt-5 space-y-6">
        <AnimatePresence initial={false}>
        {exs.map((e, ei) => (
          <motion.li key={e.id} layout="position" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.18 } }} transition={{ type: "spring", stiffness: 380, damping: 32 }} className={`ex-card ${exComplete(e) ? "is-complete" : ""} ${info[ei] ? "ss-card" : ""} ${e.linkNext ? "ss-linked" : ""}`} data-tone={(ei % 5) + 1} data-group={info[ei]?.letter}>
            <div className="relative flex items-center gap-3 p-3.5">
              <AnimatePresence initial={false} mode="popLayout">
              <motion.div key={e.exerciseId} {...SLIDE} className="flex min-w-0 grow items-center gap-3" data-testid="ex-head">
              <ExerciseImage id={e.exerciseId} className="ex-photo h-14 w-14" />
              <div className="min-w-0 grow">
                {info[ei] && <p className="ss-badge" data-testid="ss-badge">{info[ei]!.name} {info[ei]!.letter}{info[ei]!.place}</p>}
                <button type="button" onClick={() => setSheetId(e.exerciseId)} className="block max-w-full truncate text-left font-secondary text-lg font-bold text-text-dark hover:underline dark:text-darkmode-text-dark">{e.lite.name}</button>
                <p className="flex items-center gap-2 truncate text-xs text-text-light dark:text-darkmode-text-light"><AnimatePresence>{exComplete(e) && <motion.span key="done" className="chip-done" initial={{ scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 420, damping: 16 }}>✓ done</motion.span>}</AnimatePresence>{exSkipped(e) && <span className="chip-skip">skipped</span>}<span className="truncate">{e.lite.muscles} · target {e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin}–${e.repsMax}`}{e.lite.timed ? " s" : " reps"}</span></p>
              </div>
              </motion.div>
              </AnimatePresence>
              <button type="button" onClick={() => setRestFor(restFor === e.id ? null : e.id)} className="soft-btn shrink-0 !px-3 !py-1 text-sm tabular-nums" aria-label={e.linkNext ? "Superset options" : `Rest time ${mmss(restOf(e))}. Change`}>{e.linkNext ? "⇄ next" : `⏱ ${mmss(restOf(e))}`}</button>
              <button type="button" onClick={() => setSwapFor((t) => (t === e.id ? null : e.id))} aria-expanded={swapFor === e.id} data-testid="swap-open" className="shrink-0 px-1 text-sm font-semibold underline decoration-2 underline-offset-4">Swap</button>
              <button type="button" onClick={() => { const clear = linksToClearAfterRemove(exs, e.id); setExs((c) => c.filter((x) => x.id !== e.id).map((x) => (clear.includes(x.id) ? { ...x, linkNext: false } : x))); removeWorkoutExercise(e.id); }} className="shrink-0 px-1 text-sm text-red-700 dark:text-red-400" aria-label={`Remove ${e.lite.name}`}>✕</button>
            </div>

            <AnimatePresence initial={false}>
              {swapFor === e.id && (
                <SwapTray key="tray" rows={swapRows()} index={ei} onApply={(o) => applyTray(e, ei, o)} onBrowse={() => { setSwapFor(null); setPicker({ mode: "replace", id: e.id }); }} onClose={() => setSwapFor(null)} />
              )}
            </AnimatePresence>

            {restFor === e.id && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2 dark:border-darkmode-border">
                {e.linkNext ? <span className="text-sm">No rest here: you go straight to the next exercise.</span> : (
                  <>
                    {(() => {
                      const sg = suggestOf(ei); if (!sg) return null;
                      return (
                        <p className="w-full text-sm" data-testid="rest-suggest">
                          <span className="text-text-light dark:text-darkmode-text-light">Suggested for your goal: </span><strong className="tabular-nums">{mmss(sg.seconds)}</strong>
                          <span className="text-text-light dark:text-darkmode-text-light"> ({sg.label}). </span>
                          {restOf(e) === sg.seconds ? <span className="font-semibold">You are using it.</span> : <button type="button" onClick={() => setRestTo(e, sg.seconds)} className="font-bold underline decoration-2 underline-offset-4" data-testid="rest-use">Use it</button>}
                        </p>
                      );
                    })()}
                    <span className="text-sm">{info[ei]?.last ? "Rest after the group:" : "Rest between sets:"}</span>
                    {[...new Set([...REST_PRESETS, restOf(e), suggestOf(ei)?.seconds ?? restOf(e)])].sort((a, b) => a - b).map((p) => (
                      <button key={p} type="button" aria-pressed={restOf(e) === p} onClick={() => setRestTo(e, p)}
                        className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors ${restOf(e) === p ? "bg-primary text-[color:var(--sk-ink)] dark:bg-darkmode-primary" : "bg-light dark:bg-darkmode-light"}`}>{mmss(p)}</button>
                    ))}
                  </>
                )}
                {ei < exs.length - 1 && (
                  <label className="flex w-full cursor-pointer items-center gap-2 pt-1 text-sm font-semibold">
                    <input type="checkbox" className="h-4 w-4" checked={e.linkNext} onChange={(ev) => { mut(e.id, (x) => ({ ...x, linkNext: ev.target.checked })); updateWorkoutExercise(e.id, { linkNext: ev.target.checked }); }} data-testid="link-next" />
                    Superset with next exercise
                  </label>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 px-3 pb-1">
              <input aria-label={`Note for ${e.lite.name}`} className="min-w-0 grow !border-0 !bg-transparent !px-1 !shadow-none py-1 text-sm placeholder:text-text-light focus:outline-none dark:placeholder:text-darkmode-text-light" placeholder="Add a note…" value={e.note} onChange={(ev) => mut(e.id, (x) => ({ ...x, note: ev.target.value }))} onBlur={() => updateWorkoutExercise(e.id, { note: e.note || null })} />
              <button type="button" aria-pressed={e.perSide} onClick={() => setPerSide(e, !e.perSide)} title="Log the left and the right side with their own weight and reps" data-testid="per-side"
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition-colors duration-200 ${e.perSide ? "bg-primary text-[color:var(--sk-ink)] dark:bg-darkmode-primary" : "bg-light dark:bg-darkmode-light"}`}>Each side<span aria-hidden>{e.perSide ? " ✓" : ""}</span></button>
            </div>
            {sideNote?.id === e.id && <p role="alert" className="px-4 pb-1 text-sm font-semibold text-red-700 dark:text-red-400" data-testid="per-side-note">{sideNote.text}</p>}
            {!e.perSide && looksOneSided(e.lite.name) && !e.sets.some((s) => s.done) && (
              <p className="px-4 pb-1 text-xs text-text-light dark:text-darkmode-text-light" data-testid="per-side-hint">One arm or one leg at a time? Tap “Each side” to log left and right on their own.</p>
            )}

            {!e.lite.timed && (() => {
              const sg = suggestNext(e.prev, e.repsMin, e.repsMax, units, (kg) => toDisplay(kg, units), ({ Dumbbell: "dumbbell", Kettlebell: "kettlebells", "EZ bar": "e-z curl bar" } as Record<string, string>)[e.lite.equipment] ?? null, e.earlier);
              const canPlates = e.lite.equipment === "Barbell";
              const open = e.sets.some((x) => !x.done && x.kind !== "warmup" && !isSkipped(x));
              if (!sg && !canPlates) return null;
              return (
                <div className="flex flex-wrap items-center gap-2 px-3 pb-2" data-testid="suggest-row">
                  {sg && (
                    <p className={`min-w-0 grow basis-52 rounded-xl px-3 py-1.5 text-sm ${sg.kind === "up" ? "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200" : sg.kind === "down" || sg.kind === "deload" ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "bg-[color:var(--sk-light)]"}`}>
                      <span aria-hidden>{sg.kind === "up" ? "↑ " : sg.kind === "down" || sg.kind === "deload" ? "↓ " : "→ "}</span>{sg.text}
                      {open && <button type="button" onClick={() => applyWeight(e, sg.weight, sg.reps)} className="ml-2 font-bold underline decoration-2 underline-offset-4">Use it</button>}
                    </p>
                  )}
                  {canPlates && <button type="button" onClick={() => setPlateFor(e.id)} className="soft-btn shrink-0 !px-3 !py-1 text-sm">Plates</button>}
                </div>
              );
            })()}

            <table className="set-table table-fixed text-center">
              <thead><tr className="text-[11px] font-bold uppercase tracking-wide text-text-light dark:text-darkmode-text-light">
                <th className="w-12 py-1 font-medium">Set</th><th className="py-1 font-medium">Previous</th>
                {!e.lite.timed && <th className="w-20 py-1 font-medium">{units}</th>}<th className="w-20 py-1 font-medium">{e.lite.timed ? "Sec" : "Reps"}</th><th className="w-14 py-1"><span className="sr-only">Done</span></th><th className="w-8"><span className="sr-only">Remove set</span></th>
              </tr></thead>
              <tbody>
                <AnimatePresence initial={false}>
                {e.sets.map((s, i) => {
                  const working = e.sets.slice(0, i + 1).filter((x) => x.kind === "normal" || x.kind === "failure").length;
                  const p = e.prev[Math.min(i, e.prev.length - 1)];
                  const skipped = isSkipped(s);
                  /** One cell of the row: a single entry, or for an exercise logged per side a left line over a right line. */
                  const cell = (render: (side: Side | null) => ReactNode) => (e.perSide
                    ? <div className="side-stack">{(["L", "R"] as const).map((sd) => <div key={sd} className="side-line">{render(sd)}</div>)}</div>
                    : render(null));
                  const word = (side: Side | null) => (side === "L" ? "left " : side === "R" ? "right " : "");
                  const of = (side: Side | null) => (side === "R" ? { weight: s.weightR, reps: s.repsR } : { weight: s.weight, reps: s.reps });
                  const bad = (side: Side | null, f: "weight" | "reps") => !!nudge && nudge.id === s.id && (side === "R" ? (f === "weight" ? nudge.weightR : nudge.repsR) : (f === "weight" ? nudge.weight : nudge.reps));
                  return (
                    <motion.tr key={s.id} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 28 }} transition={{ duration: 0.2 }} className={`set-row ${s.done ? "is-done" : ""} ${skipped ? "is-skipped" : ""}`}>
                      <td className="py-1.5"><button type="button" onClick={() => cycleKind(e, s)} aria-label={`Set ${i + 1}, ${KIND_NAME[s.kind] ?? s.kind}. Tap to change type`} className={`h-9 w-9 rounded font-secondary text-lg font-bold ${s.kind === "warmup" ? "text-amber-600" : s.kind === "drop" ? "text-purple-600" : s.kind === "restpause" ? "text-sky-700 dark:text-sky-400" : s.kind === "failure" ? "text-red-700" : skipped ? "text-text-light dark:text-darkmode-text-light" : "text-text-dark dark:text-darkmode-text-dark"}`}>{KIND_LABEL[s.kind] ?? working}</button></td>
                      {skipped ? (
                        <>
                          <td colSpan={e.lite.timed ? 2 : 3} className="px-2 text-left"><span className="skip-label">Skipped</span><button type="button" className="skip-undo" data-testid="undo-skip" onClick={() => undoSkip(e, s)} aria-label={`Undo skip, set ${i + 1}`}>Undo</button></td>
                          <td aria-hidden />
                        </>
                      ) : (
                        <>
                      <td className="px-1">{cell((side) => {
                        const pn = p ? sideNumbers(p, side) : null;
                        const has = !!pn && (pn.reps != null || !!pn.weightKg);
                        return (
                          <>
                            {side && <span className="side-chip text-text-dark dark:text-darkmode-text-dark" aria-hidden>{side}</span>}
                            {pn && has
                              ? <button type="button" onClick={() => fillFromLast(e, s, side, p)} disabled={s.done} title={side ? `Tap to use the ${word(side)}side numbers` : "Tap to use these numbers"} aria-label={side ? `Previous ${word(side)}side, tap to use it for set ${i + 1}` : undefined} className="w-full min-w-0 truncate rounded py-1 text-sm tabular-nums text-text-light enabled:hover:bg-light enabled:active:bg-light dark:text-darkmode-text-light dark:enabled:hover:bg-darkmode-light">{e.lite.timed ? `${pn.reps} s` : `${pn.weightKg ? `${dispW(pn.weightKg, units)} × ` : ""}${pn.reps}`}</button>
                              : <span className="text-sm text-text-light dark:text-darkmode-text-light">—</span>}
                          </>
                        );
                      })}</td>
                      {!e.lite.timed && <td className="px-1">{cell((side) => {
                        const pn = p ? sideNumbers(p, side) : null;
                        return <input aria-label={`Set ${i + 1} ${word(side)}weight`} className={`form-input set-input !px-1 !py-2 text-center font-secondary text-lg ${bad(side, "weight") ? "animate-shake !border-red-500" : ""}`} inputMode="decimal" pattern="-?[0-9]*[.,]?[0-9]*" autoComplete="off" value={of(side).weight} placeholder={pn?.weightKg ? dispW(pn.weightKg, units) : "0"} onFocus={(ev) => ev.target.select()} onChange={(ev) => editSet(e, s, side === "R" ? { weightR: cleanWeight(ev.target.value) } : { weight: cleanWeight(ev.target.value) })} onBlur={() => updateWorkoutSet(s.id, nums(e, s, units))} />;
                      })}</td>}
                      <td className="px-1">{cell((side) => (
                        <input aria-label={`Set ${i + 1} ${word(side)}${e.lite.timed ? "seconds" : "reps"}`} className={`form-input set-input !px-1 !py-2 text-center font-secondary text-lg ${bad(side, "reps") ? "animate-shake !border-red-500" : ""}`} inputMode="numeric" value={of(side).reps} placeholder={String(e.repsMin)} onFocus={(ev) => ev.target.select()} onChange={(ev) => editSet(e, s, side === "R" ? { repsR: ev.target.value.replace(/\D/g, "") } : { reps: ev.target.value.replace(/\D/g, "") })} onBlur={() => updateWorkoutSet(s.id, nums(e, s, units))} />
                      ))}</td>
                      <td className="px-1"><motion.button type="button" role="checkbox" aria-checked={s.done} aria-disabled={!s.done && !isReady(e, s)} aria-label={`Mark set ${i + 1} as done`} onClick={() => toggleDone(e, s)}
                        whileTap={{ scale: 0.88 }} animate={burst === s.id ? { scale: [1, 1.25, 1] } : { scale: 1 }} transition={{ duration: 0.35 }}
                        className={`set-check ${e.perSide ? "is-tall" : "h-10"} w-12 text-lg font-bold transition-colors duration-200 ${s.done ? "bg-primary text-[color:var(--sk-ink)] dark:bg-darkmode-primary" : isReady(e, s) ? "bg-transparent text-text-dark dark:text-darkmode-text-dark" : "bg-light text-text-light opacity-70 dark:bg-darkmode-light"}`}><DoneCheck done={s.done} burst={burst === s.id} /></motion.button></td>
                        </>
                      )}
                      <td><button type="button" onClick={() => removeSet(e, s)} aria-label={`Delete set ${i + 1}`} className="px-1 text-text-light hover:text-red-700">−</button></td>
                    </motion.tr>
                  );
                })}
                </AnimatePresence>
              </tbody>
            </table>
            {nudge && e.sets.some((x) => x.id === nudge.id) && <p role="alert" className="px-3 pb-1 text-sm font-semibold text-red-700 dark:text-red-400">{nudge.text}</p>}
            <div className="add-row">
              <button type="button" onClick={() => addSet(e)} className="add-set">+ Add set</button>
              {unresolved(e) > 0 && <button type="button" onClick={() => skipRest(e)} className="skip-set" data-testid="skip-rest">{e.sets.some((s) => s.done) ? "Skip the rest" : "Skip exercise"}</button>}
              {unresolved(e) === 0 && e.sets.some(isSkipped) && <button type="button" onClick={() => undoSkip(e)} className="skip-set" data-testid="unskip-all">Undo skipped</button>}
            </div>
          </motion.li>
        ))}
        </AnimatePresence>
      </ol>

      <div className="mt-6 space-y-3">
        <button type="button" className="btn btn-primary w-full !py-3.5 text-lg" onClick={() => setPicker({ mode: "add" })}>+ Add exercise</button>
        <button type="button" className="btn btn-outline-primary w-full" onClick={() => setPicker({ mode: "add", tab: "map" })} data-testid="add-by-map">Pick on body map</button>
        <button type="button" className="w-full py-2 text-sm text-red-700 underline dark:text-red-400" onClick={() => setConfirm("discard")}>Discard workout</button>
      </div>

      <AnimatePresence>
        {hint && !rest && (
          <motion.div key="hint" role="status" className="fixed inset-x-0 bottom-16 z-40 px-4 lg:bottom-4 lg:left-64" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.22, ease: "easeOut" }}>
            <p className="rest-card mx-auto max-w-xl px-4 py-3 font-secondary text-lg font-bold" data-testid="ss-hint">{hint}</p>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {rest && (
          <motion.div key="rest" className="fixed inset-x-0 bottom-16 z-40 px-4 lg:bottom-4 lg:left-64" role="timer" aria-live="off" initial={{ opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 40, scale: 0.96 }} transition={{ type: "spring", stiffness: 340, damping: 28 }}>
            <div className="rest-card mx-auto flex max-w-xl items-center gap-4 px-4 py-3">
              <div className="breath" aria-hidden>
                <svg viewBox="0 0 84 84" className="absolute inset-0 -rotate-90">
                  <circle cx="42" cy="42" r="36" fill="none" stroke="var(--sk-line)" strokeWidth="6" />
                  <circle cx="42" cy="42" r="36" fill="none" stroke="var(--sk-accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray={226} strokeDashoffset={226 * (1 - Math.min(1, remaining / rest.total))} style={{ transition: "stroke-dashoffset 0.3s linear" }} />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-secondary text-xl font-extrabold tabular-nums">{mmss(remaining)}</span>
              </div>
              <div className="grow">
                <p className="font-secondary text-lg font-bold">{remaining <= 0 ? "Ready when you are" : "Rest and breathe"}</p>
                <p className="text-sm opacity-70">{remaining <= 0 ? "Next set, nice and steady." : "Shake out your arms. In through the nose, out slowly."}</p>
              </div>
              <div className="flex flex-col gap-1.5 sm:flex-row">
                <button type="button" className="soft-btn !px-3 !py-1.5 text-sm" onClick={() => { fx(soundMinus15); setRest((r) => r && { ...r, endsAt: r.endsAt - 15000 }); }}>−15s</button>
                <button type="button" className="soft-btn !px-3 !py-1.5 text-sm" onClick={() => { fx(soundPlus15); setRest((r) => r && { endsAt: r.endsAt + 15000, total: r.total + 15 }); }}>+15s</button>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { fx(soundSkip); setRest(null); }}>Skip</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {confirm && (
        <div className="anim-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setConfirm(null)}>
          <div role="alertdialog" aria-modal="true" className="anim-dialog w-full max-w-sm rounded-[28px] border-[3px] border-border bg-body p-6 shadow-2xl dark:border-darkmode-border dark:bg-darkmode-body" onClick={(ev) => ev.stopPropagation()}>
            {confirm === "finish" ? (
              <>
                <h2 className="h5 mb-2">Wrap it up?</h2>
                <p className="mb-5">{totalDone} set{totalDone === 1 ? "" : "s"} completed.{unchecked > 0 ? ` ${unchecked} unchecked set${unchecked === 1 ? "" : "s"} will be removed.` : ""}{skippedCount > 0 ? ` ${skippedCount} skipped set${skippedCount === 1 ? "" : "s"} will show as skipped in your history and never count in your volume.` : ""}</p>
                <div className="flex justify-end gap-3"><button className="btn btn-outline-primary btn-sm" onClick={() => setConfirm(null)}>Keep going</button><button className="btn btn-primary btn-sm" onClick={finish} disabled={busy}>{busy ? "Saving…" : "Finish"}</button></div>
              </>
            ) : (
              <>
                <h2 className="h5 mb-2">Toss this workout?</h2>
                <p className="mb-5">Everything you logged in it will be deleted.</p>
                <div className="flex justify-end gap-3"><button className="btn btn-outline-primary btn-sm" onClick={() => setConfirm(null)}>Cancel</button><button className="btn btn-sm border-red-600 bg-red-600 text-white" onClick={discard} disabled={busy}>Discard</button></div>
              </>
            )}
          </div>
        </div>
      )}

      <PlateCalc open={!!plateEx} onClose={() => setPlateFor(null)} units={units}
        start={plateEx ? parseNum(plateEx.sets.find((x) => !x.done && x.kind !== "warmup" && !isSkipped(x))?.weight ?? "") ?? parseNum(plateEx.sets.at(-1)?.weight ?? "") : null}
        onUse={(w) => { if (plateEx) applyWeight(plateEx, w); }} />
      <ExerciseSheet exerciseId={sheetId} onClose={() => setSheetId(null)} onOpen={setSheetId} />
      {picker && <ExercisePicker title={picker.mode === "add" ? "Add exercises" : "Swap exercise"} onPick={pick} multi={picker.mode === "add"} have={exs.map((x) => x.exerciseId)} startTab={picker.mode === "add" ? picker.tab : undefined} onClose={() => setPicker(null)} />}
    </div>
    </MotionConfig>
  );
}
