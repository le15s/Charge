const origin = (value: string | undefined): string | null => {
  const v = value?.trim();
  if (!v) return null;
  try { return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).origin; } catch { return null; }
};

/** The addresses Vercel gives this project by itself (its own domain, the branch address and this deployment's address). */
const vercelOrigins = () => [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL].map(origin);

/** The address you set for the site (BETTER_AUTH_URL), or the project's own Vercel address when it is not set. */
export const siteOrigin = (): string | undefined => origin(process.env.BETTER_AUTH_URL) ?? vercelOrigins()[0] ?? undefined;

/**
 * Addresses the sign-in forms may be submitted from: the ones you set, the extra ones in TRUSTED_ORIGINS,
 * and this Vercel project's own addresses (so a slightly different address does not block sign-up).
 */
export function trustedOrigins(): string[] {
  const set = [process.env.BETTER_AUTH_URL, process.env.NEXT_PUBLIC_APP_URL, ...(process.env.TRUSTED_ORIGINS ?? "").split(",")].map(origin);
  return [...new Set([...set, ...vercelOrigins()].filter((o): o is string => !!o))];
}

/** The address you configured for links (NEXT_PUBLIC_APP_URL, else BETTER_AUTH_URL). */
export const configuredOrigin = (): string | null => origin(process.env.NEXT_PUBLIC_APP_URL) ?? origin(process.env.BETTER_AUTH_URL);
