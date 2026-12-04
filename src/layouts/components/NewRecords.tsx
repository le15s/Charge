import { EXERCISE_BY_ID } from "@/lib/exercises";
import { setRows } from "@/lib/progress-db";
import { KIND_LABEL, KIND_ORDER, analyse, showValue } from "@/lib/records";
import { toDisplay, type Units } from "@/lib/units";

/** Shown under the "Workout saved" banner: what you beat in the workout you just finished. Nothing is shown when there is no record, which is normal. */
export default async function NewRecords({ userId, workoutId, units }: { userId: string; workoutId: string; units: Units }) {
  const { events } = analyse(await setRows(userId));
  const mine = events.filter((e) => e.wid === workoutId);
  if (!mine.length) return null;
  const disp = (kg: number) => toDisplay(kg, units);
  const exercises = [...new Set(mine.map((e) => e.ex))];
  return (
    <section aria-labelledby="newrec-h" className="mb-8 border border-border p-5 dark:border-darkmode-border" data-testid="new-records">
      <h2 id="newrec-h" className="h5">New records ({mine.length})</h2>
      <ul className="rec-list mt-3">
        {exercises.map((ex) => (
          <li key={ex}>
            <h3 className="h6">{EXERCISE_BY_ID[ex]?.name ?? ex}</h3>
            <dl className="rec-kinds">
              {KIND_ORDER.map((k) => mine.find((e) => e.ex === ex && e.kind === k)).filter((e) => !!e).map((e) => (
                <div key={e!.kind}><dt>{KIND_LABEL[e!.kind]}</dt><dd>{showValue(e!.kind, e!.value, disp, units)} <small>was {showValue(e!.kind, e!.previous, disp, units)}</small></dd></div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}
