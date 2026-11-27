import Logo from "@/components/Logo";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import { getSession } from "@/lib/session";
import Link from "next/link";

/** A shared link is public: anyone can open it, signed in or not. A small page frame without the app's menus. */
export default async function SharedLayout({ children }: { children: React.ReactNode }) {
  const signedIn = !!(await getSession());
  return (
    <div className="flex min-h-screen flex-col">
      <header className="container flex items-center justify-between gap-3 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          {signedIn
            ? <Link href="/dashboard" className="btn btn-outline-primary btn-sm">Open Charge</Link>
            : <Link href="/login" className="btn btn-outline-primary btn-sm">Log in</Link>}
          <ThemeSwitcher />
        </div>
      </header>
      <main className="container grow pb-16 pt-2 sm:pt-6">{children}</main>
    </div>
  );
}
