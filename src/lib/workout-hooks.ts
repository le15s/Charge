"use client";

/**
 * Two small pieces of the running-workout screen that do not depend on its state, so they live here and the screen stays shorter:
 * keeping the phone awake, and the earbud buttons (media session, src/lib/earbuds.ts).
 */
import { useEffect, useRef } from "react";
import { loadRemote, remoteSupported, startRemote, type Remote, type RemoteAction } from "./earbuds";

/** Keep the screen awake while `keep` is true, so the rest timer and its alarm keep running. Takes the lock again when the page comes back to the front. */
export function useWakeLock(keep: boolean) {
  useEffect(() => {
    if (!keep || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null; let cancelled = false;
    const grab = async () => { try { lock = await navigator.wakeLock.request("screen"); if (cancelled) void lock.release(); } catch { /* not allowed */ } };
    const onVis = () => { if (document.visibilityState === "visible") void grab(); };
    void grab(); document.addEventListener("visibilitychange", onVis);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onVis); void lock?.release(); };
  }, [keep]);
}

/**
 * The earbud remote for this screen (when the person switched it on in Settings). `act` is called with what the pressed button is set to do;
 * it may change on every render, the latest one is always used. `lockScreen` is the line the phone shows on its lock screen (null: nothing to show yet).
 */
export function useEarbudRemote(act: (a: RemoteAction) => void, lockScreen: string | null) {
  const actRef = useRef(act);
  useEffect(() => { actRef.current = act; });
  const remoteRef = useRef<Remote | null>(null);
  useEffect(() => {
    if (!remoteSupported() || !loadRemote().on) return;
    const r = startRemote(loadRemote, (_b, a) => actRef.current(a));
    remoteRef.current = r;
    const tap = () => r.ensurePlaying();
    window.addEventListener("pointerdown", tap, true);
    return () => { window.removeEventListener("pointerdown", tap, true); r.stop(); remoteRef.current = null; };
  }, []);
  useEffect(() => { if (lockScreen != null) remoteRef.current?.info(lockScreen); }, [lockScreen]);
}
