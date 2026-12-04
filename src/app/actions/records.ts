"use server";

import { requireUser } from "@/lib/session";
import { bestsFor } from "@/lib/progress-db";
import type { Best } from "@/lib/records";
import { z } from "zod";

/** The workout screen asks for the all-time bests of exercises that were added or swapped in after it opened. */
export async function getBests(exerciseIds: string[]): Promise<Record<string, Best>> {
  const user = await requireUser();
  const ids = z.array(z.string().min(1).max(200)).max(60).safeParse(exerciseIds);
  if (!ids.success) return {};
  return bestsFor(user.id, ids.data);
}
