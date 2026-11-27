"use client";

// Home: how the last 7 days of finished sets spread over the muscles, against the range for the person's goal.
import type { MuscleWeek as Week } from "@/lib/muscle-week";
import Link from "next/link";
import { MuscleRows } from "./MuscleBalance";

const fmt = (h: number) => (h >= 24 ? `${Math.round(h / 24)} day${Math.round(h / 24) === 1 ? "" : "s"}` : `${h} h`);

export default function MuscleWeek({ week }: { week: Week }) {
  const worst = week.stats.filter((s) => s.status === "over").length;
  return (
    <section className="mb !mt-0" aria-labelledby="mw-h" data-testid="muscle-week">
      <div className="mb-head">
        <h2 id="mw-h" className="mb-title">Your muscles this week</h2>
        <span className="text-xs text-text-light dark:text-darkmode-text-light">{week.workouts} workout{week.workouts === 1 ? "" : "s"} in the last 7 days</span>
      </div>
      <p className="mb-sub">Hard sets you finished in the last 7 days. The shaded part of each bar is the range that suits {week.focus} ({week.band[0]} to {week.band[1]}). Warm-ups and skipped sets are not counted.</p>
      <MuscleRows stats={week.stats} plan />
      {week.recovering.length > 0 && (
        <p className="mb-rest" data-testid="mw-recovering">
          <b>Still recovering.</b> {week.recovering.slice(0, 4).map((r) => `${r.label} (about ${fmt(r.hours)} to go)`).join(", ")}. A rule of thumb: some people recover faster, some slower.
        </p>
      )}
      {worst > 0 && <p className="mb-rest" role="note"><b>Heads up.</b> One or more muscles are well above the usual range this week. Consider an easier week or fewer sets for them.</p>}
      <p className="mb-foot">Charge counts 1 set for a muscle an exercise is built for and a fifth of a set for a muscle that only helps. The range is a rule of thumb, not medical advice. <Link href="/exercises/methods#muscles" className="underline">How Charge counts muscle work</Link>.</p>
    </section>
  );
}
