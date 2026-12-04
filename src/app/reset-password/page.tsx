import Logo from "@/components/Logo";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import SeoMeta from "@/partials/SeoMeta";

/** Outside the (auth) group on purpose: a person who is still logged in on this device must still be able to use the link from their email. */
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[]; error?: string | string[] }> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  const token = one(sp.token);
  return (
    <div className="flex min-h-screen flex-col">
      <SeoMeta title="Choose a new password" noindex />
      <header className="container flex items-center justify-between py-5"><Logo /><ThemeSwitcher /></header>
      <main className="container flex grow items-start justify-center pb-16 pt-2 sm:items-center sm:pt-6">
        <ResetPasswordForm token={token && /^[A-Za-z0-9_-]{10,80}$/.test(token) ? token : null} badLink={!!one(sp.error)} />
      </main>
    </div>
  );
}
