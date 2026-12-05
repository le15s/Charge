import OnboardingStep from "@/components/OnboardingStep";
import { getProfile, requireUser } from "@/lib/session";
import { STEPS, type Step } from "@/lib/onboarding";
import { cleanLimits } from "@/lib/limits";
import { notFound } from "next/navigation";

export default async function Page({ params, searchParams }: { params: Promise<{ step: string }>; searchParams: Promise<{ resume?: string }> }) {
  const { step } = await params;
  const { resume } = await searchParams;
  if (!STEPS.includes(step as Step)) notFound();
  const user = await requireUser();
  const p = await getProfile(user.id);
  const initial = {
    displayName: p.displayName ?? (user.name ?? "").replace(/[^a-zA-Z0-9_.]/g, "").slice(0, 20),
    gender: p.gender, birthYear: p.birthYear, heightCm: p.heightCm, weightKg: p.weightKg, goalWeightKg: p.goalWeightKg,
    units: p.units, heightUnit: p.heightUnit, trainingTime: p.trainingTime, trainingSince: p.trainingSince, goal: p.goal, experience: p.experience, location: p.location, equipment: p.equipment ?? [],
    activity: p.activity, diet: p.diet, injuries: p.injuries, limits: cleanLimits(p.limits), onboarded: p.onboarded,
  };
  return (
    <div className="w-full max-w-xl">
      {resume && !p.onboarded && (
        <p role="status" data-testid="resume-note" className="mb-6 border border-border px-4 py-3 text-sm dark:border-darkmode-border">
          <b>Welcome back.</b> You are logged in, but the profile questions were not finished last time. Your answers so far are saved: finish the last steps and you are in.
        </p>
      )}
      <OnboardingStep key={step} step={step as Step} initial={initial} />
    </div>
  );
}
