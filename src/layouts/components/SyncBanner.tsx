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
  return (
    <div role="status" aria-live="polite" data-testid="sync-banner" className="border-b border-border bg-card px-4 py-2 text-center text-sm font-medium dark:border-darkmode-border dark:bg-darkmode-card">
      {text}
    </div>
  );
}
