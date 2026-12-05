import { redirect } from "next/navigation";
import { getProfile, requireUser } from "@/lib/session";
import { firstIncompleteStep } from "@/lib/onboarding";

/** A signed-in person who has not finished the set-up carries on where they stopped (their answers are saved), instead of starting over. */
export default async function Onboarding() {
  const user = await requireUser();
  const p = await getProfile(user.id);
  if (p.onboarded) redirect("/onboarding/about");
  const { step, hasProgress } = firstIncompleteStep(p);
  redirect(hasProgress ? `/onboarding/${step}?resume=1` : "/onboarding/about");
}
