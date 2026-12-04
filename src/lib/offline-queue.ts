"use client";

/**
 * The offline write queue for a running workout.
 *
 * Every change that only touches something that already exists on the server (a set's numbers or tick, an exercise's rest or note,
 * skipping sets, removing a set, finishing or discarding the workout) goes through here. It is written to this phone first
 * (localStorage) and then sent. With a connection that happens at once; without one it waits and is sent, in the same order,
 * as soon as the connection is back. So a tick is never lost, even if the page is closed in between.
 *
 * Every operation is "set this to that" (never "add one"), so sending it twice is harmless. Finishing is guarded on the server too.
 * Things that need a new id from the server (adding a set or an exercise, swapping) are not queued: the tracker asks for a connection.
 */
import { useSyncExternalStore } from "react";
import { discardWorkout, finishWorkout, removeWorkoutSet, renameWorkout, skipWorkoutSets, updateWorkoutExercise, updateWorkoutSet } from "@/app/actions/workouts";

type SetPatch = Parameters<typeof updateWorkoutSet>[1];
type ExPatch = Parameters<typeof updateWorkoutExercise>[1];

type Base = { u: string; w: string; t: number; tries?: number };
export type Op =
  | (Base & { k: "set"; id: string; patch: SetPatch })
  | (Base & { k: "ex"; id: string; patch: ExPatch })
  | (Base & { k: "skip"; id: string; skip: boolean })
  | (Base & { k: "rm"; id: string })
  | (Base & { k: "name"; name: string })
  | (Base & { k: "finish"; at: number })
  | (Base & { k: "discard" });

type Add =
  | { k: "set"; w: string; id: string; patch: SetPatch }
  | { k: "ex"; w: string; id: string; patch: ExPatch }
  | { k: "skip"; w: string; id: string; skip: boolean }
  | { k: "rm"; w: string; id: string }
  | { k: "name"; w: string; name: string }
  | { k: "finish"; w: string; at?: number }
  | { k: "discard"; w: string };

export type SyncStatus = { pending: number; syncing: boolean; online: boolean; dropped: number };

const KEY = "charge-queue-v1";
const MAX_AGE = 14 * 24 * 3600 * 1000;
const MAX_TRIES = 6;

let mem: Op[] = []; // used when this browser blocks storage
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function read(): Op[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as Op[]) : [];
    const fresh = Array.isArray(list) ? list.filter((o) => o && typeof o === "object" && typeof o.u === "string" && Date.now() - (o.t || 0) < MAX_AGE) : [];
    mem = fresh;
    return fresh;
  } catch { return mem; }
}
function write(list: Op[]) {
  mem = list;
  try { if (list.length) localStorage.setItem(KEY, JSON.stringify(list)); else localStorage.removeItem(KEY); } catch { /* the queue then lives in this page only */ }
}

let inflight: string | null = null;
let syncing = false;
let dropped = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const finishResults = new Map<string, { ok: boolean; error?: string }>();
const listeners = new Set<() => void>();
let snap: SyncStatus = { pending: 0, syncing: false, online: true, dropped: 0 };

function emit() {
  const online = typeof navigator === "undefined" ? true : navigator.onLine;
  const next: SyncStatus = { pending: read().length, syncing, online, dropped };
  if (next.pending !== snap.pending || next.syncing !== snap.syncing || next.online !== snap.online || next.dropped !== snap.dropped) snap = next;
  listeners.forEach((l) => l());
}

/** Put a change in the queue and try to send it right away. Resolves when the queue has been tried once. */
export function queue(add: Add): Promise<void> {
  const list = read();
  const op = { ...add, u: rid(), t: Date.now() } as Op;
  if (op.k === "discard") {
    // nothing else for this workout matters any more
    write([...list.filter((o) => o.w !== op.w || o.u === inflight), op]);
  } else if (op.k === "finish") {
    op.at = (add as Extract<Add, { k: "finish" }>).at ?? Date.now();
    write(list.some((o) => o.k === "finish" && o.w === op.w) ? list : [...list, op]);
  } else if (op.k === "set" || op.k === "ex") {
    // merge with an earlier, still waiting change to the same row, as long as nothing in between could change what it means
    let merged = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (o.k === "finish" || o.k === "discard") break;
      if (op.k === "set" && (o.k === "skip" || (o.k === "rm" && o.id === op.id))) break;
      if (o.k === op.k && o.id === op.id && o.u !== inflight) {
        list[i] = { ...o, t: Date.now(), patch: { ...o.patch, ...op.patch } } as Op; merged = true; break;
      }
    }
    write(merged ? list : [...list, op]);
  } else if (op.k === "name") {
    write([...list.filter((o) => !(o.k === "name" && o.w === op.w && o.u !== inflight)), op]);
  } else if (op.k === "rm") {
    // a removed set needs none of its earlier changes
    write([...list.filter((o) => !(o.k === "set" && o.id === op.id && o.u !== inflight)), op]);
  } else {
    write([...list, op]);
  }
  emit();
  return flush();
}

/** What is waiting for this workout, oldest first (the tracker draws it onto the screen after a reload). */
export function pendingOps(workoutId: string): Op[] { return read().filter((o) => o.w === workoutId); }
export function takeFinishResult(workoutId: string) { const r = finishResults.get(workoutId); finishResults.delete(workoutId); return r; }
export function clearQueue() { write([]); emit(); }

function remove(u: string) { write(read().filter((o) => o.u !== u)); }

async function send(op: Op): Promise<void> {
  switch (op.k) {
    case "set": await updateWorkoutSet(op.id, op.patch); break;
    case "ex": await updateWorkoutExercise(op.id, op.patch); break;
    case "skip": await skipWorkoutSets(op.id, op.skip); break;
    case "rm": await removeWorkoutSet(op.id); break;
    case "name": await renameWorkout(op.w, op.name); break;
    case "discard": await discardWorkout(op.w); break;
    case "finish": {
      const r = await finishWorkout(op.w, op.at);
      finishResults.set(op.w, r.ok ? { ok: true } : { ok: false, error: r.error });
      break;
    }
  }
}

let running: Promise<void> | null = null;
let again = false;

/** Send everything that is waiting, in order. Stops at the first failure and tries again later. */
export function flush(): Promise<void> {
  if (running) { again = true; return running; }
  running = (async () => {
    const run = async () => {
      do {
        again = false;
        if (typeof navigator !== "undefined" && !navigator.onLine) break;
        syncing = true; emit();
        for (let first = read()[0]; first; first = read()[0]) {
          inflight = first.u;
          try {
            await send(first);
            remove(first.u);
          } catch (err) {
            // no connection, or the server had a bad moment: keep it, try again soon. An operation that keeps failing while online is given up on, so it cannot block the rest.
            // (A page kept from before an update no longer knows the server's actions: that is not the change's fault, a reload fixes it, so it is never given up on.)
            const outdated = err instanceof Error && /server action/i.test(err.message);
            if (typeof navigator !== "undefined" && navigator.onLine && !outdated) {
              const tries = (first.tries ?? 0) + 1;
              if (tries >= MAX_TRIES) { remove(first.u); dropped += 1; if (first.k === "finish") finishResults.set(first.w, { ok: false, error: "Finishing did not go through. Try again." }); inflight = null; emit(); continue; }
              write(read().map((o) => (o.u === first.u ? { ...o, tries } : o)));
            }
            inflight = null; break;
          }
          inflight = null; emit();
        }
        inflight = null;
      } while (again);
    };
    try {
      const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
      if (locks) await locks.request("charge-queue", run); else await run();
    } finally { syncing = false; running = null; emit(); schedule(); }
  })();
  return running;
}

/** While something is waiting, look again every few seconds (longer after each failure), and whenever the connection or the screen comes back. */
function schedule() {
  if (timer) { clearTimeout(timer); timer = null; }
  const list = read();
  if (!list.length) return;
  const tries = Math.max(0, ...list.map((o) => o.tries ?? 0));
  timer = setTimeout(() => { timer = null; void flush(); }, Math.min(30000, 4000 * 2 ** tries));
}

let wired = false;
function wire() {
  if (wired || typeof window === "undefined") return;
  wired = true;
  const go = () => { emit(); void flush(); };
  window.addEventListener("online", go);
  window.addEventListener("offline", emit);
  window.addEventListener("pageshow", go);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") go(); });
  window.addEventListener("storage", (ev) => { if (ev.key === KEY) emit(); });
  emit();
  if (read().length) void flush();
}

function subscribe(cb: () => void) { wire(); listeners.add(cb); return () => { listeners.delete(cb); }; }
const getSnap = () => snap;
const SERVER_SNAP: SyncStatus = { pending: 0, syncing: false, online: true, dropped: 0 };
const getServerSnap = () => SERVER_SNAP;

/** The sync status for the screen: how many changes wait on this phone, whether it is sending, whether there is a connection. */
export function useSyncStatus(): SyncStatus { return useSyncExternalStore(subscribe, getSnap, getServerSnap); }

/** Name of the cache the service worker keeps visited pages in (public/sw.js). */
export const PAGE_CACHE = "charge-v2-pages";
/** Drop one page from the offline copies (a finished workout must not come back as if it were running). */
export async function forgetPage(path: string) {
  try { const c = await caches.open(PAGE_CACHE); await c.delete(new URL(path, location.origin).toString()); } catch { /* no cache support */ }
}
/**
 * Before logging out: send what is waiting if possible; if changes are still waiting, ask. Then remove everything this browser kept
 * about the account (offline copies of pages, workout copies, the queue), so nothing is left on a shared phone.
 * Returns false if the person decided to stay.
 */
export async function prepareLogout(): Promise<boolean> {
  try { if (navigator.onLine) await flush(); } catch { /* ignore */ }
  const left = read().length;
  if (left > 0 && !window.confirm(`${left} change${left === 1 ? " is" : "s are"} still saved only on this phone and not sent yet. If you log out now they are lost. Log out anyway?`)) return false;
  try { for (const k of Object.keys(localStorage)) if (k.startsWith("charge-ws-")) localStorage.removeItem(k); } catch { /* ignore */ }
  clearQueue();
  try { await caches.delete(PAGE_CACHE); } catch { /* ignore */ }
  return true;
}
