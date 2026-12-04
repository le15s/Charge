import ExerciseLibrary from "@/components/ExerciseLibrary";
import Link from "next/link";
import { PageHeader } from "@/components/SectionHeaders";
import { requireOnboarded } from "@/lib/session";
import { listRoutines } from "@/lib/workouts";

export const metadata = { title: "Exercises" };

export default async function Exercises({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.slice(0, 80) ?? "";
  const { user } = await requireOnboarded();
  const routines = await listRoutines(user.id);
  return (
    <div>
      <PageHeader title="Exercises" tone="blue" action={<span className="flex flex-wrap gap-2"><Link href="/exercises/goals" className="btn btn-outline-primary btn-sm">Goals guide</Link><Link href="/exercises/methods" className="btn btn-outline-primary btn-sm">Training methods</Link></span>}>Browse the library, see how each move is done, and add it to one of your workouts.</PageHeader>
      <ExerciseLibrary initialQuery={q} routines={routines.map((r) => ({ id: r.id, name: r.name }))} />
    </div>
  );
}
