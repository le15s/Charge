"use client";

import { GoalExplainBody } from "@/components/GoalMore";
import { GOALS } from "@/lib/onboarding";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";

/**
 * The six goals as boxes. Each box shows its name and one line; a ">" at the end turns into a "v" while the box opens
 * and shows everything about the goal. The goal is only picked with the button at the end of the text, so nobody picks
 * a goal they have not read about. One box is open at a time.
 */
export default function GoalPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const base = useId();
  return (
    <div className="space-y-3" data-testid="goal-picker">
      {GOALS.map((g) => {
        const isOpen = open === g.id;
        const picked = value === g.id;
        const pid = `${base}-${g.id}`;
        return (
          <div key={g.id} data-testid={`goal-box-${g.id}`} data-selected={picked ? "true" : "false"}
            className={`border-2 transition-colors duration-200 ${picked ? "border-primary bg-primary/5 dark:border-darkmode-primary dark:bg-darkmode-primary/10" : "border-border dark:border-darkmode-border"}`}>
            <button type="button" aria-expanded={isOpen} aria-controls={pid} data-testid={`goal-more-${g.id}`} onClick={() => setOpen(isOpen ? null : g.id)}
              className="flex w-full items-center gap-3 px-5 py-4 text-left">
              <span className="grow">
                <span className="block font-semibold text-text-dark dark:text-darkmode-text-dark">{g.title}</span>
                <span className="block text-sm text-text-light dark:text-darkmode-text-light">{g.text}</span>
              </span>
              {picked && <span data-testid={`goal-selected-${g.id}`} className="shrink-0 text-xs font-bold uppercase tracking-wide text-primary dark:text-darkmode-primary">Selected ✓</span>}
              <svg aria-hidden viewBox="0 0 20 20" className={`h-5 w-5 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${isOpen ? "rotate-90" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 3.5 13.5 10 7 16.5" />
              </svg>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div id={pid} key="body" initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: reduce ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                  <div className="border-t border-border px-5 pb-5 pt-2 dark:border-darkmode-border">
                    <GoalExplainBody id={g.id} />
                    <button type="button" data-testid={`goal-choose-${g.id}`} aria-pressed={picked} onClick={() => { onChange(g.id); setOpen(null); }} className="btn btn-primary mt-5 w-full">
                      {picked ? "✓ This is your goal" : `Choose "${g.title}"`}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
