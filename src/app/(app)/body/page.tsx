import { getBodyData } from "@/app/actions/body";
import { getTrainingStats } from "@/app/actions/training-stats";
import BodyHub from "@/components/BodyHub";
import { PageHeader } from "@/components/SectionHeaders";
import { db } from "@/db";
import { sleepLog } from "@/db/schema";
import { muscleWeek } from "@/lib/muscle-week";
import { requireOnboarded } from "@/lib/session";
import { desc, eq } from "drizzle-orm";

export const metadata = { title: "Body" };

export default async function Body() {
  const { user, profile } = await requireOnboarded();
  // the muscle week and the sleep log used to sit on Home; they live here now
  const [data, stats, week, sleepRows] = await Promise.all([
    getBodyData(),
    getTrainingStats(),
    muscleWeek(user.id, profile.goal),
    db.select({ day: sleepLog.day, hours: sleepLog.hours }).from(sleepLog).where(eq(sleepLog.userId, user.id)).orderBy(desc(sleepLog.day)).limit(14),
  ]);
  return (
    <div>
      <PageHeader title="Body">Your weight, your measurements and your progress photos, the muscles you train and how strong you are getting.</PageHeader>
      <BodyHub data={data} stats={stats} week={week} sleep={{ goal: profile.sleepGoalHours ?? 8, entries: sleepRows }} />
    </div>
  );
}
