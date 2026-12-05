"use client";

import { authClient } from "@/lib/auth-client";
import { prepareLogout } from "@/lib/offline-queue";

/** On the set-up pages: who is logged in, and a way out (so nobody feels stuck in a "create account" screen). */
export default function FlowAccount({ email }: { email: string }) {
  async function logout() {
    if (!(await prepareLogout())) return;
    await authClient.signOut({ fetchOptions: { onSuccess: () => { window.location.href = "/login"; } } });
  }
  return (
    <p className="container pb-2 text-center text-sm text-text-light dark:text-darkmode-text-light" data-testid="flow-account">
      Logged in as <b className="break-all">{email}</b>. <button type="button" onClick={logout} className="font-semibold underline">Not you? Log out</button>
    </p>
  );
}
