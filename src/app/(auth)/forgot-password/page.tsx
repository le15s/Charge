import ForgotPasswordForm from "@/components/ForgotPasswordForm";
import SeoMeta from "@/partials/SeoMeta";
import { resetByEmailAvailable } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <>
      <SeoMeta title="Reset your password" noindex />
      <ForgotPasswordForm available={resetByEmailAvailable()} />
    </>
  );
}
