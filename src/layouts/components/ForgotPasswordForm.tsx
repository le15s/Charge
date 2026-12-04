"use client";

import { authClient } from "@/lib/auth-client";
import { emailProblem } from "@/lib/credentials";
import Link from "next/link";
import { useEffect, useState } from "react";

const label = "mb-1.5 block font-medium text-text-dark dark:text-darkmode-text-dark";

/** Asks for the email and sends the reset link. The answer is always the same sentence, so nobody can find out which emails have an account. */
export default function ForgotPasswordForm({ available }: { available: boolean }) {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);

  const problem = emailProblem(email);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setTouched(true); setError("");
    if (problem || busy || wait > 0) return;
    setBusy(true);
    const { error: err } = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: "/reset-password" });
    setBusy(false);
    if (err) { setError(err.status === 429 ? "Too many tries. Wait a minute, then try again." : "Something went wrong. Check your connection and try again."); return; }
    setSent(email.trim()); setWait(60);
  }

  if (!available) {
    return (
      <div className="w-full max-w-md" data-testid="reset-unavailable">
        <h1 className="h3 mb-3">Reset your password</h1>
        <p role="status" className="rounded-lg border border-border px-4 py-3 text-sm dark:border-darkmode-border">Password reset by email is not set up on this site yet, so no email can be sent. If you own the site, the steps are in DEPLOY.md (&quot;Password reset by email&quot;).</p>
        <p className="mt-6 text-sm"><Link href="/login" className="font-semibold underline">Back to log in</Link></p>
      </div>
    );
  }
  return (
    <div className="w-full max-w-md">
      <h1 className="h3 mb-2">Reset your password</h1>
      <p className="mb-6 text-text-light dark:text-darkmode-text-light">Enter the email of your account. We send you a link to choose a new password.</p>
      {sent ? (
        <div role="status" aria-live="polite" data-testid="reset-sent" className="rounded-lg border border-border px-4 py-3 dark:border-darkmode-border">
          <p className="font-semibold">Check your email.</p>
          <p className="mt-1 text-sm">If an account uses <b>{sent}</b>, a link is on its way. It works for 1 hour. Look in the spam folder too.</p>
          <button type="button" className="btn btn-outline-primary btn-sm mt-3" disabled={wait > 0 || busy} onClick={() => setSent(null)}>{wait > 0 ? `Send again in ${wait}s` : "Send again"}</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5">
          <div>
            <label htmlFor="fp-email" className={label}>Email</label>
            <input id="fp-email" name="email" type="email" autoComplete="email" inputMode="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={touched && !!problem} aria-describedby={touched && problem ? "fp-note" : undefined} required />
            {touched && problem && <p id="fp-note" className="mt-1.5 text-sm font-medium text-red-700 dark:text-red-300">{problem}</p>}
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
          <button type="submit" className="btn btn-primary w-full !py-3 text-lg" disabled={busy || wait > 0}>{busy ? "Please wait…" : "Send the link"}</button>
        </form>
      )}
      <p className="mt-6 text-sm"><Link href="/login" className="font-semibold underline">Back to log in</Link></p>
    </div>
  );
}
