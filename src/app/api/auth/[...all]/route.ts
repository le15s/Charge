import { prepareDatabase } from "@/db/prepare";
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

const handler = toNextJsHandler(auth);

// Sign-up and sign-in are the first things that touch the database. The tables are normally made when the server starts
// (src/instrumentation.ts); this line only makes sure of it on hosting that skips that step. It costs nothing once done.
export const GET = async (req: Request) => { await prepareDatabase(); return handler.GET(req); };
export const POST = async (req: Request) => { await prepareDatabase(); return handler.POST(req); };
