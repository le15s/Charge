import SharePageView from "@/components/SharePageView";
import SharedContent from "@/components/SharedContent";
import { isAdmin } from "@/lib/admin";
import { configuredOrigin, siteOrigin } from "@/lib/origins";
import { viewOf } from "@/lib/share";
import { KIND_NOUN, sharePath, SHARE_ID_RE } from "@/lib/share-ui";
import { authorStats, loadShared, myPart } from "@/lib/shared-items";
import { getProfile, getSession } from "@/lib/session";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

/** The address this site answers on: the one you configured, else the one this request came to. Used for the links in the preview. */
async function originOf(): Promise<string> {
  const set = configuredOrigin() ?? siteOrigin();
  if (set) return set;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? (/^(localhost|127\.|\[::1\])/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

type Params = { params: Promise<{ id: string }> };

/** The text that apps show when the link is pasted into a message (the picture comes from opengraph-image.tsx). The page is never put in search engines. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const rec = SHARE_ID_RE.test(id) ? await loadShared(id) : null;
  const quiet = { robots: { index: false, follow: false, nocache: true } } as const;
  const metadataBase = new URL(await originOf());
  if (!rec || rec.hidden) return { metadataBase, title: "Shared on Charge", ...quiet };
  const title = `${rec.title} · Charge`;
  const description = `A ${KIND_NOUN[rec.kind]} by @${rec.author}: ${rec.line}. Open it to save a copy and rate it.`;
  return {
    metadataBase, title, description, ...quiet,
    openGraph: { title, description, type: "website", siteName: "Charge", url: sharePath(id) },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function SharedPage({ params }: Params) {
  const { id } = await params;
  const rec = SHARE_ID_RE.test(id) ? await loadShared(id) : null;
  if (!rec) notFound();
  const session = await getSession();
  const own = session?.user.id === rec.authorId;
  const admin = isAdmin(session?.user.email);
  // something taken down after reports is shown to nobody but the person who made it (and the people who run the site)
  if (rec.hidden && !own && !admin) notFound();

  let viewer: "guest" | "setup" | "member" = "guest";
  let part: { stars: number | null; saved: boolean } = { stars: null, saved: false };
  if (session) {
    const p = await getProfile(session.user.id);
    if (p.onboarded) { viewer = "member"; part = await myPart(rec.id, session.user.id); } else viewer = "setup";
  }
  const [stats, origin] = await Promise.all([authorStats(rec.authorId), originOf()]);
  return (
    <SharePageView
      info={{ id: rec.id, kind: rec.kind, title: rec.title, note: rec.note, published: rec.published, line: rec.line, hidden: rec.hidden }}
      author={rec.author} authorStats={stats} avg={rec.avg} count={rec.count} saves={rec.saves}
      viewer={viewer} own={own} admin={admin} stars={part.stars} saved={part.saved}
      workouts={rec.payload.kind === "meals" ? 0 : rec.payload.workouts.length} origin={origin}
    >
      <SharedContent view={viewOf(rec.payload)} />
    </SharePageView>
  );
}
