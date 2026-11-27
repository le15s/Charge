/* Reading shared items from the database (server side), for the share page, its preview picture and the actions. */
import { db } from "@/db";
import { profile, sharedItem, shareRating, shareSave, user as userTable } from "@/db/schema";
import { parsePayload, summaryLine, type SharePayload } from "@/lib/share";
import { avgOf, HIDE_AT, SHARE_ID_RE, type ShareKind } from "@/lib/share-ui";
import { and, eq, inArray, lt, sql } from "drizzle-orm";

export type SharedRecord = {
  id: string; kind: ShareKind; title: string; note: string; authorId: string; author: string;
  published: boolean; hidden: boolean; avg: number | null; count: number; saves: number; at: number; line: string; payload: SharePayload;
};

/** One shared item, or null when the link is wrong, the item was deleted or its content is damaged. */
export async function loadShared(id: string): Promise<SharedRecord | null> {
  if (!SHARE_ID_RE.test(id)) return null;
  const [r] = await db.select({
    id: sharedItem.id, kind: sharedItem.kind, title: sharedItem.title, note: sharedItem.note, payload: sharedItem.payload, authorId: sharedItem.userId,
    published: sharedItem.published, reports: sharedItem.reports, sum: sharedItem.ratingSum, count: sharedItem.ratingCount, saves: sharedItem.saves, at: sharedItem.createdAt,
    name: userTable.name, display: profile.displayName,
  }).from(sharedItem).innerJoin(userTable, eq(userTable.id, sharedItem.userId)).leftJoin(profile, eq(profile.userId, sharedItem.userId)).where(eq(sharedItem.id, id));
  if (!r) return null;
  const payload = parsePayload(r.payload);
  if (!payload || payload.kind !== r.kind) return null;
  return {
    id: r.id, kind: payload.kind, title: r.title, note: r.note, authorId: r.authorId, author: r.display ?? r.name, published: r.published, hidden: r.reports >= HIDE_AT,
    avg: avgOf(r.sum, r.count), count: r.count, saves: r.saves, at: r.at.getTime(), line: summaryLine(payload), payload,
  };
}

/** The little a chat card needs about an item. */
export type SharedBrief = { id: string; kind: ShareKind; title: string; line: string; author: string; authorId: string; hidden: boolean; avg: number | null; count: number };

/** Several items at once (for the cards in a chat), by id. Items that were deleted, or whose content is damaged, are not in the result. */
export async function loadSharedBriefs(ids: string[]): Promise<Map<string, SharedBrief>> {
  const list = [...new Set(ids.filter((i) => SHARE_ID_RE.test(i)))].slice(0, 100);
  const out = new Map<string, SharedBrief>();
  if (!list.length) return out;
  const rows = await db.select({
    id: sharedItem.id, kind: sharedItem.kind, title: sharedItem.title, payload: sharedItem.payload, authorId: sharedItem.userId,
    reports: sharedItem.reports, sum: sharedItem.ratingSum, count: sharedItem.ratingCount, name: userTable.name, display: profile.displayName,
  }).from(sharedItem).innerJoin(userTable, eq(userTable.id, sharedItem.userId)).leftJoin(profile, eq(profile.userId, sharedItem.userId)).where(inArray(sharedItem.id, list));
  for (const r of rows) {
    const payload = parsePayload(r.payload);
    if (!payload || payload.kind !== r.kind) continue;
    out.set(r.id, { id: r.id, kind: payload.kind, title: r.title, line: summaryLine(payload), author: r.display ?? r.name, authorId: r.authorId, hidden: r.reports >= HIDE_AT, avg: avgOf(r.sum, r.count), count: r.count });
  }
  return out;
}

/** What one signed-in person has done with an item: their own stars, and whether they saved a copy. */
export async function myPart(id: string, userId: string): Promise<{ stars: number | null; saved: boolean }> {
  const [[rate], [save]] = await Promise.all([
    db.select({ stars: shareRating.stars }).from(shareRating).where(and(eq(shareRating.sharedId, id), eq(shareRating.userId, userId))),
    db.select({ x: shareSave.sharedId }).from(shareSave).where(and(eq(shareSave.sharedId, id), eq(shareSave.userId, userId))),
  ]);
  return { stars: rate?.stars ?? null, saved: !!save };
}

/** What everything one person published has earned in all: the average over all its ratings (the person's rating is never typed in by anyone; it is only this). */
export async function authorStats(userId: string): Promise<{ avg: number | null; ratings: number; items: number }> {
  const [r] = await db.select({ sum: sql<number>`coalesce(sum(${sharedItem.ratingSum}), 0)`, cnt: sql<number>`coalesce(sum(${sharedItem.ratingCount}), 0)`, items: sql<number>`count(*)` })
    .from(sharedItem).where(and(eq(sharedItem.userId, userId), eq(sharedItem.published, true), lt(sharedItem.reports, HIDE_AT)));
  const cnt = Number(r?.cnt ?? 0);
  return { avg: avgOf(Number(r?.sum ?? 0), cnt), ratings: cnt, items: Number(r?.items ?? 0) };
}
