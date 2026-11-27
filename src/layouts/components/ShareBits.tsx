"use client";

import { KIND_LABEL, type ShareKind } from "@/lib/share-ui";
import { useState } from "react";
import { FiActivity, FiCalendar, FiCoffee, FiStar } from "react-icons/fi";

/** The little picture for a kind of shared thing. */
export function KindIcon({ kind, className = "" }: { kind: ShareKind; className?: string }) {
  const Icon = kind === "workout" ? FiActivity : kind === "plan" ? FiCalendar : FiCoffee;
  return <Icon aria-hidden className={className} />;
}

export function KindChip({ kind, className = "bg-light text-text-dark dark:bg-darkmode-light dark:text-darkmode-text-dark" }: { kind: ShareKind; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${className}`}><KindIcon kind={kind} />{KIND_LABEL[kind]}</span>;
}

/** "★ 4.6 (12)", or "No ratings yet". */
export function RatingLine({ avg, count, className = "" }: { avg: number | null; count: number; className?: string }) {
  if (avg == null) return <span className={className}>No ratings yet</span>;
  return (
    <span role="img" aria-label={`Rated ${avg.toFixed(1)} out of 5 by ${count} ${count === 1 ? "person" : "people"}`} className={`inline-flex items-center gap-1 whitespace-nowrap ${className}`}>
      <FiStar aria-hidden className="fill-current text-amber-600 dark:text-amber-400" /><b className="tabular-nums">{avg.toFixed(1)}</b><span aria-hidden className="font-normal">({count})</span>
    </span>
  );
}

/** Five stars to tap. `value` is the person's own rating; passing the same star again does nothing (a rating is changed, not removed). */
export function StarPicker({ value, onPick, disabled = false, label }: { value: number | null; onPick: (n: number) => void; disabled?: boolean; label: string }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value || 0;
  return (
    <div role="group" aria-label={label} className="inline-flex items-center" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={disabled} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} aria-pressed={value === n} onMouseEnter={() => setHover(n)} onClick={() => onPick(n)}
          className="rounded-lg p-1.5 text-[1.7rem] leading-none text-amber-700 transition-transform hover:scale-110 active:scale-90 disabled:opacity-50 dark:text-amber-400">
          <FiStar aria-hidden className={shown >= n ? "fill-current" : ""} />
        </button>
      ))}
    </div>
  );
}

/** An on/off switch. */
export function Switch({ on, onChange, label, disabled = false }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50 ${on ? "bg-primary dark:bg-darkmode-primary" : "bg-border dark:bg-darkmode-border"}`}>
      <span aria-hidden className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ${on ? "translate-x-5" : ""}`} />
    </button>
  );
}

/** Copies text. Falls back to the selected text field when the browser does not allow clipboard access. */
export async function copyText(text: string, field?: HTMLInputElement | null): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* not allowed on this page */ }
  try { if (field) { field.focus(); field.select(); return document.execCommand("copy"); } } catch { /* nothing else to try */ }
  return false;
}
