import type { ShareView } from "@/lib/share";

const muted = "text-text-light dark:text-darkmode-text-light";

/** What is inside a shared workout, plan or week of meals. Plain reading, nothing to click. */
export default function SharedContent({ view }: { view: ShareView }) {
  if (view.kind === "meals") {
    return (
      <div className="space-y-6">
        {view.days.map((d) => (
          <section key={d.day} aria-label={d.day}>
            <h2 className="h5 mb-1">{d.day}</h2>
            <ul className="divide-y divide-border dark:divide-darkmode-border">
              {d.items.map((i, k) => (
                <li key={k} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span className="min-w-0"><span className={`mr-2 text-sm ${muted}`}>{i.meal}</span><span className="font-semibold text-text-dark dark:text-darkmode-text-dark">{i.name}</span></span>
                  <span className={`shrink-0 text-sm tabular-nums ${muted}`}>{i.servings} {i.servings === 1 ? "serving" : "servings"}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {view.skipped > 0 && <p className={`text-sm ${muted}`}>{view.skipped} {view.skipped === 1 ? "meal" : "meals"} made from the author&apos;s own recipes {view.skipped === 1 ? "is" : "are"} not included: those recipes belong to their account.</p>}
      </div>
    );
  }
  return (
    <div className="space-y-7">
      {view.kind === "plan" && (
        <section aria-label="Order of the workouts">
          <h2 className="h5 mb-2">The order</h2>
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
            {view.order.map((n, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="rounded-full bg-light px-3 py-1 text-sm font-semibold text-text-dark dark:bg-darkmode-light dark:text-darkmode-text-dark">{n}</span>
                {i < view.order.length - 1 && <span aria-hidden className={muted}>→</span>}
              </li>
            ))}
          </ol>
          <p className={`mt-2 text-sm ${muted}`}>You go through them in this order, one workout each time you train, then start again.</p>
        </section>
      )}
      {view.workouts.map((w, wi) => (
        <section key={wi} aria-label={w.name}>
          <h2 className="h5 mb-1">{w.name}</h2>
          <ol className="divide-y divide-border dark:divide-darkmode-border">
            {w.items.map((it, k) => (
              <li key={k} className="py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 font-semibold text-text-dark dark:text-darkmode-text-dark">{it.name}</span>
                  <span className={`shrink-0 text-sm tabular-nums ${muted}`}>{it.line}</span>
                </div>
                {it.tags.length > 0 && <p className="mt-1 flex flex-wrap gap-1.5">{it.tags.map((t) => <span key={t} className="rounded-full bg-light px-2 py-0.5 text-xs dark:bg-darkmode-light">{t}</span>)}</p>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
