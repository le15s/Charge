"use server";

import { saveProposal } from "@/app/actions/routines";
import { db } from "@/db";
import { mealPlan, profile, routine, sharedItem, shareRating, shareReport, shareSave, user as userTable } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { configuredOrigin } from "@/lib/origins";
import { cleanPayload, cleanText, parsePayload, summaryLine, titleFallback, type SharePayload, type SharedWorkout } from "@/lib/share";
import { avgOf, HIDE_AT, MAX_NOTE, MAX_TITLE, RANK_PRIOR, RANK_WEIGHT, SHARE_ID_RE, type ShareInfo, type ShareKind } from "@/lib/share-ui";
import { loadShared, type SharedRecord } from "@/lib/shared-items";
import { requireOnboarded } from "@/lib/session";
import { listRoutines } from "@/lib/workouts";
import { and, count, desc, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });
const HOUR = 3_600_000;
const PAGE = 12;

export type HubItem = {
  id: string; kind: ShareKind; title: string; note: string; line: string; author: string; own: boolean;
  avg: number | null; count: number; saves: number; mine: number | null; at: number; published: boolean; hidden: boolean;
  /** the author's average over everything they published, and how many ratings and items that is */
  authorAvg: number | null; authorRatings: number; authorItems: number;
};
export type HubPage = { items: HubItem[]; more: boolean };

const infoOf = (r: SharedRecord): ShareInfo => ({ id: r.id, kind: r.kind, title: r.title, note: r.note, published: r.published, line: r.line, hidden: r.hidden });
const addDays = (iso: string, n: number) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const validDay = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(`${iso}T00:00:00Z`));

/* ---------- making a share ---------- */

const CreateInput = z.object({
  kind: z.enum(["workout", "plan", "meals"]),
  routineIds: z.array(z.string().max(80)).max(16).optional(), // workout: one; plan: your workouts in order (a workout may come back later in the order)
  weekStart: z.string().optional(), // meals: the Monday of the week, YYYY-MM-DD
  title: z.string().max(200).optional(),
  publish: z.boolean().optional(),
});

async function buildPayload(userId: string, input: z.infer<typeof CreateInput>): Promise<{ payload: SharePayload } | Fail> {
  if (input.kind === "meals") {
    if (!input.weekStart || !validDay(input.weekStart)) return fail("Pick a week first.");
    const days = Array.from({ length: 7 }, (_, i) => addDays(input.weekStart!, i));
    const rows = await db.select().from(mealPlan).where(and(eq(mealPlan.userId, userId), inArray(mealPlan.day, days)));
    // recipes you wrote yourself ("mine:...") only exist for you, so they cannot be shared
    let skipped = 0;
    const byDay = days.map((day, d) => ({ d, items: rows.filter((r) => r.day === day).flatMap((r) => { if (r.recipeId.startsWith("mine:")) { skipped++; return []; } return [{ m: r.meal as "b" | "l" | "d" | "s", r: r.recipeId, s: r.servings }]; }) }));
    const payload = cleanPayload({ kind: "meals", days: byDay.filter((d) => d.items.length), skipped });
    return payload ? { payload } : fail("Plan at least one meal this week first.");
  }
  const mine = await listRoutines(userId);
  const byId = new Map(mine.map((r) => [r.id, r]));
  const ids = input.routineIds ?? [];
  if (!ids.length) return fail("Pick a workout first.");
  if (ids.some((id) => !byId.has(id))) return fail("That workout was not found.");
  const distinct = [...new Set(ids)];
  const workouts: SharedWorkout[] = distinct.map((id) => {
    const r = byId.get(id)!;
    return { name: r.name, exercises: r.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, restSeconds: e.restSeconds, linkNext: e.linkNext, perSide: e.perSide })) };
  });
  if (input.kind === "workout") {
    const payload = cleanPayload({ kind: "workout", workouts: [workouts[0]] });
    return payload ? { payload } : fail("Add at least one exercise to this workout first.");
  }
  if (distinct.length < 2) return fail("A plan needs at least two different workouts.");
  const payload = cleanPayload({ kind: "plan", workouts, order: ids.map((id) => distinct.indexOf(id)) });
  return payload && payload.kind === "plan" ? { payload } : fail("Add exercises to your workouts first.");
}

/** Makes a link for a workout, a plan or a week of meals (or finds the one you already made for the same content). */
export async function createShare(raw: unknown): Promise<{ ok: true; info: ShareInfo; origin: string | null } | Fail> {
  const { user } = await requireOnboarded();
  const input = CreateInput.safeParse(raw);
  if (!input.success) return fail("That can't be shared.");
  const built = await buildPayload(user.id, input.data);
  if ("ok" in built) return built;
  const json = JSON.stringify(built.payload);
  const origin = configuredOrigin();

  // the same content again: same link, so the Hub never fills with copies
  const [same] = await db.select({ id: sharedItem.id }).from(sharedItem).where(and(eq(sharedItem.userId, user.id), eq(sharedItem.kind, built.payload.kind), eq(sharedItem.payload, json)));
  if (same) {
    if (input.data.publish) { const r = await setPublished(same.id, true); if (!r.ok) return r; }
    const rec = await loadShared(same.id);
    if (rec) return { ok: true, info: infoOf(rec), origin };
  }
  const [{ n }] = await db.select({ n: count() }).from(sharedItem).where(and(eq(sharedItem.userId, user.id), gt(sharedItem.createdAt, new Date(Date.now() - HOUR))));
  if (n >= 30) return fail("You have shared a lot in the last hour. Try again a little later.");

  const id = randomBytes(9).toString("base64url");
  const title = cleanText(input.data.title, MAX_TITLE, titleFallback(built.payload));
  await db.insert(sharedItem).values({ id, userId: user.id, kind: built.payload.kind, title, note: "", payload: json, published: false });
  if (input.data.publish) { const r = await setPublished(id, true); if (!r.ok) return r; }
  const rec = await loadShared(id);
  if (!rec) return fail("Could not make the link. Try again.");
  return { ok: true, info: infoOf(rec), origin };
}

/** Change the title or the note of something you shared. */
export async function updateShare(id: string, patch: { title?: string; note?: string }): Promise<{ ok: true; title: string; note: string } | Fail> {
  const { user } = await requireOnboarded();
  if (!SHARE_ID_RE.test(id)) return fail("Not found.");
  const [r] = await db.select().from(sharedItem).where(and(eq(sharedItem.id, id), eq(sharedItem.userId, user.id)));
  if (!r) return fail("Not found.");
  const title = patch.title === undefined ? r.title : cleanText(patch.title, MAX_TITLE, r.title);
  const note = patch.note === undefined ? r.note : cleanText(patch.note, MAX_NOTE);
  await db.update(sharedItem).set({ title, note }).where(eq(sharedItem.id, id));
  return { ok: true, title, note };
}

/** Put something in the Hub, or take it out again. */
export async function setPublished(id: string, on: boolean): Promise<{ ok: true; published: boolean } | Fail> {
  const { user } = await requireOnboarded();
  if (!SHARE_ID_RE.test(id)) return fail("Not found.");
  const [r] = await db.select().from(sharedItem).where(and(eq(sharedItem.id, id), eq(sharedItem.userId, user.id)));
  if (!r) return fail("Not found.");
  if (on && !r.published) {
    if (r.reports >= HIDE_AT) return fail("People reported this, so it can't go in the Hub.");
    const [{ n }] = await db.select({ n: count() }).from(sharedItem).where(and(eq(sharedItem.userId, user.id), gt(sharedItem.publishedAt, new Date(Date.now() - HOUR))));
    if (n >= 10) return fail("You published a lot in the last hour. Try again a little later.");
  }
  await db.update(sharedItem).set(on ? { published: true, publishedAt: r.published ? r.publishedAt : new Date() } : { published: false }).where(eq(sharedItem.id, id));
  revalidatePath("/community/hub");
  return { ok: true, published: on };
}

/** Delete something you shared (the link stops working). Admins can delete anything. */
export async function deleteShare(id: string): Promise<{ ok: true } | Fail> {
  const { user } = await requireOnboarded();
  if (!SHARE_ID_RE.test(id)) return fail("Not found.");
  const [r] = await db.select({ userId: sharedItem.userId }).from(sharedItem).where(eq(sharedItem.id, id));
  if (!r) return { ok: true };
  if (r.userId !== user.id && !isAdmin(user.email)) return fail("That isn't yours.");
  await db.batch([
    db.delete(shareRating).where(eq(shareRating.sharedId, id)),
    db.delete(shareReport).where(eq(shareReport.sharedId, id)),
    db.delete(shareSave).where(eq(shareSave.sharedId, id)),
    db.delete(sharedItem).where(eq(sharedItem.id, id)),
  ]);
  revalidatePath("/community/hub");
  return { ok: true };
}

/* ---------- ratings, reports, saving a copy ---------- */

/** 1 to 5 stars on something published. One vote per person (changing it replaces it), never on your own. */
export async function rateShare(id: string, stars: number): Promise<{ ok: true; avg: number | null; count: number; mine: number } | Fail> {
  const { user } = await requireOnboarded();
  const s = z.number().int().min(1).max(5).safeParse(stars);
  if (!s.success || !SHARE_ID_RE.test(id)) return fail("Pick 1 to 5 stars.");
  const rec = await loadShared(id);
  if (!rec || !rec.published || rec.hidden) return fail("This can't be rated.");
  if (rec.authorId === user.id) return fail("You can't rate your own.");
  const [{ n }] = await db.select({ n: count() }).from(shareRating).where(and(eq(shareRating.userId, user.id), gt(shareRating.updatedAt, new Date(Date.now() - HOUR))));
  if (n >= 60) return fail("That's a lot of ratings in an hour. Try again a little later.");
  const [prev] = await db.select({ stars: shareRating.stars }).from(shareRating).where(and(eq(shareRating.sharedId, id), eq(shareRating.userId, user.id)));
  const now = new Date();
  await db.batch([
    db.insert(shareRating).values({ sharedId: id, userId: user.id, stars: s.data, updatedAt: now }).onConflictDoUpdate({ target: [shareRating.sharedId, shareRating.userId], set: { stars: s.data, updatedAt: now } }),
    db.update(sharedItem).set(prev ? { ratingSum: sql`${sharedItem.ratingSum} + ${s.data - prev.stars}` } : { ratingSum: sql`${sharedItem.ratingSum} + ${s.data}`, ratingCount: sql`${sharedItem.ratingCount} + 1` }).where(eq(sharedItem.id, id)),
  ]);
  const [row] = await db.select({ sum: sharedItem.ratingSum, count: sharedItem.ratingCount }).from(sharedItem).where(eq(sharedItem.id, id));
  return { ok: true, avg: avgOf(row.sum, row.count), count: row.count, mine: s.data };
}

/** Report something. At 3 different people it is hidden from everyone but its author. */
export async function reportShare(id: string): Promise<{ ok: true } | Fail> {
  const { user } = await requireOnboarded();
  if (!SHARE_ID_RE.test(id)) return fail("Not found.");
  const rec = await loadShared(id);
  if (!rec) return fail("Not found.");
  if (rec.authorId === user.id) return fail("That's yours.");
  await db.insert(shareReport).values({ sharedId: id, userId: user.id, createdAt: new Date() }).onConflictDoNothing();
  await db.update(sharedItem).set({ reports: sql`(select count(*) from ${shareReport} where ${shareReport.sharedId} = ${id})` }).where(eq(sharedItem.id, id));
  // No revalidatePath here on purpose: it would also redraw the page the reporter is on, and when this report is the third one that page would turn into
  // "This link doesn't work any more" before they ever see "Thanks, reported". The Hub and the link are read fresh on every visit anyway.
  return { ok: true };
}

/** Admins only: wipes the reports of an item that people reported unfairly, so it is visible again. */
export async function clearReports(id: string): Promise<{ ok: true } | Fail> {
  const { user } = await requireOnboarded();
  if (!SHARE_ID_RE.test(id)) return fail("Not found.");
  if (!isAdmin(user.email)) return fail("That isn't allowed.");
  await db.batch([
    db.delete(shareReport).where(eq(shareReport.sharedId, id)),
    db.update(sharedItem).set({ reports: 0 }).where(eq(sharedItem.id, id)),
  ]);
  revalidatePath("/community/hub");
  return { ok: true };
}

/**
 * Saves a copy for you: workouts and plans go into My workouts (a plan can also become your rotation), a week of meals goes into your planner for the week you pick
 * (what you already planned stays). Counts once per person in "saves".
 */
export async function saveShared(id: string, opts?: { asRotation?: boolean; weekStart?: string }): Promise<{ ok: true; kind: ShareKind; saved: number } | Fail> {
  const { user } = await requireOnboarded();
  if (!SHARE_ID_RE.test(id)) return fail("Not found.");
  const rec = await loadShared(id);
  if (!rec || (rec.hidden && rec.authorId !== user.id)) return fail("This was removed.");
  const since = new Date(Date.now() - 10 * 60_000);
  let saved = 0;
  if (rec.payload.kind === "meals") {
    if (!opts?.weekStart || !validDay(opts.weekStart)) return fail("Pick a week.");
    const [{ n }] = await db.select({ n: count() }).from(mealPlan).where(and(eq(mealPlan.userId, user.id), gt(mealPlan.createdAt, since)));
    if (n > 300) return fail("Slow down a little and try again in a few minutes.");
    const days = Array.from({ length: 7 }, (_, i) => addDays(opts.weekStart!, i));
    const have = await db.select().from(mealPlan).where(and(eq(mealPlan.userId, user.id), inArray(mealPlan.day, days)));
    const taken = new Set(have.map((r) => `${r.day}|${r.meal}|${r.recipeId}`));
    const rows = rec.payload.days.flatMap((d) => d.items.flatMap((i) => (taken.has(`${days[d.d]}|${i.m}|${i.r}`) ? [] : [{ id: crypto.randomUUID(), userId: user.id, day: days[d.d], meal: i.m, recipeId: i.r, servings: i.s }])));
    if (rows.length) await db.insert(mealPlan).values(rows);
    saved = rows.length;
    revalidatePath("/food");
  } else {
    const [{ n }] = await db.select({ n: count() }).from(routine).where(and(eq(routine.userId, user.id), eq(routine.source, "shared"), gt(routine.createdAt, since)));
    if (n >= 40) return fail("Slow down a little and try again in a few minutes.");
    const r = await saveProposal(rec.payload.workouts.map((w) => ({ name: w.name, exercises: w.exercises })), false, "shared");
    if (!r.ok) return fail(r.error);
    saved = r.ids.length;
    if (rec.payload.kind === "plan" && opts?.asRotation) {
      await db.update(profile).set({ rotation: rec.payload.order.map((i) => r.ids[i]), rotationPos: 0, updatedAt: new Date() }).where(eq(profile.userId, user.id));
      revalidatePath("/workouts"); revalidatePath("/dashboard");
    }
  }
  if (rec.authorId !== user.id) {
    const ins = await db.insert(shareSave).values({ sharedId: id, userId: user.id, createdAt: new Date() }).onConflictDoNothing();
    if (ins.rowsAffected) await db.update(sharedItem).set({ saves: sql`${sharedItem.saves} + 1` }).where(eq(sharedItem.id, id));
  }
  return { ok: true, kind: rec.kind, saved };
}

/* ---------- the Hub ---------- */

type Row = {
  id: string; kind: string; title: string; note: string; payload: string; userId: string; published: boolean; reports: number;
  sum: number; count: number; saves: number; publishedAt: Date | null; createdAt: Date; name: string; display: string | null;
};

async function toItems(rows: Row[], meId: string): Promise<HubItem[]> {
  if (!rows.length) return [];
  const authors = [...new Set(rows.map((r) => r.userId))];
  const [agg, mine] = await Promise.all([
    db.select({ userId: sharedItem.userId, sum: sql<number>`coalesce(sum(${sharedItem.ratingSum}), 0)`, cnt: sql<number>`coalesce(sum(${sharedItem.ratingCount}), 0)`, items: sql<number>`count(*)` })
      .from(sharedItem).where(and(eq(sharedItem.published, true), lt(sharedItem.reports, HIDE_AT), inArray(sharedItem.userId, authors))).groupBy(sharedItem.userId),
    db.select({ id: shareRating.sharedId, stars: shareRating.stars }).from(shareRating).where(and(eq(shareRating.userId, meId), inArray(shareRating.sharedId, rows.map((r) => r.id)))),
  ]);
  const am = new Map(agg.map((a) => [a.userId, a]));
  const mm = new Map(mine.map((m) => [m.id, m.stars]));
  return rows.flatMap((r): HubItem[] => {
    const payload = parsePayload(r.payload);
    if (!payload || payload.kind !== r.kind) return [];
    const a = am.get(r.userId);
    return [{
      id: r.id, kind: payload.kind, title: r.title, note: r.note, line: summaryLine(payload), author: r.display ?? r.name, own: r.userId === meId,
      avg: avgOf(r.sum, r.count), count: r.count, saves: r.saves, mine: mm.get(r.id) ?? null, at: (r.publishedAt ?? r.createdAt).getTime(), published: r.published, hidden: r.reports >= HIDE_AT,
      authorAvg: a ? avgOf(Number(a.sum), Number(a.cnt)) : null, authorRatings: a ? Number(a.cnt) : 0, authorItems: a ? Number(a.items) : 0,
    }];
  });
}

const cols = {
  id: sharedItem.id, kind: sharedItem.kind, title: sharedItem.title, note: sharedItem.note, payload: sharedItem.payload, userId: sharedItem.userId, published: sharedItem.published,
  reports: sharedItem.reports, sum: sharedItem.ratingSum, count: sharedItem.ratingCount, saves: sharedItem.saves, publishedAt: sharedItem.publishedAt, createdAt: sharedItem.createdAt,
  name: userTable.name, display: profile.displayName,
};

/** What people published, a page at a time. "top" needs a few votes to climb (see rankScore). */
export async function hubList(opts?: { sort?: "top" | "new" | "saved"; kind?: ShareKind | "all"; offset?: number }): Promise<HubPage> {
  const { user } = await requireOnboarded();
  const sort = opts?.sort ?? "top";
  const offset = Math.max(0, Math.min(2000, Math.floor(opts?.offset ?? 0)));
  const kind = opts?.kind && opts.kind !== "all" && ["workout", "plan", "meals"].includes(opts.kind) ? opts.kind : null;
  const rank = sql`((${sharedItem.ratingSum} + ${RANK_PRIOR * RANK_WEIGHT}) * 1.0 / (${sharedItem.ratingCount} + ${RANK_WEIGHT}))`;
  const order = sort === "new" ? [desc(sharedItem.publishedAt)] : sort === "saved" ? [desc(sharedItem.saves), desc(sharedItem.publishedAt)] : [desc(rank), desc(sharedItem.publishedAt)];
  const rows = await db.select(cols).from(sharedItem).innerJoin(userTable, eq(userTable.id, sharedItem.userId)).leftJoin(profile, eq(profile.userId, sharedItem.userId))
    .where(and(eq(sharedItem.published, true), lt(sharedItem.reports, HIDE_AT), kind ? eq(sharedItem.kind, kind) : undefined)).orderBy(...order).limit(PAGE + 1).offset(offset);
  return { items: await toItems(rows.slice(0, PAGE), user.id), more: rows.length > PAGE };
}

/** Everything you shared, published or not. */
export async function myShares(): Promise<HubItem[]> {
  const { user } = await requireOnboarded();
  const rows = await db.select(cols).from(sharedItem).innerJoin(userTable, eq(userTable.id, sharedItem.userId)).leftJoin(profile, eq(profile.userId, sharedItem.userId))
    .where(eq(sharedItem.userId, user.id)).orderBy(desc(sharedItem.createdAt)).limit(100);
  return toItems(rows, user.id);
}
