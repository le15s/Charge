import { getPlan } from "@/app/actions/plan";
import { PageHeader } from "@/components/SectionHeaders";
import PlanCalendar from "@/components/PlanCalendar";
import { db } from "@/db";
import { workout } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { and, desc, eq, gte } from "drizzle-orm";

export const metadata = { title: "Plan" };

export default async function Plan() {
  const { user } = await requireOnboarded();
  // what was actually trained in the last ~100 days (days are worked out in the browser, in your own time zone)
  const since = new Date(Date.now() - 100 * 86400000);
  const [plan, trained] = await Promise.all([
    getPlan(),
    db.select({ at: workout.startedAt, routineId: workout.routineId, name: workout.name }).from(workout).where(and(eq(workout.userId, user.id), eq(workout.status, "finished"), gte(workout.startedAt, since))).orderBy(desc(workout.startedAt)),
  ]);
  return (
    <div>
      <PageHeader title="Plan">Put your workouts on a calendar. Charge shows what you did, what you missed, and can fill the coming weeks from your workout rotation.</PageHeader>
      <PlanCalendar items={plan.items} routines={plan.routines} perWeek={plan.perWeek} hasRotation={plan.rotation.length > 0} done={trained.map((t) => ({ at: t.at.getTime(), routineId: t.routineId, name: t.name }))} />
    </div>
  );
}
