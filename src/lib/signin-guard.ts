import { db } from "@/db";
import { rateLimit } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

/**
 * Stops one account's password from being guessed: after 10 wrong passwords for the same email in 15 minutes, signing in to
 * that email is refused for the rest of the 15 minutes (the "Forgot your password?" link still works). Better Auth already
 * limits requests per visitor; this adds a limit per account, so many visitors cannot share the guessing.
 * Counted in the table Better Auth uses for its limits, so it holds on serverless hosting. The same answer is given for emails
 * that have no account, so it does not reveal which emails exist.
 */
const WINDOW = 15 * 60_000, MAX = 10;
const keyOf = (email: string) => `signin-fail:${email.trim().toLowerCase().slice(0, 254)}`;

export async function signinLocked(email: string): Promise<boolean> {
  const [row] = await db.select().from(rateLimit).where(eq(rateLimit.key, keyOf(email)));
  return !!row && Date.now() - row.lastRequest < WINDOW && row.count >= MAX;
}

export async function signinFailed(email: string): Promise<void> {
  const key = keyOf(email), now = Date.now();
  const [row] = await db.select().from(rateLimit).where(eq(rateLimit.key, key));
  if (!row || now - row.lastRequest >= WINDOW) {
    await db.insert(rateLimit).values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now }).onConflictDoUpdate({ target: rateLimit.key, set: { count: 1, lastRequest: now } });
  } else {
    await db.update(rateLimit).set({ count: sql`${rateLimit.count} + 1`, lastRequest: now }).where(eq(rateLimit.key, key));
  }
}

export async function signinSucceeded(email: string): Promise<void> {
  await db.delete(rateLimit).where(eq(rateLimit.key, keyOf(email)));
}
