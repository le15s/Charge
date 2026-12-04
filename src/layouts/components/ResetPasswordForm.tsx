"use client";

import { authClient } from "@/lib/auth-client";
import { passwordProblem } from "@/lib/credentials";
import Link from "next/link";
import { useState } from "react";

const label = "mb-1.5 block font-medium text-text-dark dark:text-darkmode-text-dark";

/** The page the email link opens: choose a new password. `token` comes from the link; `badLink` is set when the link was already used or has run out. */
export default function ResetPasswordForm({ token, badLink }: { token: string | null; badLink: boolean }) {
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [dead, setDead] = useState(badLink || !token);

  const problem = passwordProblem(pw);
  const mismatch = again.length > 0 && again !== pw ? "The two passwords are not the same." : "";
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setTouched(true); setError("");
    if (problem || again !== pw || busy || !token) return;
    setBusy(true);
    const { error: err } = await authClient.resetPassword({ newPassword: pw, token });
    setBusy(false);
    if (!err) { setDone(true); return; }
    if (/token/i.test(`${err.code ?? ""} ${err.message ?? ""}`)) { setDead(true); return; }
    setError(err.status === 429 ? "Too many tries. Wait a moment, then try again." : err.message || "Something went wrong. Try again.");
  }

  if (done) {
    return (
      <div className="w-full max-w-md" data-testid="reset-done">
        <h1 className="h3 mb-3">Password changed</h1>
        <p role="status" className="rounded-lg border border-border px-4 py-3 text-sm dark:border-darkmode-border">Your new password is saved. For your safety you were signed out on your other devices.</p>
        <Link href="/login" className="btn btn-primary mt-6 inline-block !px-6">Log in</Link>
      </div>
    );
  }
  if (dead) {
    return (
      <div className="w-full max-w-md" data-testid="reset-dead">
        <h1 className="h3 mb-3">This link does not work</h1>
        <p role="alert" className="rounded-lg border border-border px-4 py-3 text-sm dark:border-darkmode-border">The link was already used or is older than 1 hour. Ask for a new one.</p>
        <Link href="/forgot-password" className="btn btn-primary mt-6 inline-block !px-6">Get a new link</Link>
      </div>
    );
  }
  return (
    <div className="w-full max-w-md">
      <h1 className="h3 mb-2">Choose a new password</h1>
      <p className="mb-6 text-text-light dark:text-darkmode-text-light">At least 8 characters. A longer phrase is stronger.</p>
      <form onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label htmlFor="rp-pw" className={label}>New password</label>
          <input id="rp-pw" type={show ? "text" : "password"} autoComplete="new-password" className="form-input" value={pw} onChange={(e) => setPw(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={touched && !!problem} aria-describedby="rp-pw-note" required />
          <p id="rp-pw-note" className={`mt-1.5 text-sm ${touched && problem ? "font-medium text-red-700 dark:text-red-300" : "text-text-light dark:text-darkmode-text-light"}`}>{touched && problem ? problem : " "}</p>
        </div>
        <div>
          <label htmlFor="rp-again" className={label}>Type it again</label>
          <input id="rp-again" type={show ? "text" : "password"} autoComplete="new-password" className="form-input" value={again} onChange={(e) => setAgain(e.target.value)} aria-invalid={!!mismatch} aria-describedby="rp-again-note" required />
          <p id="rp-again-note" className="mt-1.5 text-sm font-medium text-red-700 dark:text-red-300">{mismatch || " "}</p>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show the password</label>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
        <button type="submit" className="btn btn-primary w-full !py-3 text-lg" disabled={busy}>{busy ? "Please wait…" : "Save the new password"}</button>
      </form>
    </div>
  );
}
