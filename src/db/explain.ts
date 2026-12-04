// Pure (no database access), so it can be checked on its own: npm run check:dberror
/** The raw database error, turned into the thing the person can fix. */
export function explainDbError(raw: string): string {
  const m = raw.toLowerCase();
  if (/write operations are forbidden|read.?only|readonly|attempt to write a readonly/.test(m)) return "The database token can only read. In Turso, create a token that is not read-only (the default \"Full access\" one), put it in DATABASE_AUTH_TOKEN on Vercel, and redeploy.";
  if (/401|403|unauthori[sz]ed|jwt|auth.*(fail|invalid|expired)|invalid token|token.*(expired|invalid)/.test(m)) return "The database refused the token. Make a new token in Turso, put it in DATABASE_AUTH_TOKEN on Vercel, and redeploy.";
  if (/enotfound|econnrefused|fetch failed|getaddrinfo|network|no answer|timed? ?out|econnreset/.test(m)) return "The database could not be reached. Check that DATABASE_URL is the address Turso shows (it starts with libsql://) and that the database still exists.";
  if (/url.*(invalid|missing|not set)|invalid url|unsupported/.test(m)) return "DATABASE_URL looks wrong. Copy it again from Turso (it starts with libsql://).";
  return "The database could not be set up. Open the Vercel logs and look for lines starting with [db].";
}
