"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { account, rateLimit } from "@/db/schema";
import { emailProblem } from "@/lib/credentials";
import { mailConfigured } from "@/lib/mail";
import { requireUser } from "@/lib/session";
import { and, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";

/** At most 5 tries per 10 minutes per account (counted in the same table Better Auth uses), so the password cannot be guessed through this form. */
async function tooManyTries(userId: string): Promise<boolean> {
  const key = `change-email:${userId}`, now = Date.now(), window = 10 * 60_000;
  const [row] = await db.select().from(rateLimit).where(eq(rateLimit.key, key));
  if (!row || now - row.lastRequest > window) {
    await db.insert(rateLimit).values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now }).onConflictDoUpdate({ target: rateLimit.key, set: { count: 1, lastRequest: now } });
    return false;
  }
  if (row.count >= 5) return true;
  await db.update(rateLimit).set({ count: sql`${rateLimit.count} + 1` }).where(eq(rateLimit.key, key));
  return false;
}

export type EmailResult = { ok: true; message: string } | { ok: false; error: string };

/**
 * Change the email of the account. The new address only replaces the old one when its owner opens the link sent there
 * (so a mistyped address can never lock anyone out), and the password has to be given first.
 */
export async function requestEmailChange(newEmail: string, password: string): Promise<EmailResult> {
  const user = await requireUser();
  const email = String(newEmail ?? "").trim();
  const bad = emailProblem(email);
  if (bad) return { ok: false, error: bad };
  if (email.toLowerCase() === user.email.toLowerCase()) return { ok: false, error: "That is already your email." };
  if (!mailConfigured()) return { ok: false, error: "Email is not set up on this site yet, so the confirmation link cannot be sent. The owner can set it up (DEPLOY.md, section 6)." };
  const [cred] = await db.select({ id: account.id }).from(account).where(and(eq(account.userId, user.id), eq(account.providerId, "credential")));
  if (!cred) return { ok: false, error: "This account signs in with Google, so its email comes from Google." };
  if (await tooManyTries(user.id)) return { ok: false, error: "Too many tries. Wait a few minutes, then try again." };
  const h = await headers();
  try {
    await auth.api.verifyPassword({ body: { password: String(password ?? "") }, headers: h });
  } catch {
    return { ok: false, error: "That password is not right." };
  }
  try {
    await auth.api.changeEmail({ body: { newEmail: email, callbackURL: "/email-verified?changed=1" }, headers: h });
  } catch {
    return { ok: false, error: "The link could not be sent. Try again in a minute." };
  }
  // the same answer whether or not another account already uses that address, so nobody can find out which emails have accounts
  return { ok: true, message: `If ${email} can be used, a link is on its way to it. Your email changes when you open that link (it works for 24 hours). Look in the spam folder too.` };
}
