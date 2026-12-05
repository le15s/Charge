import { db, schema } from "@/db";
import { siteOrigin, trustedOrigins } from "@/lib/origins";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { signinFailed, signinLocked, signinSucceeded } from "@/lib/signin-guard";
import { emailProblem, passwordProblem, usernameProblem } from "@/lib/credentials";
import { mailConfigured, resetEmail, sendMail, verifyEmailMail } from "@/lib/mail";
import { sql } from "drizzle-orm";

const googleConfigured = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const googleEnabled = googleConfigured;
/** True when an email service is set up (see src/lib/mail.ts): the "forgot password" page only offers the form then. */
export const resetByEmailAvailable = () => mailConfigured();

const isRuntime = process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
if (isRuntime && (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.startsWith("change-me"))) {
  throw new Error("BETTER_AUTH_SECRET is not set. Add a long random string to your hosting environment variables.");
}
export const auth = betterAuth({
  // The address you set (BETTER_AUTH_URL), or this Vercel project's own address when it is not set.
  baseURL: process.env.BETTER_AUTH_URL ?? siteOrigin(),
  // Addresses the forms may be sent from: NEXT_PUBLIC_APP_URL, TRUSTED_ORIGINS (for example the www version) and this Vercel project's own addresses.
  trustedOrigins: trustedOrigins(),
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  emailAndPassword: {
    enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true,
    // "Forgot your password?": a link by email, valid for one hour. Whoever resets the password is signed out everywhere else.
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      const r = await sendMail({ to: user.email, ...resetEmail(user.name ?? "", url) });
      // never shown to the person (it would reveal whether the email has an account): the owner finds it in the hosting logs
      if (!r.ok) console.error(`[mail] The password reset email could not be sent: ${r.why}`);
    },
  },
  // "Confirm your email": a link sent after sign-up (and to the new address when the email is changed). It never blocks logging in:
  // it only tells the site that the address is real, so a typo is found now and not on the day the password is forgotten.
  emailVerification: {
    sendOnSignUp: true, autoSignInAfterVerification: true, expiresIn: 24 * 60 * 60,
    sendVerificationEmail: async ({ user, url, token }) => {
      if (!mailConfigured()) return; // no mail service yet: sign-up must not fail or wait
      // the token says whether this is a new account or a changed address (it is only read here to pick the wording; the library checks it when the link is opened)
      let changing = false;
      try { const pl = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()); changing = !!pl.updateTo || pl.requestType === "change-email-verification"; } catch { /* plain wording */ }
      const r = await Promise.race([
        sendMail({ to: user.email, ...verifyEmailMail(user.name ?? "", url, changing) }),
        new Promise<{ ok: false; why: string }>((res) => setTimeout(() => res({ ok: false, why: "the mail service took more than 8 seconds" }), 8000)),
      ]);
      if (!r.ok) console.error(`[mail] The confirmation email could not be sent: ${r.why}`);
    },
  },
  socialProviders: googleConfigured
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! } }
    : {},
  // On in production by default. Counters live in the database (not in memory) so they hold on serverless hosting.
  rateLimit: { storage: "database" },
  // Stay signed in for 60 days (the sign-in is renewed whenever you open the site after a day), so an update or a quiet month does not log anyone out.
  session: { expiresIn: 60 * 24 * 60 * 60, updateAge: 60 * 60 },
  // Changing the email goes through the form in Settings (src/app/actions/account.ts), which asks for the password first.
  user: { deleteUser: { enabled: true }, changeEmail: { enabled: true } },
  // The same rules as the sign-up form, applied again here because a form can be bypassed.
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const body = (ctx.body ?? {}) as { name?: unknown; email?: unknown; password?: unknown; newPassword?: unknown };
      const fail = (message: string) => { throw new APIError("BAD_REQUEST", { message }); };
      if (ctx.path === "/sign-in/email") {
        const e = typeof body.email === "string" ? body.email : "";
        if (e && (await signinLocked(e))) throw new APIError("TOO_MANY_REQUESTS", { message: "Too many wrong passwords for this account. Wait 15 minutes, or use \"Forgot your password?\"." });
      }
      if (ctx.path === "/sign-up/email") {
        const name = typeof body.name === "string" ? body.name : "", email = typeof body.email === "string" ? body.email : "", pw = typeof body.password === "string" ? body.password : "";
        const p = usernameProblem(name) || emailProblem(email) || passwordProblem(pw, { email, username: name });
        if (p) fail(p);
        // one person per username (compared without capital letters)
        const taken = await db.select({ id: schema.user.id }).from(schema.user).where(sql`lower(${schema.user.name}) = ${name.trim().toLowerCase()}`).limit(1);
        if (taken.length) fail("That username is taken. Try another one.");
      }
      if (ctx.path === "/change-email") {
        // the web address itself is closed: only the Settings form (a server call, which has checked the password) may change an email
        if (ctx.request) throw new APIError("FORBIDDEN", { message: "Change your email in Settings, with your password." });
        const e = typeof (ctx.body as { newEmail?: unknown })?.newEmail === "string" ? (ctx.body as { newEmail: string }).newEmail : "";
        const p = emailProblem(e);
        if (p) fail(p);
      }
      if (ctx.path === "/reset-password" || ctx.path === "/change-password") {
        const pw = typeof body.newPassword === "string" ? body.newPassword : "";
        const p = passwordProblem(pw);
        if (p) fail(p);
      }
    }),
    // counts the wrong passwords of an account (see src/lib/signin-guard.ts); a right password starts the count again
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const e = (ctx.body as { email?: unknown } | undefined)?.email;
      if (typeof e !== "string" || !e) return;
      if (isAPIError(ctx.context.returned)) { if ((ctx.context.returned as { status?: unknown }).status !== "TOO_MANY_REQUESTS" && !(await signinLocked(e))) await signinFailed(e); }
      else await signinSucceeded(e);
    }),
  },
  plugins: [nextCookies()],
});
