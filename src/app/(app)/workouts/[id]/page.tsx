import RoutineEditor from "@/components/RoutineEditor";
import { toLite, EXERCISE_BY_ID } from "@/lib/exercises";
import { requireOnboarded } from "@/lib/session";
import { getRoutine } from "@/lib/workouts";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = { title: "Edit workout" };

export default async function EditWorkout({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, profile } = await requireOnboarded();
  const r = await getRoutine(user.id, id);
  if (!r) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="sr-only">Edit workout: {r.name}</h1>
      <Link href="/workouts" className="mb-4 inline-block text-sm underline">← My workouts</Link>
      <RoutineEditor routineId={r.id} goal={profile.goal} initialName={r.name} initialExercises={r.exercises.map((e) => ({ id: e.id, exerciseId: e.exerciseId, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, restSeconds: e.restSeconds, linkNext: e.linkNext, perSide: e.perSide, lite: toLite(e.exerciseId), alts: (e.altIds ?? []).filter((x) => !!EXERCISE_BY_ID[x]).map((x) => toLite(x)) }))} />
    </div>
  );
}
