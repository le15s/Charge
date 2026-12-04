"use client";

import { requestEmailChange } from "@/app/actions/account";
import { authClient } from "@/lib/auth-client";
import { emailProblem } from "@/lib/credentials";
import { useEffect, useState, useTransition } from "react";

const label = "mb-1.5 block font-medium text-text-dark dark:text-darkmode-text-dark";

/** The email of the account: whether it was confirmed, send the link again, and change it (the new address only counts once its owner opens the link). */
export default function EmailCard({ email, verified, mailReady, hasPassword }: { email: string; verified: boolean; mailReady: boolean; hasPassword: boolean }) {
  const [wait, setWait] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState("");
  const [pw, setPw] = useState("");
  const [touched, setTouched] = useState(false);
  const [pending, start] = useTransition();
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);

  async function resend() {
    setMsg(null);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/email-verified" });
    if (error) { setMsg({ ok: false, text: error.status === 429 ? "Too many tries. Wait a minute, then try again." : "The link could not be sent. Check your connection and try again." }); return; }
    setWait(60); setMsg({ ok: true, text: `A link was sent to ${email}. Look in the spam folder too.` });
  }
  const problem = emailProblem(next);
  function change(e: React.FormEvent) {
    e.preventDefault(); setTouched(true); setMsg(null);
    if (problem || !pw) return;
    start(async () => {
      const r = await requestEmailChange(next, pw);
      if (r.ok) { setMsg({ ok: true, text: r.message }); setPw(""); setNext(""); setTouched(false); setOpen(false); }
      else setMsg({ ok: false, text: r.error });
    });
  }

  return (
    <div className="max-w-sm space-y-3" data-testid="email-card">
      <h3 className="h6">Email</h3>
      <p className="text-sm">
        <span data-testid="email-now" className="break-all font-semibold text-text-dark dark:text-darkmode-text-dark">{email}</span>{" "}
        <span data-testid="email-status" className="ml-1 whitespace-nowrap border border-border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide dark:border-darkmode-border">{verified ? "Confirmed" : "Not confirmed"}</span>
      </p>
      {!verified && (mailReady
        ? <div className="text-sm"><p className="mb-2 text-text-light dark:text-darkmode-text-light">We use this address if you forget your password, so make sure it is yours. Wrong address? Change it below.</p><button type="button" className="btn btn-outline-primary btn-sm" disabled={wait > 0} onClick={resend}>{wait > 0 ? `Send again in ${wait}s` : "Send me the confirmation link"}</button></div>
        : <p className="text-sm text-text-light dark:text-darkmode-text-light">Email is not set up on this site yet, so no confirmation can be sent.</p>)}
      {hasPassword && mailReady && (open ? (
        <form onSubmit={change} noValidate className="grid gap-3">
          <div>
            <label htmlFor="ne-email" className={label}>New email</label>
            <input id="ne-email" type="email" autoComplete="email" inputMode="email" className="form-input !py-3" value={next} onChange={(e) => setNext(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={touched && !!problem} aria-describedby={touched && problem ? "ne-note" : undefined} />
            {touched && problem && <p id="ne-note" className="mt-1.5 text-sm font-medium text-red-700 dark:text-red-300">{problem}</p>}
          </div>
          <div>
            <label htmlFor="ne-pw" className={label}>Your password</label>
            <input id="ne-pw" type="password" autoComplete="current-password" className="form-input !py-3" value={pw} onChange={(e) => setPw(e.target.value)} />
          </div>
          <div className="flex gap-3"><button className="btn btn-primary" disabled={pending}>{pending ? "Please wait…" : "Send the link"}</button><button type="button" className="btn btn-outline-primary" onClick={() => { setOpen(false); setNext(""); setPw(""); setTouched(false); }}>Cancel</button></div>
          <p className="text-xs text-text-light dark:text-darkmode-text-light">A link is sent to the new address. Your email changes only when you open it.</p>
        </form>
      ) : <div><button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setOpen(true)}>Change email</button></div>)}
      {msg && <p role={msg.ok ? "status" : "alert"} data-testid="email-msg" className={`text-sm ${msg.ok ? "" : "text-red-700 dark:text-red-300"}`}>{msg.text}</p>}
    </div>
  );
}
