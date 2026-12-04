import { EXERCISE_BY_ID } from "@/lib/exercises";
import { setRows } from "@/lib/progress-db";
import { KIND_LABEL, KIND_ORDER, analyse, showValue, type ExerciseRecords, type RecordEvent } from "@/lib/records";
import { toDisplay, type Units } from "@/lib/units";
import LocalDate from "./LocalDate";

const DAY = 86_400_000;
const nameOf = (id: string) => EXERCISE_BY_ID[id]?.name ?? id;

/** Your best for each exercise, and the records you set in the last 30 days. Worked out from finished workouts only (see src/lib/records.ts for the rules). */
export default async function RecordsView({ userId, units }: { userId: string; units: Units }) {
  const { byExercise, events } = analyse(await setRows(userId));
  if (!byExercise.size) {
    return <div className="border border-dashed border-border p-12 text-center dark:border-darkmode-border"><h2 className="h4 mb-2">No records yet</h2><p>Finish a workout and your best for each exercise will show up here.</p></div>;
  }
  const disp = (kg: number) => toDisplay(kg, units);
  const show = (k: Parameters<typeof showValue>[0], v: number) => showValue(k, v, disp, units);

  // one entry per exercise and workout, newest first
  const since = Date.now() - 30 * DAY;
  const groups = new Map<string, { ex: string; at: number; items: RecordEvent[] }>();
  for (const e of events) {
    if (e.at < since) continue;
    const key = `${e.wid}|${e.ex}`;
    const g = groups.get(key) ?? { ex: e.ex, at: e.at, items: [] };
    g.items.push(e); groups.set(key, g);
  }
  const recent = [...groups.values()].sort((a, b) => b.at - a.at).slice(0, 20);
  const all = [...byExercise.values()].sort((a, b) => b.lastAt - a.lastAt);

  const card = (r: ExerciseRecords) => (
    <li key={r.ex} data-testid="rec-ex">
      <h3 className="h6">{nameOf(r.ex)}</h3>
      <dl className="rec-kinds">
        {KIND_ORDER.filter((k) => r.best[k] != null).map((k) => (
          <div key={k}><dt>{KIND_LABEL[k]}</dt><dd>{show(k, r.best[k]!)} <small><LocalDate ms={r.when[k]!} /></small></dd></div>
        ))}
      </dl>
      <p className="rec-was mt-1">In {r.sessions} workout{r.sessions === 1 ? "" : "s"}</p>
    </li>
  );

  return (
    <div className="space-y-10">
      <p className="max-w-2xl text-text-light dark:text-darkmode-text-light">
        A record needs a higher weight, estimated 1RM, rep count or hold than anything you logged for that exercise before. The first time you log an exercise is the starting point, not a record. Warm-up and skipped sets do not count. The estimated 1RM is weight × (1 + reps ÷ 30), with reps capped at 12: a rough guide, not a test.
      </p>

      <section aria-labelledby="recent-h">
        <h2 id="recent-h" className="h5 mb-3">Records in the last 30 days</h2>
        {recent.length === 0 ? (
          <p data-testid="no-recent">No new records in the last 30 days. Beat your best weight, or do more reps at the same weight, and it shows up here.</p>
        ) : (
          <ul className="rec-list" data-testid="recent-records">
            {recent.map((g) => (
              <li key={`${g.at}|${g.ex}`}>
                <h3 className="h6">{nameOf(g.ex)} <small className="rec-was"><LocalDate ms={g.at} /></small></h3>
                <dl className="rec-kinds">
                  {KIND_ORDER.map((k) => g.items.find((i) => i.kind === k)).filter((i): i is RecordEvent => !!i).map((i) => (
                    <div key={i.kind}><dt>{KIND_LABEL[i.kind]}</dt><dd>{show(i.kind, i.value)} <small>was {show(i.kind, i.previous)}</small></dd></div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="best-h">
        <h2 id="best-h" className="h5 mb-3">Your best, exercise by exercise ({all.length})</h2>
        <ul className="rec-list">{all.slice(0, 30).map(card)}</ul>
        {all.length > 30 && (
          <details className="mt-3">
            <summary className="cursor-pointer font-semibold">Show the other {all.length - 30} exercises</summary>
            <ul className="rec-list mt-3">{all.slice(30).map(card)}</ul>
          </details>
        )}
      </section>
    </div>
  );
}
