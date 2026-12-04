"use client";

import { AREAS, type AreaId, type Limits, type Severity } from "@/lib/limits";

type Choice = Severity | "none";
const CHOICES: [Choice, string][] = [["none", "Fine"], ["careful", "Careful"], ["avoid", "Avoid"]];

/** One row per body area: the name on the left, and Fine / Careful / Avoid side by side on one line on the right. The site then leaves out or flags exercises that load that area. */
export default function LimitsPicker({ value, onChange }: { value: Limits; onChange: (v: Limits) => void }) {
  const set = (a: AreaId, v: Choice) => {
    const next: Limits = { ...value };
    if (v === "none") delete next[a]; else next[a] = v;
    onChange(next);
  };
  return (
    <div className="space-y-3">
      <ul className="limit-list" data-testid="limits-picker">
        {AREAS.map((a) => {
          const cur: Choice = value[a.id] ?? "none";
          return (
            <li key={a.id} className="limit-row" data-area={a.id} data-choice={cur}>
              <span className="limit-name" id={`limit-${a.id}`}>{a.label}</span>
              <div className="limit-seg" role="radiogroup" aria-labelledby={`limit-${a.id}`}>
                {CHOICES.map(([c, word]) => (
                  <button key={c} type="button" role="radio" aria-checked={cur === c} data-c={c} onClick={() => set(a.id, c)}>{word}</button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-text-light dark:text-darkmode-text-light">Pick one for each area. Fine means no problem. Careful means it bothers you a little or you are coming back from an injury, so the hardest moves are skipped. Avoid means it hurts or a doctor told you to stay away, so everything that loads it is skipped. This is a guide from exercise names, not medical advice.</p>
    </div>
  );
}
