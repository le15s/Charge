import { databaseIdentity, prepareDatabase } from "@/db/prepare";
import { configuredOrigin } from "@/lib/origins";
import { NextResponse } from "next/server";

/**
 * Open /api/health on your site to see whether it is ready: the database answers and has its tables.
 * It shows no secrets, only "ready" or what to fix. If tables are missing it creates them first.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const db = await prepareDatabase(true);
  const here = new URL(req.url).origin;
  const warnings: string[] = [];
  const set = configuredOrigin();
  if (!db.ok) warnings.push(db.why || "The database could not be set up. Open the Vercel logs and look for lines starting with [db].");
  if (!set) warnings.push("NEXT_PUBLIC_APP_URL and BETTER_AUTH_URL are not set. Add your site address to both, for example https://your-site.vercel.app");
  else if (set !== here && process.env.NODE_ENV === "production") warnings.push(`NEXT_PUBLIC_APP_URL / BETTER_AUTH_URL say ${set} but you opened ${here}. Links to share will use ${set}.`);
  const ok = db.ok && warnings.length === 0;
  const who = databaseIdentity();
  return NextResponse.json({ ok, database: db.ok ? "ready" : "problem", ...(who ? { databaseId: who.id, databaseFirstSeen: who.since } : {}), warnings }, { status: db.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
