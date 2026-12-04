"use client";

import { addDaysStr, statusOf, type DoneWorkout, type PlanItem } from "@/lib/plan";
import { dayKey } from "@/lib/weeks";
import Link from "next/link";
import { useEffect, useState } from "react";

/** One line on Home from the Plan tab: what is planned for today, or the next planned day. Days are worked out in the browser, in your own time zone. */
export default function TodayPlan({ items, done }: { items: PlanItem[]; done: { at: number; routineId: string | null; name: string }[] }) {
  const [text, setText] = useState<{ line: string; href: string | null } | null>(null);
  useEffect(() => {
    const today = dayKey(new Date());
    const d: DoneWorkout[] = done.map((w) => ({ day: dayKey(new Date(w.at)), routineId: w.routineId, name: w.name }));
    const todays = items.filter((i) => i.day === today && i.kind === "workout");
    if (todays.length) {
      const open = todays.filter((i) => statusOf(i, today, d) === "today");
      if (open.length) return setText({ line: `Planned for today: ${open.map((i) => i.label).join(", ")}.`, href: open[0].routineId ? `/workouts/${open[0].routineId}` : null });
      return setText({ line: `Today's plan is done: ${todays.map((i) => i.label).join(", ")}.`, href: null });
    }
    const next = items.filter((i) => i.kind === "workout" && i.day > today && i.day <= addDaysStr(today, 14)).sort((a, b) => a.day.localeCompare(b.day))[0];
    if (next) return setText({ line: `Next planned: ${next.label} on ${new Date(next.day + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "short" })}.`, href: null });
    setText(null);
  }, [items, done]);
  if (!text) return null;
  return (
    <p className="mt-1 text-text-light dark:text-darkmode-text-light" data-testid="today-plan">
      {text.line} {text.href && <Link href={text.href} className="underline">Open</Link>} <Link href="/plan" className="underline">Plan</Link>
    </p>
  );
}
