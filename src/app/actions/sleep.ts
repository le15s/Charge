"use server";

import { db } from "@/db";
import { profile, sleepLog } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => { const t = Date.parse(`${d}T00:00:00Z`); return !isNaN(t) && t < Date.now() + 36 * 3_600_000; }, "Not a valid day"); // a day in the future is never valid (36 h covers every time zone)
const Hours = z.number().min(0.25).max(16);

/** Save how long the person slept (one value per morning; saving again replaces it). */
export async function logSleep(day: string, hours: number) {
  const user = await requireUser();
  const d = Day.safeParse(day), h = Hours.safeParse(hours);
  if (!d.success || !h.success) return { ok: false as const, error: "Enter hours between 0.25 and 16." };
  const value = Math.round(h.data * 4) / 4;
  await db.insert(sleepLog).values({ id: crypto.randomUUID(), userId: user.id, day: d.data, hours: value })
    .onConflictDoUpdate({ target: [sleepLog.userId, sleepLog.day], set: { hours: value } });
  revalidatePath("/body");
  return { ok: true as const, hours: value };
}

export async function deleteSleep(day: string) {
  const user = await requireUser();
  const d = Day.safeParse(day); if (!d.success) return;
  await db.delete(sleepLog).where(and(eq(sleepLog.userId, user.id), eq(sleepLog.day, d.data)));
  revalidatePath("/body");
}

export async function setSleepGoal(hours: number) {
  const user = await requireUser();
  const h = z.number().min(4).max(12).safeParse(hours);
  if (!h.success) return { ok: false as const, error: "Pick a goal between 4 and 12 hours." };
  const value = Math.round(h.data * 4) / 4;
  await db.update(profile).set({ sleepGoalHours: value }).where(eq(profile.userId, user.id));
  revalidatePath("/body");
  return { ok: true as const, hours: value };
}
