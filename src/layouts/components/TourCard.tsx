"use client";

import { dismissTour } from "@/app/actions/profile";
import Link from "next/link";
import { useState, useTransition } from "react";
import OpenAssistantButton from "./OpenAssistantButton";

/** Shown to a new account until it is dismissed: four short steps, no pictures. */
export default function TourCard({ name }: { name: string }) {
  const [hidden, setHidden] = useState(false);
  const [, start] = useTransition();
  if (hidden) return null;
  const items = [
    { n: 1, title: "Create your workouts", text: "Pick the exercises, sets and reps.", action: <Link href="/workouts/new" className="btn btn-outline-primary btn-sm">New workout</Link> },
    { n: 2, title: "Or let the assistant do it", text: "Pick a split and it builds one.", action: <OpenAssistantButton className="btn btn-outline-primary btn-sm" /> },
    { n: 3, title: "Train and track", text: "Log weight and reps, tick each set.", action: <Link href="/workouts" className="btn btn-outline-primary btn-sm">My workouts</Link> },
    { n: 4, title: "Watch your progress", text: "Volume and records, in your history.", action: <Link href="/history" className="btn btn-outline-primary btn-sm">History</Link> },
  ];
  return (
    <section aria-label="Welcome tour" className="card p-5">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="h4">Welcome{name ? `, ${name}` : ""}</h2>
        <button type="button" onClick={() => { setHidden(true); start(() => dismissTour()); }} className="btn btn-primary btn-sm shrink-0">Got it</button>
      </div>
      <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((i) => (
          <li key={i.n} className="flex items-center gap-3 border-t border-border pt-3 sm:items-start dark:border-darkmode-border">
            <span className="w-5 shrink-0 text-sm font-semibold tabular-nums text-text-light dark:text-darkmode-text-light">{i.n}</span>
            {/* phone: one line per step with the button at the end; wider screens: title, one line of text, then the button */}
            <div className="flex min-w-0 grow items-center justify-between gap-3 sm:block">
              <div className="min-w-0"><h3 className="h6 mb-0 sm:mb-1">{i.title}</h3><p className="mb-2 hidden text-sm sm:block">{i.text}</p></div>
              <div className="shrink-0">{i.action}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
