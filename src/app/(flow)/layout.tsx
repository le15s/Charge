import Logo from "@/components/Logo";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import FlowAccount from "@/components/FlowAccount";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Set up your profile" };

export default async function FlowLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="container flex items-center justify-between py-5">
        <Logo />
        <ThemeSwitcher />
      </header>
      <FlowAccount email={user.email} />
      <main className="container flex grow justify-center pb-16 pt-2">{children}</main>
    </div>
  );
}
