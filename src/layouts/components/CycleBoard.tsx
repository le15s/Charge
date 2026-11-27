export type CycleStep = { id: string; name: string; color?: number };

/** Your rotation as a row of workouts. The next one has a dark edge and is marked. */
export default function CycleBoard({ steps, pos }: { steps: CycleStep[]; pos: number }) {
  if (steps.length < 2) return null;
  return (
    <section aria-label="Your rotation" className="card mb-6 p-5">
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-text-light dark:text-darkmode-text-light">Your cycle</p>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-3">
        {steps.map((s, i) => {
          const next = i === pos;
          return (
            <li key={`${s.id}-${i}`} className="flex items-center gap-2" aria-current={next ? "step" : undefined}>
              <span className={`flex items-center gap-2 border px-3 py-1.5 text-sm font-semibold ${next ? "border-primary dark:border-darkmode-primary" : "border-border dark:border-darkmode-border"}`}>
                {s.name}
                {next && <b className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-darkmode-primary">next</b>}
              </span>
              {i < steps.length - 1 && <span aria-hidden className="text-text-light dark:text-darkmode-text-light">→</span>}
            </li>
          );
        })}
        <li aria-hidden className="ml-1 text-sm text-text-light dark:text-darkmode-text-light">↻ then it starts over</li>
      </ol>
    </section>
  );
}
