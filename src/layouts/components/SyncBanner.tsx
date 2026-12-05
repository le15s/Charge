"use client";

import { useSyncStatus } from "@/lib/offline-queue";

/**
 * One thin line at the top of the app that only shows when it has something to say:
 * no connection, changes waiting on this phone, or changes that could not be saved.
 */
export default function SyncBanner() {
  const s = useSyncStatus();
  if (s.online && s.pending === 0 && s.dropped === 0) return null;
  const n = (k: number) => `${k} change${k === 1 ? "" : "s"}`;
  let text: string;
  if (!s.online) text = `You are offline. Pages you opened before still work.${s.pending ? ` ${n(s.pending)} saved on this phone, sent when you are back online.` : " Anything you tick in a workout is saved on this phone and sent later."}`;
  else if (s.pending > 0) text = `Sending ${n(s.pending)} saved on this phone…`;
  else text = `${n(s.dropped)} could not be saved. Check your workout and try again.`;
  // "Sending…" comes and goes within a second while someone is ticking sets. It floats over the page
  // (never moves content, never takes taps) so a tap is not lost when it appears between press and release.
  // The offline and error messages stay in the page flow because they last and must not hide the header.
  const floating = s.online && s.pending > 0;
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="sync-banner"
      className={
        floating
          ? "pointer-events-none fixed inset-x-0 top-0 z-50 border-b border-border bg-card px-4 py-2 text-center text-sm font-medium shadow-sm dark:border-darkmode-border dark:bg-darkmode-card"
          : "border-b border-border bg-card px-4 py-2 text-center text-sm font-medium dark:border-darkmode-border dark:bg-darkmode-card"
      }
    >
      {text}
    </div>
  );
}
