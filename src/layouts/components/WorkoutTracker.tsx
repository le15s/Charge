"use client";

import { addWorkoutExercise, addWorkoutSet, removeWorkoutExercise, replaceWorkoutExercise, setWarmupSets, updateWorkoutExercise } from "@/app/actions/workouts";
import type { RemoteAction } from "@/lib/earbuds";
import { useEarbudRemote, useWakeLock } from "@/lib/workout-hooks";
import { flush, forgetPage, pendingOps, queue, takeFinishResult, useSyncStatus, type Op } from "@/lib/offline-queue";
import type { SwapOption } from "@/lib/swap";
import type { ExerciseLite } from "@/lib/exercises";
import { REST_CLASS_LABEL, restForClass, restForGroup } from "@/lib/rest";
import { fromDisplay, toDisplay, type Units } from "@/lib/units";
import { useRouter } from "next/navigation";
import { MusicSheet } from "./MusicLinks";
import type { MusicItem } from "@/lib/music";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { looksOneSided, sideNumbers, sidesDiffer, type Side } from "@/lib/sides";
import { copyPlan, isReady, missing, parseNum, showNums, type SetNums } from "@/lib/copy-set";
import { soundAddSet, soundFinish, soundKind, soundMinus15, soundPlus15, soundRemoveSet, soundRestOver, soundSetDone, soundSkip, soundUntick, unlockAudio, vibrate, VIBRATE_REST_OVER, VIBRATE_SET, type FeedbackPrefs } from "@/lib/feedback";
import ExerciseImage from "./ExerciseImage";
import ExercisePicker, { type PickerTab } from "./ExercisePicker";
import ExerciseSheet from "./ExerciseSheet";
import PlateCalc from "./PlateCalc";
import WarmupCard, { warmupChipShown } from "./WarmupCard";
import { suggestWarmup, warmedMuscles, type WarmSet } from "@/lib/warmup";
import SwapTray from "./SwapTray";
import { getBests } from "@/app/actions/records";
import { moveToVersion } from "@/app/actions/versions";
import VersionStrip, { swipeHandlers } from "./VersionStrip";
import { versionLabels } from "@/lib/version-labels";
import { KIND_LABEL as RECORD_LABEL, KIND_ORDER, bestOf, liveRecords, showValue, type Best, type RecordKind } from "@/lib/records";
import { suggestNext } from "@/lib/plate-calc";
import { groupInfo, linksToClearAfterRemove } from "@/lib/superset";

/** `weight` and `reps` are the whole set, or the LEFT side when the exercise is logged per side; `weightR` and `repsR` are the right side (empty otherwise). */
export type TSet = { id: string; kind: string; weight: string; reps: string; weightR: string; repsR: string; done: boolean };
export type PastSet = { weightKg: number | null; reps: number | null; weightKgR?: number | null; repsR?: number | null; kind: string };
export type TExercise = { id: string; exerciseId: string; lite: ExerciseLite; restSeconds: number | null; repsMin: number; repsMax: number; note: string; linkNext: boolean; perSide: boolean; sets: TSet[]; prev: PastSet[]; /** when the exercise was last done (ms), when known */ prevAt?: number | null; earlier?: PastSet[][]; /** set on a row that holds the sets done with another version of an exercise: the row it belongs to */ versionOf?: string | null; /** on the first row of a group: the other versions on offer (same movement, other equipment) */ alts?: ExerciseLite[] };
export type TWorkout = { id: string; name: string; startedAt: number; exercises: TExercise[]; /** when the server drew this page (ms): a page kept for offline use is older than the copy of the workout kept on the phone */ renderedAt?: number };

const KINDS = ["normal", "warmup", "drop", "restpause", "failure", "skipped"] as const;
const KIND_LABEL: Record<string, string> = { warmup: "W", drop: "D", restpause: "R", failure: "F", skipped: "S" };
const KIND_NAME: Record<string, string> = { normal: "normal set", warmup: "warm-up", drop: "drop set", restpause: "rest-pause", failure: "to failure", skipped: "skipped" };
/** A skipped set was not done (too tired, no time): it is never counted in volume, records or recovery. */
const isSkipped = (s: Pick<TSet, "kind">) => s.kind === "skipped";
type SetPatch = Extract<Op, { k: "set" }>["patch"];
type ExPatch = Extract<Op, { k: "ex" }>["patch"];
type Rx = { sets: number; repsMin: number; repsMax: number; restSeconds: number | null };
const SLIDE = { initial: { opacity: 0, x: 44 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -44 }, transition: { duration: 0.26, ease: "easeOut" as const } };
const REST_PRESETS = [30, 45, 60, 90, 120, 150, 180, 240, 300];
const mmss = (s: number) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** Weight box: digits, one decimal point (or comma) and a minus sign at the start (assisted machines use a minus). Nothing else gets in. */
const cleanWeight = (v: string) => { const neg = v.trimStart().startsWith("-"); const body = v.replace(/[^0-9.,]/g, ""); const i = body.search(/[.,]/); const one = i < 0 ? body : body.slice(0, i + 1) + body.slice(i + 1).replace(/[.,]/g, ""); return (neg ? "-" : "") + one; };
const dispW = (kg: number | null, units: Units) => { const v = toDisplay(kg, units); return v == null ? "" : String(v); };

const toReps = (v: string) => { const n = parseNum(v); return n == null ? null : Math.round(n); };
type Numbers = SetNums;
/** The numbers of a set the way the server stores them (kg, whole reps). The right side only goes along for an exercise logged per side. */
const nums = (e: TExercise, s: Numbers, units: Units) => ({
  weightKg: fromDisplay(parseNum(s.weight), units), reps: toReps(s.reps),
  ...(e.perSide ? { weightKgR: fromDisplay(parseNum(s.weightR), units), repsR: toReps(s.repsR) } : {}),
});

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

export default function WorkoutTracker({ initial, units, defaultRest, goal, prefs, music = [], initialBests = {} }: { music?: MusicItem[]; initial: TWorkout; units: Units; defaultRest: number; goal: string | null; prefs: FeedbackPrefs; /** the best of each kind from every finished workout, for the exercises this workout starts with (src/lib/records.ts) */ initialBests?: Record<string, Best> }) {
  const router = useRouter();
  /** A copy of this workout as it is on the screen, kept on this phone. When the connection is gone (or changes are still waiting to be sent) a reload starts from it, so nothing you did seems to vanish. */
  const SNAP = `charge-ws-${initial.id}`;
  const [name, setName] = useState(initial.name);
  const [exs, setExs] = useState(initial.exercises);
  const [ready, setReady] = useState(false);
  /** The exercises of the workout. A row that holds the sets done with another version (barbell → dumbbell) belongs to the first row of its group and is not an exercise of its own. */
  const mains = useMemo(() => exs.filter((x) => !x.versionOf), [exs]);
  const groupOf = (mainId: string) => exs.filter((x) => x.id === mainId || x.versionOf === mainId);
  /** which version of each exercise is in view (main row id -> row id) */
  const [view, setView] = useState<Record<string, string>>({});
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [stripFor, setStripFor] = useState<string[]>([]);
  const [moving, setMoving] = useState(false);
  /** warm-up helper: exercises the person skipped it for, and whether it is asked for on every heavy lift this workout (kept in this browser) */
  const [warmSkip, setWarmSkip] = useState<string[]>([]);
  const [warmOpen, setWarmOpen] = useState<string[]>([]); // exercises whose warm-up card was opened by hand
  const setWarmOpenFor = (id: string, on: boolean) => setWarmOpen((l) => (on ? [...l.filter((x) => x !== id), id] : l.filter((x) => x !== id)));
  const [warmEvery, setWarmEvery] = useState(false);
  useEffect(() => { try { setWarmEvery(localStorage.getItem(`warmup-every-${initial.id}`) === "1"); } catch { /* storage can be blocked */ } }, [initial.id]);
  const setEvery = (on: boolean) => { setWarmEvery(on); try { localStorage.setItem(`warmup-every-${initial.id}`, on ? "1" : "0"); } catch { /* ignore */ } };
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  // All-time bests, by exercise: an exercise you never did before is null (no record can be beaten yet). Exercises added or swapped in later are asked for once.
  const [bests, setBests] = useState<Record<string, Best | null>>(() => ({ ...Object.fromEntries(initial.exercises.map((e) => [e.exerciseId, null])), ...initialBests }));
  useEffect(() => {
    const need = [...new Set(exs.map((e) => e.exerciseId))].filter((id) => !(id in bests));
    if (!need.length) return;
    setBests((b) => ({ ...b, ...Object.fromEntries(need.map((id) => [id, null])) }));
    getBests(need).then((r) => setBests((b) => ({ ...b, ...Object.fromEntries(need.map((id) => [id, r[id] ?? null])) }))).catch(() => { /* offline: no marks, nothing breaks */ });
  }, [exs, bests]);
  /** Records in this workout so far: which ticked sets beat the best you had before (src/lib/records.ts), and one line per exercise saying by how much. */
  const records = useMemo(() => {
    const disp = (kg: number) => toDisplay(kg, units);
    const out = new Map<string, { marks: Map<string, RecordKind[]>; line: string }>();
    for (const e of exs) {
      const before = bests[e.exerciseId];
      if (!before) continue;
      const ticked = e.sets.filter((s) => s.done).map((s) => ({ id: s.id, kind: s.kind, ...nums(e, s, units) }));
      const marks = liveRecords(before, ticked, e.lite.timed);
      if (!marks.size) continue;
      const parts = KIND_ORDER.flatMap((k) => {
        const values = ticked.filter((d) => marks.get(d.id)?.includes(k)).map((d) => bestOf([d], e.lite.timed)[k] ?? 0);
        return values.length ? [`${RECORD_LABEL[k]} ${showValue(k, Math.max(...values), disp, units)} (was ${showValue(k, before[k]!, disp, units)})`] : [];
      });
      out.set(e.id, { marks, line: `Record: ${parts.join(" · ")}` });
    }
    return out;
  }, [exs, bests, units]);
  const [now, setNow] = useState(() => Date.now());
  // After a reload: with no connection, or with changes still waiting to be sent, the copy kept on this phone is newer than the page the server sent.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SNAP);
      const ops = pendingOps(initial.id);
      if (raw) {
        const snap = JSON.parse(raw) as { exs?: TExercise[]; name?: string; at?: number };
        const newer = (snap.at ?? 0) > (initial.renderedAt ?? Infinity); // the page is older than the last change made here: it came from the offline copies
        if ((ops.length > 0 || !navigator.onLine || newer) && Array.isArray(snap.exs)) setExs(snap.exs);
        if ((ops.length > 0 || !navigator.onLine || newer) && typeof snap.name === "string") setName(snap.name);
      }
      if (ops.some((o) => o.k === "finish")) setLeaving("finish");
      else if (ops.some((o) => o.k === "discard")) setLeaving("discard");
    } catch { /* storage blocked or the copy is damaged: the page from the server is used */ }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => { try { localStorage.setItem(SNAP, JSON.stringify({ exs, name, at: Date.now() })); } catch { /* full or blocked */ } }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exs, name, ready]);
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [autoRest, setAutoRest] = useState(true);
  const [picker, setPicker] = useState<null | { mode: "add"; tab?: PickerTab } | { mode: "replace"; id: string } | { mode: "version"; mainId: string; fromId: string }>(null);
  /** exercises added from the open picker are saved one after the other, so their places in the list never clash */
  const adding = useRef<Promise<unknown>>(Promise.resolve());
  const [swapFor, setSwapFor] = useState<string | null>(null);
  const [restFor, setRestFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | "finish" | "discard">(null);
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [plateFor, setPlateFor] = useState<string | null>(null);
  const [burst, setBurst] = useState<string | null>(null);
  const [copied, setCopied] = useState<{ id: string; text: string } | null>(null);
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

  useWakeLock(!!prefs.keepAwake); // keep the screen awake so the rest timer and its alarm keep running
  useEffect(() => {
    if (rest && now >= rest.endsAt) { if (!beeped.current) { beeped.current = true; restOverFeedback(); } const t = setTimeout(() => setRest(null), 2500); return () => clearTimeout(t); }
    if (rest) beeped.current = false;
  }, [now, rest]);

  const mut = useCallback((weId: string, fn: (e: TExercise) => TExercise) => setExs((cur) => cur.map((e) => (e.id === weId ? fn(e) : e))), []);
  /** Changes to what is already saved go through the offline queue: written on this phone first, then sent (at once with a connection, later without). */
  const saveSet = (id: string, patch: SetPatch) => { void queue({ k: "set", w: initial.id, id, patch }); };
  const saveEx = (id: string, patch: ExPatch) => { void queue({ k: "ex", w: initial.id, id, patch }); };
  const warn = (text: string) => { setError(text); window.setTimeout(() => setError((x) => (x === text ? "" : x)), 7000); };
  /** For changes that need the server to hand out new rows (add a set or exercise, swap): they need a connection. A failed connection is told to the person, never thrown. */
  async function online<T>(what: string, fn: () => Promise<T>): Promise<T | undefined> {
    if (typeof navigator !== "undefined" && !navigator.onLine) { warn(`${what} needs a connection. Everything you ticked is saved on this phone and will sync when you are back online.`); return undefined; }
    try { return await fn(); } catch { warn(`${what} did not go through. Check your connection and try again.`); return undefined; }
  }
  const mutSet = (weId: string, setId: string, patch: Partial<TSet>) => mut(weId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));

  const restOf = (e: TExercise) => e.restSeconds ?? defaultRest;

  function toggleDone(e: TExercise, s: TSet) {
    const done = !s.done;
    unlockAudio();
    let cur: Numbers = s, filled: Partial<Numbers> = {};
    if (done) {
      const m = missing(e, s);
      if (m.weight || m.reps || m.weightR || m.repsR) {
        // nothing (or not enough) typed: repeat the set above, or last time's numbers for the first set. Only the empty boxes are filled.
        const plan = copyPlan(e, s, e.sets.findIndex((x) => x.id === s.id), units);
        if (!plan) {
          setNudge({ id: s.id, ...m, text: missingText(e, m) }); window.setTimeout(() => setNudge((n) => (n?.id === s.id ? null : n)), 2600);
          return;
        }
        cur = plan.full; filled = plan.patch;
        setCopied({ id: s.id, text: `Copied ${showNums(e, plan.full, units)} from ${plan.fromText}. Change it if it was different.` });
        window.setTimeout(() => setCopied((c) => (c?.id === s.id ? null : c)), 6000);
      }
      if (prefs.soundEnabled) soundSetDone(prefs.soundVolume);
      if (prefs.vibrationEnabled) vibrate(VIBRATE_SET);
      setBurst(s.id); window.setTimeout(() => setBurst((b) => (b === s.id ? null : b)), 800);
    }
    setNudge(null);
    mutSet(e.id, s.id, { ...filled, done });
    saveSet(s.id, { done, ...nums(e, cur, units) });
    // in a superset there is no rest until the last exercise of the group: go straight to the partner while it still has sets to do
    const at = mains.findIndex((x) => x.id === (e.versionOf ?? e.id)), partner = mains[at]?.linkNext ? mains[at + 1] : undefined;
    const goNext = !!partner && groupOf(partner.id).some((r) => r.sets.some((x) => !x.done && x.kind !== "warmup" && !isSkipped(x)));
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
    if (s.done && !stillOk) { mutSet(e.id, s.id, { ...full, done: false }); saveSet(s.id, { done: false }); }
    else mutSet(e.id, s.id, full);
    if (nudge?.id === s.id) setNudge(null);
  }
  /** Tap on "Previous": use those numbers for this set (for one side when the exercise is per side). */
  function fillFromLast(e: TExercise, s: TSet, side: Side | null, p: PastSet | undefined) {
    if (!p || s.done) return;
    const n = sideNumbers(p, side), w = n.weightKg ? dispW(n.weightKg, units) : null, r = n.reps != null ? String(n.reps) : null;
    const patch: Partial<Numbers> = side === "R" ? { weightR: w ?? s.weightR, repsR: r ?? s.repsR } : { weight: w ?? s.weight, reps: r ?? s.reps };
    mutSet(e.id, s.id, patch);
    saveSet(s.id, nums(e, { ...s, ...patch }, units));
  }
  /** Put a weight (and, if the set has none yet, a rep target) on every set that is not done or a warm-up. Per side: on both sides. */
  function applyWeight(e: TExercise, w: number | null, reps?: number) {
    const ws = w == null ? null : String(Math.round(w * 100) / 100);
    const to = (s: TSet): TSet => ({ ...s, weight: ws ?? s.weight, reps: reps && !s.reps ? String(reps) : s.reps, ...(e.perSide ? { weightR: ws ?? s.weightR, repsR: reps && !s.repsR ? String(reps) : s.repsR } : {}) });
    mut(e.id, (x) => ({ ...x, sets: x.sets.map((s) => (s.done || s.kind === "warmup" || isSkipped(s) ? s : to(s))) }));
    for (const s of e.sets) {
      if (s.done || s.kind === "warmup" || isSkipped(s)) continue;
      saveSet(s.id, nums(e, to(s), units));
    }
  }
  const plateEx = exs.find((x) => x.id === plateFor);
  function cycleKind(e: TExercise, s: TSet) {
    // a set that is already ticked cannot be skipped, so "skipped" is left out of its cycle
    const order: readonly string[] = s.done ? KINDS.filter((k) => k !== "skipped") : KINDS;
    const kind = order[(order.indexOf(s.kind) + 1) % order.length];
    fx(soundKind); mutSet(e.id, s.id, kind === "skipped" ? { kind, done: false } : { kind }); saveSet(s.id, { kind: kind as SetPatch["kind"] });
    if (kind === "skipped") setNudge(null);
  }
  /** Too tired for the next sets: every set not done yet becomes skipped. No rest timer, nothing counted. */
  function skipRest(e: TExercise) {
    fx(soundKind); setRest(null); setNudge(null);
    mut(e.id, (x) => ({ ...x, sets: x.sets.map((s) => (s.done ? s : { ...s, kind: "skipped" })) }));
    void queue({ k: "skip", w: initial.id, id: e.id, skip: true });
  }
  function undoSkip(e: TExercise, s?: TSet) {
    fx(soundKind);
    if (s) { mutSet(e.id, s.id, { kind: "normal" }); saveSet(s.id, { kind: "normal" }); return; }
    mut(e.id, (x) => ({ ...x, sets: x.sets.map((y) => (isSkipped(y) ? { ...y, kind: "normal" } : y)) }));
    void queue({ k: "skip", w: initial.id, id: e.id, skip: false });
  }
  async function addSet(e: TExercise) {
    fx(soundAddSet);
    const row = await online("Adding a set", () => addWorkoutSet(e.id)); if (!row) return;
    mut(e.id, (x) => ({ ...x, sets: [...x.sets, ...toTSets([row])] }));
  }
  /** Put warm-up sets (display units) at the top of an exercise; warm-up sets not done yet are replaced. */
  async function addWarmup(e: TExercise, list: WarmSet[]) {
    fx(soundAddSet);
    const r = await online("Adding warm-up sets", () => setWarmupSets(e.id, list.map((w) => ({ weightKg: fromDisplay(w.weight, units), reps: w.reps }))));
    if (!r) return;
    mut(e.id, (x) => {
      const kept = x.sets.filter((y) => !r.removed.includes(y.id));
      let at = 0; while (at < kept.length && kept[at].kind === "warmup") at++;
      return { ...x, sets: [...kept.slice(0, at), ...toTSets(r.added), ...kept.slice(at)] };
    });
  }
  function removeSet(e: TExercise, s: TSet) { fx(soundRemoveSet); mut(e.id, (x) => ({ ...x, sets: x.sets.filter((y) => y.id !== s.id) })); void queue({ k: "rm", w: initial.id, id: s.id }); }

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
    const r = await online("Changing this", () => updateWorkoutExercise(e.id, { perSide: on }));
    if (!r) { mut(e.id, () => before); return; }
    if (!r.ok) { mut(e.id, () => before); noteSide(e.id, r.error); }
  }
  const noteSide = (id: string, text: string) => { setSideNote({ id, text }); window.setTimeout(() => setSideNote((n) => (n && n.id === id && n.text === text ? null : n)), 6000); };
  const flash = (text: string) => { setHint(text); window.setTimeout(() => setHint((h) => (h === text ? null : h)), 3500); };

  /** Put another exercise in place of this one. Sets already ticked stay with the old exercise; the sets still to do move to the new one. Returns the id of the row that now holds the new exercise. */
  async function replaceWith(e: TExercise, exerciseId: string, rx?: Rx): Promise<string | null> {
    const r = await online("Swapping an exercise", () => replaceWorkoutExercise(e.id, exerciseId, rx)); if (!r) return null;
    const row = r.row;
    setView((v) => { const n = { ...v }; for (const k of Object.keys(n)) if (k === e.id || n[k] === e.id) delete n[k]; return n; });
    setExs((cur0) => {
      // the other versions of the old exercise: the ones with finished sets stay as exercises of their own, the empty ones are gone
      const gone = new Set(r.removed ?? []), loose = new Set(r.detached ?? []);
      const cur = cur0.filter((x) => !gone.has(x.id)).map((x) => (loose.has(x.id) ? { ...x, versionOf: null } : x));
      const i = cur.findIndex((x) => x.id === e.id); if (i < 0) return cur;
      const old = cur[i];
      const fresh: TExercise = { ...old, id: row.id, exerciseId, lite: row.lite, prev: row.prev, prevAt: undefined, earlier: undefined, alts: old.versionOf ? undefined : [], repsMin: row.repsMin ?? old.repsMin, repsMax: row.repsMax ?? old.repsMax, restSeconds: row.restSeconds, linkNext: row.linkNext, perSide: row.perSide, sets: toTSets(row.sets) };
      if (!r.split) return cur.map((x, j) => (j === i ? fresh : x));
      return [...cur.slice(0, i), { ...old, linkNext: false, sets: old.sets.filter((s) => s.done || isSkipped(s)) }, { ...fresh, note: "" }, ...cur.slice(i + 1)];
    });
    return row.id;
  }

  const fromServerSet = (s: { id: string; kind: string; weightKg: number | null; reps: number | null; weightKgR?: number | null; repsR?: number | null; done: boolean }): TSet => ({ ...toTSets([s])[0], done: s.done });

  /**
   * Do the sets still to do (or just the sets in `setIds`) with another version of an exercise. A version already in use is only shown, unless sets are named.
   * The server moves the sets and answers with the version's row; the sets that moved leave the row they were in.
   */
  async function switchTo(mainId: string, fromId: string, exerciseId: string, lite?: ExerciseLite, setIds?: string[]) {
    if (moving) return;
    const have = groupOf(mainId).find((x) => x.exerciseId === exerciseId);
    if (have && have.sets.length > 0 && !setIds) { setView((v) => ({ ...v, [mainId]: have.id })); setMenuFor(null); return; }
    setMoving(true); setMenuFor(null);
    try {
      const r = await moveToVersion(mainId, exerciseId, setIds ? { setIds, fromId } : { fromId });
      if (!r) { flash("Could not switch. Try again."); return; }
      const known = new Map<string, ExerciseLite>([...(exs.find((x) => x.id === mainId)?.alts ?? []).map((a) => [a.id, a] as const), ...(lite ? [[lite.id, lite] as const] : [])]);
      const gone = new Set(r.moved);
      setExs((cur) => {
        const local = new Map(cur.flatMap((x) => x.sets.map((s) => [s.id, s] as const)));
        const targetSets = r.sets.map((s) => (!gone.has(s.id) && local.get(s.id)) || fromServerSet(s));
        let next = cur.map((x) => (x.sets.some((s) => gone.has(s.id)) ? { ...x, sets: x.sets.filter((s) => !gone.has(s.id)) } : x));
        if (next.some((x) => x.id === r.row.id)) next = next.map((x) => (x.id === r.row.id ? { ...x, sets: targetSets, perSide: r.perSide } : x));
        else {
          const row: TExercise = { id: r.row.id, exerciseId, lite: r.row.lite, restSeconds: r.row.restSeconds, repsMin: r.row.repsMin ?? 8, repsMax: r.row.repsMax ?? 12, note: "", linkNext: false, perSide: r.perSide, sets: targetSets, prev: r.row.prev, versionOf: mainId };
          const last = next.reduce((a, x, i) => (x.id === mainId || x.versionOf === mainId ? i : a), -1);
          next = [...next.slice(0, last + 1), row, ...next.slice(last + 1)];
        }
        return next.map((x) => (x.id === mainId ? { ...x, alts: r.altIds.map((id) => known.get(id)).filter((a): a is ExerciseLite => !!a) } : x));
      });
      if (!setIds) setView((v) => ({ ...v, [mainId]: r.row.id }));
      const n = r.moved.length;
      flash(n ? `${n} set${n === 1 ? "" : "s"} now with ${r.row.lite.name}.` : `${r.row.lite.name}: no sets yet. Add one below.`);
    } catch { flash("Could not switch. Check your connection and try again."); }
    finally { setMoving(false); }
  }

  /** Adding keeps the picker open (so several exercises can be added in a row) and says whether it saved; swapping closes it. */
  function pick(l: ExerciseLite): Promise<boolean> | void {
    const p = picker; if (!p) return;
    if (p.mode === "add") {
      const run = adding.current.catch(() => {}).then(async () => {
        const r = await online("Adding an exercise", () => addWorkoutExercise(initial.id, l.id)); if (!r) return false;
        setExs((cur) => [...cur, { id: r.id, exerciseId: r.exerciseId, lite: r.lite, restSeconds: r.restSeconds, repsMin: r.repsMin, repsMax: r.repsMax, note: "", linkNext: false, perSide: r.perSide, prev: r.prev, sets: toTSets(r.sets) }]);
        return true;
      });
      adding.current = run;
      return run;
    }
    if (p.mode === "version") { setPicker(null); void switchTo(p.mainId, p.fromId, l.id, l); return; }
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
      const added = await online("Adding the superset", () => addWorkoutExercise(initial.id, b.exerciseId, { sets: b.sets, repsMin: b.repsMin, repsMax: b.repsMax, restSeconds: b.restSeconds }, ei + 1 + (id !== e.id ? 1 : 0)));
      if (added) {
        await online("Linking the superset", () => updateWorkoutExercise(id, { linkNext: true }));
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
  const swapRows = () => mains.map((x) => ({ exerciseId: x.exerciseId, sets: Math.max(1, groupOf(x.id).flatMap((r) => r.sets).filter((s) => s.kind !== "warmup" && !isSkipped(s)).length), repsMin: x.repsMin, repsMax: x.repsMax, restSeconds: x.restSeconds, linkNext: x.linkNext }));

  const done = exs.flatMap((e) => e.sets.filter((s) => s.done && s.kind !== "warmup").map((s) => ({ e, s })));
  const sideKg = (w: string, r: string) => Math.max(0, fromDisplay(parseNum(w), units) ?? 0) * (parseNum(r) ?? 0);
  const volumeKg = done.reduce((a, { e, s }) => a + (e.lite.timed ? 0 : sideKg(s.weight, s.reps) + (e.perSide ? sideKg(s.weightR, s.repsR) : 0)), 0);
  const volumeDisp = Math.round(toDisplay(volumeKg, units) ?? 0);
  const totalDone = exs.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const skippedCount = exs.reduce((a, e) => a + e.sets.filter(isSkipped).length, 0);
  const totalSets = exs.reduce((a, e) => a + e.sets.filter((s) => !isSkipped(s)).length, 0); // sets still in play: skipped ones are out
  const unchecked = totalSets - totalDone;

  /**
   * Finishing and discarding go through the offline queue too. With a connection they happen at once and the page moves on.
   * Without one they wait on this phone (the card below says so) and the page moves on by itself when the connection is back.
   */
  async function finish() {
    setBusy(true); setError("");
    await queue({ k: "finish", w: initial.id, at: Date.now() });
    setBusy(false); setConfirm(null); setLeaving("finish");
  }
  async function discard() { setBusy(true); await queue({ k: "discard", w: initial.id }); setBusy(false); setConfirm(null); setLeaving("discard"); }
  const [leaving, setLeaving] = useState<null | "finish" | "discard">(null);
  const sync = useSyncStatus();
  const stillWaiting = leaving !== null && pendingOps(initial.id).some((o) => o.k === leaving);
  useEffect(() => {
    if (!leaving || stillWaiting) return;
    const r = leaving === "finish" ? takeFinishResult(initial.id) : undefined;
    if (r && !r.ok) { setLeaving(null); setError(r.error ?? "Could not finish the workout."); return; }
    try { localStorage.removeItem(SNAP); } catch { /* ignore */ }
    void forgetPage(`/workout/${initial.id}`);
    if (leaving === "finish") { fx(soundFinish); router.replace(`/history?done=${initial.id}`); } else router.replace("/dashboard");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, stillWaiting, sync]);

  /** The next set to do. In a superset the two exercises take turns (the one with fewer sets done goes next). */
  function nextSet() {
    for (let i = 0; i < mains.length; ) {
      let j = i; while (mains[j]?.linkNext && j + 1 < mains.length) j++;
      const cand = mains.slice(i, j + 1).map((m) => {
        const sets = groupOf(m.id).flatMap((r) => r.sets.map((s) => ({ r, s })));
        return { left: sets.find(({ s }) => !s.done && !isSkipped(s)), n: sets.filter(({ s }) => s.done).length };
      }).filter((c) => c.left).sort((a, b) => a.n - b.n)[0];
      if (cand?.left) { toggleDone(cand.left.r, cand.left.s); return; }
      i = j + 1;
    }
    flash("All sets are done. Finish when you are ready.");
  }
  /** What an earbud press does (the person chooses per button in Settings). */
  const earAct = (a: RemoteAction) => {
    const resting = !!rest && Date.now() < rest.endsAt;
    if (a === "advance") a = resting ? "skip" : "done";
    if (a === "done") nextSet();
    else if (a === "skip" && rest) { fx(soundSkip); setRest(null); }
    else if (a === "plus15" && rest) { fx(soundPlus15); setRest((r) => r && { endsAt: r.endsAt + 15000, total: r.total + 15 }); }
    else if (a === "minus15" && rest) { fx(soundMinus15); setRest((r) => r && { ...r, endsAt: r.endsAt - 15000 }); }
  };
  // the lock screen shows what is next
  const lockLine = (() => {
    const m = mains.find((x) => groupOf(x.id).some((g) => g.sets.some((s) => !s.done && !isSkipped(s))));
    if (!m) return "All sets done";
    const all = groupOf(m.id).flatMap((g) => g.sets).filter((s) => !isSkipped(s));
    return `${m.lite.name}: set ${all.filter((s) => s.done).length + 1} of ${all.length}`;
  })();
  useEarbudRemote(earAct, lockLine);

  const remaining = rest ? Math.max(0, (rest.endsAt - now) / 1000) : 0;
  const info = groupInfo(mains);
  /** The rest that suits this exercise and the goal (rest.ts). After a superset it is the longest of the group's, because the rest comes once, after the last exercise. */
  const suggestOf = (ei: number): { seconds: number; label: string } | null => {
    const e = mains[ei], g = info[ei];
    if (!e || e.linkNext) return null;
    const members = g?.last ? mains.slice(ei - g.place + 1, ei + 1) : [e];
    const seconds = restForGroup(members.map((m) => m.lite.rc), goal);
    const hardest = members.reduce((a, m) => (restForClass(m.lite.rc, goal) > restForClass(a.lite.rc, goal) ? m : a), members[0]);
    return { seconds, label: members.length > 1 ? `the longest rest in the group, set by ${hardest.lite.name}` : REST_CLASS_LABEL[e.lite.rc].toLowerCase() };
  };
  const setRestTo = (e: TExercise, seconds: number) => { const ids = groupOf(e.versionOf ?? e.id).map((x) => x.id); setExs((cur) => cur.map((x) => (ids.includes(x.id) ? { ...x, restSeconds: seconds } : x))); for (const id of ids) saveEx(id, { restSeconds: seconds }); };

  return (
    <MotionConfig reducedMotion="user">
    <div className="mx-auto max-w-3xl pb-28">
      <div className="session-bar sticky top-14 z-20 -mx-4 bg-body/95 px-4 pb-4 pt-3 backdrop-blur dark:bg-darkmode-body/95 lg:top-0">
        <div className="flex items-center gap-3">
          <span className="live-dot shrink-0" role="img" aria-label="Workout in progress" />
          <h1 className="sr-only">Workout: {name}</h1>
          <input aria-label="Workout name" className="min-w-0 grow !border-0 !bg-transparent !p-0 !shadow-none font-secondary text-2xl font-extrabold text-text-dark outline-none focus:underline dark:text-darkmode-text-dark" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => { if (name.trim()) void queue({ k: "name", w: initial.id, name }); }} />
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setConfirm("finish")} disabled={!!leaving}>Finish</button>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={moodLine(totalDone, totalSets, skippedCount)} className="mood mt-0.5" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>{moodLine(totalDone, totalSets, skippedCount)}</motion.p>
        </AnimatePresence>
        <dl className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm">
          <div className="mr-1"><dt className="sr-only">Time</dt><dd className="timer-chip !px-0" suppressHydrationWarning>{mmss((now - initial.startedAt) / 1000)}</dd></div>
          <div className="stat-pill"><dt className="text-text-light dark:text-darkmode-text-light">Volume</dt><dd><b>{volumeDisp}</b> {units}</dd></div>
          <div className="stat-pill"><dt className="text-text-light dark:text-darkmode-text-light">Sets</dt><dd><b>{totalDone}/{totalSets}</b></dd></div>
          {skippedCount > 0 && <div className="stat-pill" data-testid="skipped-pill"><dt className="text-text-light dark:text-darkmode-text-light">Skipped</dt><dd><b>{skippedCount}</b></dd></div>}
        </dl>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-sm">
          <MusicSheet links={music} />
          <label className="stat-pill cursor-pointer"><input type="checkbox" checked={autoRest} onChange={(e) => { setAutoRest(e.target.checked); if (!e.target.checked) setRest(null); }} /> Rest timer</label>
        </div>
        <div className="pace mt-4" aria-hidden>
          <motion.div className="pace-fill" initial={false} animate={{ width: `${totalSets ? Math.max(4, (totalDone / totalSets) * 100) : 4}%` }} transition={{ type: "spring", stiffness: 120, damping: 18 }}>
            <span className="pace-knob" />
          </motion.div>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}

      {leaving && stillWaiting && (
        <div role="status" className="rest-card mt-4 px-4 py-3" data-testid="leaving-card">
          <p className="font-secondary text-lg font-bold">{leaving === "finish" ? "Workout finished" : "Workout discarded"}. Saved on this phone.</p>
          <p className="mt-1 text-sm opacity-80">{leaving === "finish" ? "It will be added to your history as soon as you are back online. You can leave this page open; it moves on by itself." : "It will be removed from your account as soon as you are back online."}</p>
          <button type="button" className="btn btn-outline-primary btn-sm mt-3" onClick={() => { void flush(); }} data-testid="sync-now">Try now</button>
        </div>
      )}

      <ol className={`mt-5 space-y-6${leaving ? " pointer-events-none opacity-60" : ""}`} {...(leaving ? { inert: true } : {})}>
        <AnimatePresence initial={false}>
        {mains.map((m, ei) => {
          const group = groupOf(m.id);
          const e = group.find((x) => x.id === view[m.id]) ?? m;
          const gx = { ...e, sets: group.flatMap((x) => x.sets) }; // the whole exercise: every version's sets
          // the versions in order: the exercise itself, then the others on offer; the swipe goes through them
          const vers = [{ id: m.exerciseId, lite: m.lite }, ...(m.alts ?? []).map((a) => ({ id: a.id, lite: a }))];
          for (const r of group) if (!vers.some((v) => v.id === r.exerciseId)) vers.push({ id: r.exerciseId, lite: r.lite });
          const labels = versionLabels(vers.map((v) => ({ id: v.id, name: v.lite.name, equipment: v.lite.equipment })));
          const showStrip = vers.length > 1 || stripFor.includes(m.id);
          const at = vers.findIndex((v) => v.id === e.exerciseId);
          const goTo = (k: number) => { const v = vers[k]; if (v && !moving) void switchTo(m.id, e.id, v.id, v.lite); };
          const swipe = swipeHandlers(swipeRef, () => goTo(at + 1), () => goTo(at - 1));
          // the warm-up helper: the numbers it needs, worked out once so the "Warm-up" chip and the card agree
          const warm = e.lite.timed ? null : (() => {
            const others = exs.filter((x) => x.id !== m.id && x.versionOf !== m.id);
            const firstW = gx.sets.find((x) => x.kind !== "warmup" && !isSkipped(x) && parseNum(x.weight) != null && parseNum(x.weight)! > 0);
            const lastKg = Math.max(0, ...e.prev.filter((p) => p.kind !== "warmup" && p.weightKg != null).map((p) => p.weightKg as number));
            const workingWeight = firstW ? parseNum(firstW.weight) : lastKg > 0 ? toDisplay(lastKg, units) : null;
            return { workingWeight, auto: suggestWarmup(e.lite, warmedMuscles(others), warmEvery), hasWarm: e.sets.some((x) => x.kind === "warmup"), started: gx.sets.some((x) => x.done), skipped: warmSkip.includes(m.id), open: warmOpen.includes(m.id) };
          })();
          return (
          <motion.li key={m.id} layout="position" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.18 } }} transition={{ type: "spring", stiffness: 380, damping: 32 }} className={`ex-card ${exComplete(gx) ? "is-complete" : ""} ${info[ei] ? "ss-card" : ""} ${m.linkNext ? "ss-linked" : ""}`} data-tone={(ei % 5) + 1} data-group={info[ei]?.letter}>
            <div className="relative flex items-start gap-3 px-3.5 pb-2.5 pt-3.5">
              <AnimatePresence initial={false} mode="popLayout">
              <motion.div key={e.exerciseId} {...SLIDE} className="flex min-w-0 grow items-start gap-3" data-testid="ex-head">
              <ExerciseImage id={e.exerciseId} className="ex-photo h-14 w-14" />
              <div className="min-w-0 grow">
                {info[ei] && <p className="ss-badge" data-testid="ss-badge">{info[ei]!.name} {info[ei]!.letter}{info[ei]!.place}</p>}
                <button type="button" onClick={() => setSheetId(e.exerciseId)} className="block max-w-full text-left font-secondary text-lg font-bold leading-tight text-text-dark [overflow-wrap:anywhere] hover:underline dark:text-darkmode-text-dark">{e.lite.name}</button>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-light dark:text-darkmode-text-light"><AnimatePresence>{exComplete(gx) && <motion.span key="done" className="chip-done" initial={{ scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 420, damping: 16 }}>✓ done</motion.span>}</AnimatePresence>{exSkipped(gx) && <span className="chip-skip">skipped</span>}<span>{e.lite.muscles} · target {e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin}–${e.repsMax}`}{e.lite.timed ? " s" : " reps"}</span></p>
              </div>
              </motion.div>
              </AnimatePresence>
              <button type="button" onClick={() => { const clear = linksToClearAfterRemove(mains, m.id); setExs((c) => c.filter((x) => x.id !== m.id && x.versionOf !== m.id).map((x) => (clear.includes(x.id) ? { ...x, linkNext: false } : x))); removeWorkoutExercise(m.id); }} className="-mr-2 -mt-1.5 grid h-10 w-10 shrink-0 place-items-center text-lg leading-none text-red-700 dark:text-red-400" aria-label={`Remove ${m.lite.name}`}>✕</button>
            </div>

            <div className="flex flex-wrap items-center gap-2 px-3.5 pb-3" data-testid="ex-tools">
              <button type="button" onClick={() => setRestFor(restFor === m.id ? null : m.id)} className="tool-chip tabular-nums" data-testid="rest-open" aria-label={m.linkNext ? "Superset options, next exercise" : `Rest time ${mmss(restOf(e))}. Change`}>{m.linkNext ? "⇄ next" : `⏱ ${mmss(restOf(e))}`}</button>
              <button type="button" onClick={() => setSwapFor((t) => (t === e.id ? null : e.id))} aria-expanded={swapFor === e.id} data-testid="swap-open" className="tool-chip">Swap</button>
              {!showStrip && <button type="button" onClick={() => setStripFor((s) => [...s, m.id])} data-testid="version-open" title="Do this exercise with other equipment, for some or all sets" className="tool-chip">Other equipment</button>}
              <button type="button" aria-pressed={e.perSide} onClick={() => setPerSide(e, !e.perSide)} title="Log the left and the right side with their own weight and reps" data-testid="per-side" className="tool-chip">Each side<span aria-hidden>{e.perSide ? " ✓" : ""}</span></button>
              {e.lite.equipment === "Barbell" && !e.lite.timed && <button type="button" onClick={() => setPlateFor(e.id)} className="tool-chip" data-testid="plates-open">Plates</button>}
              {warm && warmupChipShown({ lift: e.lite, ...warm }) && <button type="button" className="tool-chip" data-testid="warmup-open" onClick={() => setWarmOpenFor(m.id, true)}>Warm-up</button>}
            </div>

            <AnimatePresence initial={false}>
              {swapFor === e.id && (
                <SwapTray key="tray" rows={swapRows()} index={ei} onApply={(o) => applyTray(e, ei, o)} onBrowse={() => { setSwapFor(null); setPicker({ mode: "replace", id: e.id }); }} onClose={() => setSwapFor(null)} />
              )}
            </AnimatePresence>

            {restFor === m.id && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2 dark:border-darkmode-border">
                {m.linkNext ? <span className="text-sm">No rest here: you go straight to the next exercise.</span> : (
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
                {ei < mains.length - 1 && (
                  <label className="flex w-full cursor-pointer items-center gap-2 pt-1 text-sm font-semibold">
                    <input type="checkbox" className="h-4 w-4" checked={m.linkNext} onChange={(ev) => { mut(m.id, (x) => ({ ...x, linkNext: ev.target.checked })); saveEx(m.id, { linkNext: ev.target.checked }); }} data-testid="link-next" />
                    Superset with next exercise
                  </label>
                )}
              </div>
            )}

            {showStrip && <VersionStrip items={vers.map((v) => ({ exerciseId: v.id, label: labels[v.id], count: group.find((r) => r.exerciseId === v.id)?.sets.filter((s) => !isSkipped(s)).length ?? 0, active: v.id === e.exerciseId }))} exerciseId={m.exerciseId} busy={moving} hint="Swipe sideways or tap a version to switch. Tap ⋯ on a set to move only that set." onPick={(id, lite) => void switchTo(m.id, e.id, id, lite)} onBrowse={() => setPicker({ mode: "version", mainId: m.id, fromId: e.id })} />}

            <div className="px-3.5 pb-3">
              <input aria-label={`Note for ${m.lite.name}`} className="w-full min-w-0 !border-0 !border-b !border-border !bg-transparent !px-0 !shadow-none !ring-0 py-1.5 text-sm placeholder:text-text-light focus:!border-primary focus:outline-none dark:!border-darkmode-border dark:placeholder:text-darkmode-text-light dark:focus:!border-darkmode-primary" placeholder="Add a note…" value={m.note} onChange={(ev) => mut(m.id, (x) => ({ ...x, note: ev.target.value }))} onBlur={() => saveEx(m.id, { note: m.note || null })} />
            </div>
            {sideNote?.id === e.id && <p role="alert" className="px-4 pb-1 text-sm font-semibold text-red-700 dark:text-red-400" data-testid="per-side-note">{sideNote.text}</p>}
            {!e.perSide && looksOneSided(e.lite.name) && !e.sets.some((s) => s.done) && (
              <p className="px-4 pb-1 text-xs text-text-light dark:text-darkmode-text-light" data-testid="per-side-hint">One arm or one leg at a time? Tap “Each side” to log left and right on their own.</p>
            )}

            {(() => {
              const daysSince = e.prevAt ? Math.floor((Date.now() - e.prevAt) / 86_400_000) : null;
              const sg = suggestNext(e.prev, e.repsMin, e.repsMax, units, (kg) => toDisplay(kg, units), ({ Dumbbell: "dumbbell", Kettlebell: "kettlebells", "EZ bar": "e-z curl bar" } as Record<string, string>)[e.lite.equipment] ?? null, e.earlier, { timed: e.lite.timed, daysSince });
              const open = e.sets.some((x) => !x.done && x.kind !== "warmup" && !isSkipped(x));
              if (!sg) return null;
              const soft = sg && (sg.kind === "down" || sg.kind === "deload" || sg.kind === "comeback");
              return (
                <div className="flex flex-wrap items-start gap-2 px-3.5 pb-3" data-testid="suggest-row">
                  {sg && (
                    <div className={`min-w-0 grow basis-52 rounded-xl px-3 py-1.5 text-sm ${sg.kind === "up" ? "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200" : soft ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "bg-[color:var(--sk-light)]"}`} data-kind={sg.kind} data-testid="suggest">
                      <p>
                        <span aria-hidden>{sg.kind === "up" ? "↑ " : soft ? "↓ " : "→ "}</span>{sg.text}
                        {open && sg.kind !== "harder" && <button type="button" onClick={() => applyWeight(e, sg.weight, sg.reps)} className="ml-2 font-bold underline decoration-2 underline-offset-4">Use it</button>}
                      </p>
                      <details className="mt-0.5 text-xs"><summary className="cursor-pointer underline">Why?</summary><p className="mt-0.5">{sg.why}</p></details>
                    </div>
                  )}
                </div>
              );
            })()}

            {warm && <WarmupCard lift={e.lite} workingWeight={warm.workingWeight} units={units}
              auto={warm.auto} hasWarm={warm.hasWarm} started={warm.started} open={warm.open} onOpen={(v) => setWarmOpenFor(m.id, v)}
              everyTime={warmEvery} onEvery={setEvery} onApply={(list) => addWarmup(e, list)} skipped={warm.skipped} onSkip={() => setWarmSkip((l) => [...l, m.id])} />}

            <div className="swipe-zone" {...(vers.length > 1 ? swipe : {})} data-testid="swipe-zone">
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
                  const canTick = isReady(e, s) || !!copyPlan(e, s, i, units); // an empty set can be ticked when there is something to repeat
                  /** One cell of the row: a single entry, or for an exercise logged per side a left line over a right line. */
                  const cell = (render: (side: Side | null) => ReactNode) => (e.perSide
                    ? <div className="side-stack">{(["L", "R"] as const).map((sd) => <div key={sd} className="side-line">{render(sd)}</div>)}</div>
                    : render(null));
                  const word = (side: Side | null) => (side === "L" ? "left " : side === "R" ? "right " : "");
                  const of = (side: Side | null) => (side === "R" ? { weight: s.weightR, reps: s.repsR } : { weight: s.weight, reps: s.reps });
                  const bad = (side: Side | null, f: "weight" | "reps") => !!nudge && nudge.id === s.id && (side === "R" ? (f === "weight" ? nudge.weightR : nudge.repsR) : (f === "weight" ? nudge.weight : nudge.reps));
                  return (
                    <motion.tr key={s.id} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 28 }} transition={{ duration: 0.2 }} className={`set-row ${s.done ? "is-done" : ""} ${skipped ? "is-skipped" : ""}`}>
                      <td className="py-1.5"><button type="button" onClick={() => cycleKind(e, s)} aria-label={`Set ${i + 1}, ${KIND_NAME[s.kind] ?? s.kind}. Tap to change type`} className={`h-9 w-9 rounded font-secondary text-lg font-bold ${s.kind === "warmup" ? "text-amber-600" : s.kind === "drop" ? "text-purple-600" : s.kind === "restpause" ? "text-sky-700 dark:text-sky-400" : s.kind === "failure" ? "text-red-700" : skipped ? "text-text-light dark:text-darkmode-text-light" : "text-text-dark dark:text-darkmode-text-dark"}`}>{KIND_LABEL[s.kind] ?? working}</button>{records.get(e.id)?.marks.has(s.id) && <span className="pr-mark" data-testid="pr-mark" role="img" aria-label={`Record: ${records.get(e.id)!.marks.get(s.id)!.map((k) => RECORD_LABEL[k]).join(", ")}`}>PR</span>}</td>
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
                        return <input aria-label={`Set ${i + 1} ${word(side)}weight`} className={`form-input set-input !px-1 !py-2 text-center font-secondary text-lg ${bad(side, "weight") ? "animate-shake !border-red-500" : ""}`} inputMode="decimal" pattern="-?[0-9]*[.,]?[0-9]*" autoComplete="off" value={of(side).weight} placeholder={pn?.weightKg ? dispW(pn.weightKg, units) : "0"} onFocus={(ev) => ev.target.select()} onChange={(ev) => editSet(e, s, side === "R" ? { weightR: cleanWeight(ev.target.value) } : { weight: cleanWeight(ev.target.value) })} onBlur={() => saveSet(s.id, nums(e, s, units))} />;
                      })}</td>}
                      <td className="px-1">{cell((side) => (
                        <input aria-label={`Set ${i + 1} ${word(side)}${e.lite.timed ? "seconds" : "reps"}`} className={`form-input set-input !px-1 !py-2 text-center font-secondary text-lg ${bad(side, "reps") ? "animate-shake !border-red-500" : ""}`} inputMode="numeric" value={of(side).reps} placeholder={String(e.repsMin)} onFocus={(ev) => ev.target.select()} onChange={(ev) => editSet(e, s, side === "R" ? { repsR: ev.target.value.replace(/\D/g, "") } : { reps: ev.target.value.replace(/\D/g, "") })} onBlur={() => saveSet(s.id, nums(e, s, units))} />
                      ))}</td>
                      <td className="px-1"><motion.button type="button" role="checkbox" aria-checked={s.done} aria-disabled={!s.done && !canTick} aria-label={`Mark set ${i + 1} as done`} onClick={() => toggleDone(e, s)}
                        whileTap={{ scale: 0.88 }} animate={burst === s.id ? { scale: [1, 1.25, 1] } : { scale: 1 }} transition={{ duration: 0.35 }}
                        className={`set-check ${e.perSide ? "is-tall" : "h-10"} w-12 text-lg font-bold transition-colors duration-200 ${s.done ? "bg-primary text-[color:var(--sk-ink)] dark:bg-darkmode-primary" : canTick ? "bg-transparent text-text-dark dark:text-darkmode-text-dark" : "bg-light text-text-light opacity-70 dark:bg-darkmode-light"}`}><DoneCheck done={s.done} burst={burst === s.id} /></motion.button></td>
                        </>
                      )}
                      <td>{vers.length > 1
                        ? <button type="button" onClick={() => setMenuFor(menuFor === s.id ? null : s.id)} aria-expanded={menuFor === s.id} aria-label={`Options for set ${i + 1}: move to another version or delete`} data-testid="set-menu-open" className="px-1 text-lg font-bold text-text-light hover:text-text-dark">⋯</button>
                        : <button type="button" onClick={() => removeSet(e, s)} aria-label={`Delete set ${i + 1}`} className="px-1 text-text-light hover:text-red-700">−</button>}</td>
                    </motion.tr>
                  );
                })}
                </AnimatePresence>
              </tbody>
            </table>
            {(() => {
              const ms = menuFor ? e.sets.findIndex((x) => x.id === menuFor) : -1;
              if (ms < 0) return null;
              const s = e.sets[ms];
              return (
                <div className="set-menu" data-testid="set-menu" role="group" aria-label={`Set ${ms + 1} options`}>
                  <span className="text-sm font-semibold">Set {ms + 1}:</span>
                  {!s.done && !isSkipped(s)
                    ? vers.filter((v) => v.id !== e.exerciseId).map((v) => <button key={v.id} type="button" className="version-chip" data-testid="move-set" disabled={moving} onClick={() => void switchTo(m.id, e.id, v.id, v.lite, [s.id])}>Do with {labels[v.id]}</button>)
                    : <span className="text-sm text-text-light dark:text-darkmode-text-light">{s.done ? "A finished set stays with this version." : "A skipped set stays here."}</span>}
                  <button type="button" className="version-chip" onClick={() => { removeSet(e, s); setMenuFor(null); }}>Delete set</button>
                  <button type="button" className="version-chip" onClick={() => setMenuFor(null)}>Close</button>
                </div>
              );
            })()}
            <p role="status" className="pr-line" data-testid="pr-line">{records.get(e.id)?.line ?? ""}</p>
            <p role="status" className={`px-3 text-sm text-text-light dark:text-darkmode-text-light ${copied && e.sets.some((x) => x.id === copied.id) ? "pb-1" : ""}`} data-testid="copied-note">{copied && e.sets.some((x) => x.id === copied.id) ? copied.text : ""}</p>
            {nudge && e.sets.some((x) => x.id === nudge.id) && <p role="alert" className="px-3 pb-1 text-sm font-semibold text-red-700 dark:text-red-400">{nudge.text}</p>}
            <div className="add-row">
              <button type="button" onClick={() => addSet(e)} className="add-set">+ Add set</button>
              {unresolved(e) > 0 && <button type="button" onClick={() => skipRest(e)} className="skip-set" data-testid="skip-rest">{e.sets.some((s) => s.done) ? "Skip the rest" : "Skip exercise"}</button>}
              {unresolved(e) === 0 && e.sets.some(isSkipped) && <button type="button" onClick={() => undoSkip(e)} className="skip-set" data-testid="unskip-all">Undo skipped</button>}
            </div>
            </div>
          </motion.li>
          );
        })}
        </AnimatePresence>
      </ol>

      <div className="mt-8 space-y-3">
        <button type="button" className="btn btn-primary w-full !py-3.5 text-lg" onClick={() => setPicker({ mode: "add" })}>+ Add exercise</button>
        <button type="button" className="mt-3 w-full py-3 text-sm text-red-700 underline dark:text-red-400" onClick={() => setConfirm("discard")}>Discard workout</button>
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
      {picker && <ExercisePicker title={picker.mode === "add" ? "Add exercises" : picker.mode === "version" ? "Do it with another exercise" : "Swap exercise"} onPick={pick} multi={picker.mode === "add"} have={exs.map((x) => x.exerciseId)} startTab={picker.mode === "add" ? picker.tab : undefined} onClose={() => setPicker(null)} />}
    </div>
    </MotionConfig>
  );
}
