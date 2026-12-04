import { EXERCISE_BY_ID, isTimed } from "@/lib/exercises";
import { nextTime } from "@/lib/next-time";
import { toDisplay, type Units } from "@/lib/units";
import { earlierPerformances, getWorkout, lastPerformance } from "@/lib/workouts";

const EQUIP: Record<string, string> = { dumbbell: "dumbbell", kettlebells: "kettlebells", "e-z curl bar": "e-z curl bar" };

/** Shown under the "Workout saved" banner: what to try next time on each exercise you just did, from how it went and the sessions before. */
export default async function NextTimeList({ userId, workoutId, units }: { userId: string; workoutId: string; units: Units }) {
  const w = await getWorkout(userId, workoutId);
  if (!w || w.status !== "finished") return null;
  const mains = w.exercises.filter((e) => !e.versionOf && e.sets.some((x) => x.done && x.kind !== "warmup" && x.kind !== "skipped"));
  const ids = [...new Set(mains.map((e) => e.exerciseId))];
  const [last, earlier] = await Promise.all([lastPerformance(userId, ids), earlierPerformances(userId, ids)]);
  const items = mains.flatMap((e) => {
    const ex = EXERCISE_BY_ID[e.exerciseId]; if (!ex) return [];
    const eq = EQUIP[(ex.equipment ?? "").toLowerCase()] ?? null;
    const sg = nextTime(last[e.exerciseId] ?? [], e.repsMin ?? 8, e.repsMax ?? 12, units, (kg) => toDisplay(kg, units), eq, earlier[e.exerciseId], { timed: isTimed(e.exerciseId) });
    return sg ? [{ id: e.id, name: ex.name, sg }] : [];
  }).slice(0, 10);
  if (!items.length) return null;
  const arrow = (k: string) => (k === "up" ? "↑" : k === "down" || k === "deload" || k === "comeback" ? "↓" : "→");
  return (
    <section aria-labelledby="nexttime-h" className="mb-8 border border-border p-5 dark:border-darkmode-border" data-testid="next-time">
      <h2 id="nexttime-h" className="h5">Next time</h2>
      <p className="mt-1 text-sm text-text-light dark:text-darkmode-text-light">A starting point for your next session on each exercise. You always know best how a set felt.</p>
      <ul className="mt-3 space-y-2">
        {items.map((i) => (
          <li key={i.id} data-testid="next-item" data-kind={i.sg.kind}>
            <h3 className="h6 !mb-0">{i.name}</h3>
            <p className="text-sm"><span aria-hidden>{arrow(i.sg.kind)} </span>{i.sg.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
