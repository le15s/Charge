import Link from "next/link";

export type RecentRow = { id: string; name: string; when: string; minutes: number | null; sets: number; volume: string; exercises: string };

export default function RecentWorkouts({ rows }: { rows: RecentRow[] }) {
  if (!rows.length) return (
    <div className="card p-8 text-center"><p className="text-lg font-semibold text-text-dark dark:text-darkmode-text-dark">No workouts yet</p><p className="mt-1">Finish your first workout and it shows up here.</p></div>
  );
  return (
    <ol className="card divide-y divide-border dark:divide-darkmode-border">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 grow">
            <p className="truncate font-semibold text-text-dark dark:text-darkmode-text-dark">{r.name}</p>
            <p className="truncate text-sm text-text-light dark:text-darkmode-text-light">{r.exercises}</p>
          </div>
          <div className="shrink-0 text-right text-sm">
            <p className="font-semibold text-text-dark dark:text-darkmode-text-dark">{r.when}</p>
            <p className="tabular-nums text-text-light dark:text-darkmode-text-light">{r.minutes ? `${r.minutes} min · ` : ""}{r.sets} sets · {r.volume}</p>
          </div>
        </li>
      ))}
      <li className="px-5 py-3 text-center"><Link href="/history" className="text-sm font-semibold text-text-dark underline underline-offset-4 dark:text-darkmode-text-dark">See the full history</Link></li>
    </ol>
  );
}
