import Logo from "@/components/Logo";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import SeoMeta from "@/partials/SeoMeta";
import { getSession } from "@/lib/session";
import Link from "next/link";

/** Where the link in the confirmation email lands. Outside the (auth) group so it works whether or not someone is logged in on this device. */
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string | string[]; changed?: string | string[] }> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  const error = one(sp.error), changed = !!one(sp.changed);
  const session = await getSession();
  const expired = error === "token_expired" || error === "TOKEN_EXPIRED";
  return (
    <div className="flex min-h-screen flex-col">
      <SeoMeta title="Confirm your email" noindex />
      <header className="container flex items-center justify-between py-5"><Logo /><ThemeSwitcher /></header>
      <main className="container flex grow items-start justify-center pb-16 pt-2 sm:items-center sm:pt-6">
        <div className="w-full max-w-md" data-testid={error ? "verify-bad" : "verify-ok"}>
          {error ? (
            <>
              <h1 className="h3 mb-3">This link does not work</h1>
              <p role="alert" className="rounded-lg border border-border px-4 py-3 text-sm dark:border-darkmode-border">{expired ? "The link has expired (it works for 24 hours)." : "The link is not valid, or it was already used."} Log in, then in Settings (App settings) you can send a new one.</p>
            </>
          ) : (
            <>
              <h1 className="h3 mb-3">{changed ? "Your email was changed" : "Your email is confirmed"}</h1>
              <p role="status" className="rounded-lg border border-border px-4 py-3 text-sm dark:border-darkmode-border">{changed ? "Your account now uses the new address. Use it to log in and to reset your password." : "Thank you. We will use this address only if you forget your password."}</p>
            </>
          )}
          <p className="mt-6 text-sm"><Link href={session ? "/dashboard" : "/login"} className="font-semibold underline">{session ? "Go to my dashboard" : "Log in"}</Link></p>
        </div>
      </main>
    </div>
  );
}
