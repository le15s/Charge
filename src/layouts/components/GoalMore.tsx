"use client";

import { EXPLAIN } from "@/lib/goal-explain";
import { goalOf } from "@/lib/goals";
import { useId, useState } from "react";

/** The full text of one goal. Used inside the "Learn more" panels at sign-up and next to the goal choice in Settings. */
export function GoalExplainBody({ id }: { id: string }) {
  const e = EXPLAIN[goalOf(id)];
  const h = "mb-1 mt-4 text-sm font-semibold uppercase tracking-wide text-text-dark dark:text-darkmode-text-dark";
  return (
    <div className="text-sm leading-relaxed" data-testid={`goal-explain-${goalOf(id)}`}>
      <p>{e.what}</p>
      <h4 className={h}>How it is done</h4>
      <ul className="list-disc space-y-1 pl-5">{e.how.map((t) => <li key={t}>{t}</li>)}</ul>
      <h4 className={h}>What training for it means</h4>
      <ul className="list-disc space-y-1 pl-5">{e.means.map((t) => <li key={t}>{t}</li>)}</ul>
      <h4 className={h}>The look</h4>
      <p>{e.look}</p>
      <h4 className={h}>Well-known examples</h4>
      {e.examples.length > 0
        ? <ul className="list-disc space-y-1 pl-5">{e.examples.map((x) => <li key={x.name}><b>{x.name}</b>: {x.known}.</li>)}</ul>
        : <p>{e.noNames}</p>}
      <h4 className={h}>Be careful</h4>
      <p>{e.careful}</p>
    </div>
  );
}

/** A "Learn more" button under a goal choice that opens its explanation. It is a separate button from the choice itself, so opening it does not pick the goal. */
export default function GoalMore({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  const pid = useId();
  return (
    <div className="mt-1.5 px-1">
      <button type="button" aria-expanded={open} aria-controls={pid} data-testid={`goal-more-${id}`} onClick={() => setOpen((o) => !o)} className="text-sm font-semibold underline decoration-2 underline-offset-4">
        {open ? `Hide: what is "${title}"?` : `What is "${title}"? Learn more`}
      </button>
      {open && <div id={pid} className="mt-2 border border-border p-4 dark:border-darkmode-border">
        <GoalExplainBody id={id} />
      </div>}
    </div>
  );
}
