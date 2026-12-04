"use client";

import { emailProblem, passwordProblem, usernameProblem } from "@/lib/credentials";
import { authClient } from "@/lib/auth-client";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/** How strong a password is, 0 to 4. Length counts most; a mix of letters, digits and symbols adds a little. */
function strength(p: string) {
  if (!p) return 0;
  if (p.length < 8) return 0.5;
  let s = 1;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s += 0.5;
  if (/\d/.test(p)) s += 0.5;
  if (/[^a-zA-Z0-9]/.test(p)) s += 0.5;
  return Math.min(4, Math.max(1, Math.floor(s + 0.5)));
}
const STRENGTH_WORD = ["", "Weak", "Okay", "Good", "Strong"];

function Eye({ off }: { off: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

const label = "mb-1.5 block font-medium text-text-dark dark:text-darkmode-text-dark";
const hint = "mt-1.5 text-sm text-text-light dark:text-darkmode-text-light";
const bad = "mt-1.5 text-sm font-medium text-red-700 dark:text-red-300";

/** `next` is a shared link (/s/<id>) to come back to after signing in or finishing the set-up; it was already checked by safeNext on the server. */
export default function AuthForm({ mode, googleEnabled, next = null }: { mode: "login" | "signup"; googleEnabled: boolean; next?: string | null }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [v, setV] = useState({ username: "", email: "", password: "", confirm: "" });
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const refs = { username: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null), confirm: useRef<HTMLInputElement>(null) };
  const isSignup = mode === "signup";

  const name = v.username.trim(), email = v.email.trim();
  const problems = {
    username: isSignup ? usernameProblem(name) : "",
    email: emailProblem(email),
    password: isSignup ? passwordProblem(v.password, { email, username: name }) : (!v.password ? "Enter your password." : ""),
    confirm: isSignup && v.password !== v.confirm ? "The two passwords don't match yet." : "",
  };
  const fields = (isSignup ? ["username", "email", "password", "confirm"] : ["email", "password"]) as (keyof typeof problems)[];
  const done = fields.map((f) => !problems[f] && (f !== "confirm" || !!v.confirm));
  const score = strength(v.password);
  const show1 = (f: keyof typeof problems) => (seen[f] || seen.all) && problems[f];

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => { setV((o) => ({ ...o, [k]: e.target.value })); if (error) setError(""); };
  const blur = (k: string) => () => setSeen((s) => ({ ...s, [k]: true }));

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const first = fields.find((f) => problems[f]);
    if (first) { setSeen({ all: true }); refs[first].current?.focus(); return; }
    setBusy(true);
    const res = isSignup
      ? await authClient.signUp.email({ name, email, password: v.password, callbackURL: "/email-verified" })
      : await authClient.signIn.email({ email, password: v.password });
    setBusy(false);
    if (res.error) return setError(res.error.message || (res.error.status >= 500 ? "Our server had a problem, so nothing was saved. Please try again in a minute." : "Something went wrong. Please try again."));
    // someone who came from a shared link goes back to it: straight away after logging in, after the set-up questions when they just signed up
    if (isSignup && next) { try { sessionStorage.setItem("charge-next", next); } catch { /* private mode: they land on the dashboard instead */ } }
    router.push(isSignup ? "/onboarding" : (next ?? "/dashboard"));
    router.refresh();
  }

  async function google() {
    setError("");
    if (next) { try { sessionStorage.setItem("charge-next", next); } catch { /* ignore */ } }
    const res = await authClient.signIn.social({ provider: "google", callbackURL: next ?? "/dashboard" });
    if (res?.error) setError(res.error.message ?? "Google sign-in failed.");
  }

  const check = (f: keyof typeof problems) => done[fields.indexOf(f)] && <span aria-hidden className="text-sm font-bold text-emerald-600 dark:text-emerald-400">✓</span>;
  const inv = (f: keyof typeof problems) => (show1(f) ? true : undefined);

  return (
    <MotionConfig reducedMotion="user">
      <div className="w-full max-w-md border border-border bg-body dark:border-darkmode-border dark:bg-darkmode-body">

        {/* the form */}
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1, ease: [0.2, 0.8, 0.2, 1] }} className="px-6 py-7 sm:px-9 sm:py-9 lg:py-12">
          <h2 className="h3 mb-5">{isSignup ? "Let's get you set up" : "Log in"}</h2>

          {googleEnabled && (
            <>
              <button type="button" onClick={google} className="btn btn-outline-primary mb-4 w-full">
                Continue with Google
              </button>
              <div className="mb-4 flex items-center gap-3 text-sm text-text-light dark:text-darkmode-text-light">
                <span className="h-px grow bg-border dark:bg-darkmode-border" />or use email<span className="h-px grow bg-border dark:bg-darkmode-border" />
              </div>
            </>
          )}

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {isSignup && (
              <div>
                <div className="flex items-center justify-between"><label htmlFor="username" className={label}>Username</label>{check("username")}</div>
                <input ref={refs.username} id="username" name="username" value={v.username} onChange={set("username")} onBlur={blur("username")} className="form-input" autoComplete="username" maxLength={20} aria-invalid={inv("username")} aria-describedby="username-note" required />
                <p id="username-note" className={show1("username") ? bad : hint}>{show1("username") || "This is how you'll show up in the community."}</p>
              </div>
            )}
            <div>
              <div className="flex items-center justify-between"><label htmlFor="email" className={label}>Email</label>{check("email")}</div>
              <input ref={refs.email} id="email" name="email" type="email" value={v.email} onChange={set("email")} onBlur={blur("email")} className="form-input" autoComplete="email" placeholder="you@example.com" aria-invalid={inv("email")} aria-describedby="email-note" required />
              {show1("email") && <p id="email-note" className={bad}>{problems.email}</p>}
            </div>
            <div>
              <div className="flex items-center justify-between"><label htmlFor="password" className={label}>Password</label>{isSignup ? check("password") : <Link href="/forgot-password" className="mb-1.5 text-sm font-medium underline" data-testid="forgot-link">Forgot your password?</Link>}</div>
              <div className="relative">
                <input ref={refs.password} id="password" name="password" type={show ? "text" : "password"} value={v.password} onChange={set("password")} onBlur={(e) => { blur("password")(); setCaps(false); void e; }} onKeyUp={(e) => setCaps(e.getModifierState?.("CapsLock") ?? false)} className="form-input !pr-12" autoComplete={isSignup ? "new-password" : "current-password"} aria-invalid={inv("password")} aria-describedby="password-note" required />
                <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-text-light hover:text-text-dark dark:text-darkmode-text-light dark:hover:text-darkmode-text-dark"><Eye off={show} /></button>
              </div>
              <div id="password-note">
                {show1("password") ? <p className={bad}>{problems.password}</p> : isSignup && !v.password ? <p className={hint}>At least 8 characters. A longer phrase is stronger.</p> : null}
                {caps && <p className="mt-1.5 text-sm font-medium text-amber-800 dark:text-amber-300">Caps Lock is on.</p>}
              </div>
              {isSignup && v.password && (
                <div className="mt-2" aria-live="polite">
                  <div className="flex gap-1" aria-hidden>
                    {[1, 2, 3, 4].map((n) => <span key={n} className={`h-1.5 grow rounded-full transition-colors duration-300 ${score >= n ? (score <= 1 ? "bg-red-500" : score === 2 ? "bg-amber-500" : "bg-emerald-500") : "bg-border dark:bg-darkmode-border"}`} />)}
                  </div>
                  <p className="mt-1 text-sm text-text-light dark:text-darkmode-text-light">{score < 1 ? "Too short yet" : `Strength: ${STRENGTH_WORD[score]}`}</p>
                </div>
              )}
            </div>
            {isSignup && (
              <div>
                <div className="flex items-center justify-between"><label htmlFor="confirm" className={label}>Confirm password</label>{check("confirm")}</div>
                <input ref={refs.confirm} id="confirm" name="confirm" type={show ? "text" : "password"} value={v.confirm} onChange={set("confirm")} onBlur={blur("confirm")} className="form-input" autoComplete="new-password" aria-invalid={inv("confirm")} aria-describedby="confirm-note" required />
                {(show1("confirm") || (v.confirm && problems.confirm && v.confirm.length >= v.password.length)) && <p id="confirm-note" className={bad}>{problems.confirm}</p>}
              </div>
            )}
            <div aria-live="assertive">{error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}</div>
            {error && !isSignup && /invalid|password|email/i.test(error) && <p className={hint} data-testid="login-hint">Check the email and password. An account made on another copy of this site (for example one running on your own computer) does not exist here. <Link href="/forgot-password" className="underline">Forgot your password?</Link></p>}
            <button type="submit" className="btn btn-primary group w-full !py-3 text-lg" disabled={busy}>
              {busy ? (<span className="inline-flex items-center gap-2"><span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />Please wait…</span>) : (<>{isSignup ? "Create account" : "Log in"} <span aria-hidden className="ml-1 inline-block transition-transform group-hover:translate-x-1">→</span></>)}
            </button>
            {isSignup && <p className="text-center text-xs text-text-light dark:text-darkmode-text-light">By creating an account you agree to the <Link href="/terms" className="underline">Terms</Link> and the <Link href="/privacy-policy" className="underline">Privacy Policy</Link>. You must be 14 or older.</p>}
          </form>

          <p className="mt-6 text-center text-sm">
            {isSignup ? (<>Already have an account? <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold underline">Log in</Link></>) : (<>New here? <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-semibold underline">Create an account</Link></>)}
          </p>
        </motion.div>
      </div>
    </MotionConfig>
  );
}
