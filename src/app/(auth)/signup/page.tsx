import AuthForm from "@/components/AuthForm";
import SeoMeta from "@/partials/SeoMeta";
import { googleEnabled } from "@/lib/auth";
import { safeNext } from "@/lib/share-ui";

/** ?next= is only used to come back to a shared link (/s/<id>) after signing in; anything else is ignored. */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const sp = await searchParams;
  const next = safeNext(Array.isArray(sp.next) ? sp.next[0] : sp.next);
  return (
    <>
      <SeoMeta title="Sign up" />
      <AuthForm mode="signup" googleEnabled={googleEnabled} next={next} />
    </>
  );
}
