"use server";

import { getProfile, requireUser } from "@/lib/session";
import { buildCtx } from "@/lib/program";
import { swapOptions, type SwapOption } from "@/lib/swap";
import { z } from "zod";

const Ex = z.object({ exerciseId: z.string().max(120), sets: z.number().int().min(0).max(30), repsMin: z.number().int().min(0).max(200), repsMax: z.number().int().min(0).max(200), restSeconds: z.number().int().min(0).max(1800).nullable(), linkNext: z.boolean().optional() });
const Input = z.object({ workout: z.array(Ex).min(1).max(40), index: z.number().int().min(0).max(39) });

/** Ranked replacements for one exercise of a workout, fitted to the signed-in person's goal, level, equipment and injury settings (src/lib/swap.ts). */
export async function getSwapOptions(raw: unknown): Promise<SwapOption[]> {
  const user = await requireUser();
  const parsed = Input.safeParse(raw);
  if (!parsed.success || parsed.data.index >= parsed.data.workout.length) return [];
  const p = await getProfile(user.id);
  const ctx = buildCtx(p.location, p.equipment, p.experience, "any", p.limits);
  return swapOptions({ goal: p.goal, level: p.experience, ctx, workout: parsed.data.workout, index: parsed.data.index });
}
