"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

/** A thin strip for accounts whose email was never confirmed (only when the site can send email). It shows on the dashboard only (so it does not pile up with the other strips) and can be put away for 7 days. */
export default function EmailConfirmPrompt({ email }: { email: string }) {
  const path = usePathname();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try { const t = Number(localStorage.getItem("email-confirm-skip") || 0); setHidden(Date.now() - t < 7 * 86_400_000); } catch { setHidden(false); }
  }, []);
  if (hidden || path !== "/dashboard") return null;
  const skip = () => { setHidden(true); try { localStorage.setItem("email-confirm-skip", String(Date.now())); } catch { /* storage can be blocked */ } };
  return (
    <div role="region" aria-label="Confirm your email" data-testid="email-prompt" className="border-b border-border bg-card dark:border-darkmode-border dark:bg-darkmode-card">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 text-sm">
        <p className="min-w-0 flex-1"><b>Is {email} your email?</b> It is the only way to get back in if you forget your password. Open the link we sent, or fix the address.</p>
        <div className="flex shrink-0 gap-2">
          <Link href="/settings?tab=app" className="btn btn-primary btn-sm">Check my email</Link>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={skip}>Later</button>
        </div>
      </div>
    </div>
  );
}
