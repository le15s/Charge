"use server";

import { HEADS, type HeadKey } from "@/lib/heads";
import { isGroup, searchParts, type PartSearch } from "@/lib/part-search";
import { buildCtx } from "@/lib/program";
import { getProfile, requireUser } from "@/lib/session";
import { z } from "zod";

const Input = z.object({
  group: z.string().max(20),
  parts: z.array(z.string().max(30)).max(8),
  /** show exercises for every kind of equipment, not only the person's own */
  anyEquipment: z.boolean().optional(),
  /** exercises already in the workout (so the list leans toward other movements) */
  have: z.array(z.string().max(120)).max(80).optional(),
});

/**
 * The body map picker: the exercises that work a muscle, or the picked parts of it, best first for the signed-in person's goal, level, equipment and
 * injury settings (src/lib/part-search.ts says how they are ordered). Returns null for a muscle or part that does not exist.
 */
export async function searchByParts(raw: unknown): Promise<PartSearch | null> {
  const user = await requireUser();
  const input = Input.safeParse(raw);
  if (!input.success || !isGroup(input.data.group)) return null;
  const p = await getProfile(user.id);
  const ctx = buildCtx(p.location, p.equipment, p.experience, "any", p.limits);
  const parts = input.data.parts.filter((k): k is HeadKey => k in HEADS);
  return searchParts({ group: input.data.group, parts, anyEquipment: input.data.anyEquipment, have: input.data.have }, { goal: p.goal, ctx });
}
