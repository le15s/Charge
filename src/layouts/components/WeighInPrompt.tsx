"use client";

import { todayStr } from "@/lib/body";
import { weighInPrompt } from "@/lib/weight-trend";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { openWeight } from "./QuickWeight";

/** Asks for today's weight until it is logged: a thin strip under the header. Hidden during a workout, and can be turned off in Settings. */
export default function WeighInPrompt({ enabled, days }: { enabled: boolean; days: string[] }) {
  const path = usePathname();
  const [state, setState] = useState<"morning" | "later" | null>(null);
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    const today = todayStr();
    setState(weighInPrompt(days, today, new Date().getHours()));
    try { setSkipped(localStorage.getItem(`weighin-skip-${today}`) === "1"); } catch { setSkipped(false); }
  }, [days]);
  if (!enabled || !state || skipped || path.startsWith("/workout/")) return null;
  const skip = () => { setSkipped(true); try { localStorage.setItem(`weighin-skip-${todayStr()}`, "1"); } catch { /* storage can be blocked */ } };
  return (
    <div role="region" aria-label="Daily weigh-in" data-testid="weighin-prompt" className="border-b border-border bg-card dark:border-darkmode-border dark:bg-darkmode-card">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 text-sm">
        <p className="min-w-0 flex-1">
          {state === "morning"
            ? <><b>Good morning.</b> Weigh in now: after the toilet, before you eat or drink.</>
            : <><b>No weigh-in today.</b> Mornings before eating give the cleanest number. Log one now (it will be marked as not morning) or try tomorrow.</>}
        </p>
        <div className="flex shrink-0 gap-2">
          <button type="button" className="btn btn-primary btn-sm" onClick={openWeight}>Log weight</button>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={skip}>Not today</button>
        </div>
      </div>
    </div>
  );
}
