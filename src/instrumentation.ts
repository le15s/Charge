/**
 * Runs once when a server instance starts, before it answers any request (Next.js "instrumentation").
 * It makes sure the database has its tables (see src/db/prepare.ts). Whatever happens here, the site must still start.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { prepareDatabase } = await import("@/db/prepare");
    await prepareDatabase();
  } catch (e) {
    console.error("[db] Could not check the database when the server started:", e instanceof Error ? e.message : e);
  }
}
