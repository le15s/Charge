import { startWorkout } from "@/app/actions/workouts";
import { SectionTitle } from "@/components/Decor";
import LevelUpCard from "@/components/LevelUpCard";
import OpenAssistantButton from "@/components/OpenAssistantButton";
import RecentWorkouts, { type RecentRow } from "@/components/RecentWorkouts";
import TodayPlan from "@/components/TodayPlan";
import TourCard from "@/components/TourCard";
import { getPlan } from "@/app/actions/plan";
import { db } from "@/db";
import { workout, workoutExercise, workoutSet } from "@/db/schema";
import { EXERCISE_BY_ID } from "@/lib/exercises";
import { requireOnboarded } from "@/lib/session";
import { setVolume } from "@/lib/sides";
import { toDisplay, type Units } from "@/lib/units";
import { fmtHours, GROUP_LABEL } from "@/lib/recovery";
import { agoText, listRoutines, routineReadiness } from "@/lib/workouts";
import { and, desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";

export const metadata = { title: "Home" };

/** Home is the basics only: who you are, what is next, and your last few workouts. Everything else lives in its own page. */
const RECENT = 3;

function whenLabel(d: Date) {
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString("en-US", { weekday: "long" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const { user, profile } = await requireOnboarded();
  const units = (profile.units === "lb" ? "lb" : "kg") as Units;
  // two independent reads: ask for them together
  const [routines, plan, finished] = await Promise.all([
    listRoutines(user.id),
    getPlan(),
    db.select().from(workout).where(and(eq(workout.userId, user.id), eq(workout.status, "finished"))).orderBy(desc(workout.startedAt)).limit(40),
  ]);

  const week = finished.filter((w) => w.startedAt.getTime() >= Date.now() - 7 * 864e5);

  // sets and volume of the latest few workouts only
  const latest = finished.slice(0, RECENT);
  const exs = latest.length ? await db.select().from(workoutExercise).where(inArray(workoutExercise.workoutId, latest.map((w) => w.id))) : [];
  const sets = exs.length ? await db.select().from(workoutSet).where(and(inArray(workoutSet.workoutExerciseId, exs.map((e) => e.id)), eq(workoutSet.done, true))) : [];
  const rows: RecentRow[] = latest.map((w) => {
    const wex = exs.filter((e) => e.workoutId === w.id);
    const ids = new Set(wex.map((e) => e.id));
    const mine = sets.filter((s) => ids.has(s.workoutExerciseId));
    const names = wex.filter((e) => sets.some((st) => st.workoutExerciseId === e.id)).map((e) => EXERCISE_BY_ID[e.exerciseId]?.name).filter(Boolean) as string[];
    const v = toDisplay(mine.filter((s) => s.kind !== "warmup").reduce((a, s) => a + setVolume(s), 0), units) ?? 0; // both sides count for a set logged per side
    return {
      id: w.id, name: w.name, when: whenLabel(w.startedAt),
      minutes: w.finishedAt ? Math.max(1, Math.round((w.finishedAt.getTime() - w.startedAt.getTime()) / 60000)) : null,
      sets: mine.length, volume: `${Math.round(v).toLocaleString("en-US")} ${units}`,
      exercises: names.slice(0, 3).join(", ") + (names.length > 3 ? ` +${names.length - 3}` : ""),
    };
  });

  // next workout in the rolling rotation (falls back to the list order)
  const byId = new Map(routines.map((r) => [r.id, r]));
  const rot = (profile.rotation ?? []).map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => !!r);
  const useRot = rot.length > 0;
  const seq = useRot ? rot : routines;
  const pos = useRot ? Math.min(profile.rotationPos, seq.length - 1) : (() => { const last = finished.find((w) => w.routineId && byId.has(w.routineId))?.routineId; return seq.length ? (Math.max(seq.findIndex((r) => r.id === last), -1) + 1) % seq.length : 0; })();
  const next = seq[pos] ?? null;
  const ready = next ? await routineReadiness(user.id, [next]) : null;

  return (
    <div className="space-y-10">
      <header>
        <h1>Hi, @{profile.displayName ?? user.name}</h1>
        <p className="mt-2 text-text-light dark:text-darkmode-text-light">
          {week.length === 0 ? "No workout logged in the last 7 days." : `${week.length} workout${week.length > 1 ? "s" : ""} in the last 7 days.`}
        </p>
        <TodayPlan items={plan.items} done={finished.map((w) => ({ at: w.startedAt.getTime(), routineId: w.routineId, name: w.name }))} />
      </header>

      {profile.levelNotice && <LevelUpCard level={profile.levelNotice} />}

      {(!profile.tourDismissed || welcome) && <TourCard name={profile.displayName ?? ""} />}

      <section aria-labelledby="next-h" className="card p-6 sm:p-8">
        {next ? (
          <>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-text-light dark:text-darkmode-text-light">Up next</p>
            <h2 id="next-h" className="mb-2">{next.name}</h2>
            {ready && <p className="mb-1 text-sm text-text-light dark:text-darkmode-text-light" data-testid="next-last-done">{agoText(ready.last[next.id])}</p>}
            {ready && ready.waiting[next.id]?.length > 0 && (
              <p className="mb-1 text-sm" data-testid="next-recovering">
                Still recovering: {ready.waiting[next.id].slice(0, 3).map((w) => GROUP_LABEL[w.group].toLowerCase()).join(", ")}. About {fmtHours(ready.waiting[next.id][0].hours)} to go (a rule of thumb: about 48 h for big muscles).
              </p>
            )}
            <p className="mb-6 mt-3">{next.exercises.slice(0, 4).map((e) => EXERCISE_BY_ID[e.exerciseId]?.name).filter(Boolean).join(" · ")}{next.exercises.length > 4 ? ` · +${next.exercises.length - 4} more` : ""}</p>
            <div className="flex flex-wrap gap-3">
              <form action={startWorkout.bind(null, next.id)}><button className="btn btn-primary">Start workout</button></form>
              <form action={startWorkout.bind(null, null)}><button className="btn btn-outline-primary">Empty workout</button></form>
              <Link href="/workouts" className="btn btn-outline-primary">All workouts</Link>
            </div>
          </>
        ) : (
          <>
            <h2 id="next-h" className="mb-2">You don&apos;t have any workouts yet</h2>
            <p className="mb-6">Create one yourself or let the assistant build a rotation from your profile.</p>
            <div className="flex flex-wrap gap-3"><OpenAssistantButton>Build with the assistant</OpenAssistantButton><Link href="/workouts/new" className="btn btn-outline-primary">Create manually</Link></div>
          </>
        )}
      </section>

      <section aria-labelledby="recent-h">
        <SectionTitle id="recent-h">Recent</SectionTitle>
        <RecentWorkouts rows={rows} />
      </section>
    </div>
  );
}
