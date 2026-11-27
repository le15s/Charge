import { hubList, myShares } from "@/app/actions/share";
import CommunityTabs from "@/components/CommunityTabs";
import HubList from "@/components/HubList";
import { PageHeader } from "@/components/SectionHeaders";
import { requireOnboarded } from "@/lib/session";

export const metadata = { title: "Hub" };

export default async function Hub() {
  await requireOnboarded();
  const [first, mine] = await Promise.all([hubList({ sort: "top", kind: "all" }), myShares()]);
  return (
    <div>
      <PageHeader title="Community" tone="blue">Workouts, training plans and weeks of meals that people published. Save a copy of what you like and rate what you try.</PageHeader>
      <CommunityTabs />
      <HubList initial={first} mine={mine} />
    </div>
  );
}
