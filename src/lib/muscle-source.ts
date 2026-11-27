import checks from "@/data/muscle-checks.json";

export type MuscleSource = { result: "consistent" | "convention" | "adjusted"; note: string; title: string; url: string };
const BY_ID = new Map((checks as { id: string; result: MuscleSource["result"]; note: string; nasm: { title: string; url: string } }[]).map((c) => [c.id, { result: c.result, note: c.note, title: c.nasm.title, url: c.nasm.url } satisfies MuscleSource]));

/** What was checked for this exercise's muscle tags against the NASM exercise library, or null when it was not individually checked. */
export const muscleSource = (id: string): MuscleSource | null => BY_ID.get(id) ?? null;
/** Counts for the Methods page. */
export const muscleCheckCounts = () => {
  const c = { total: 0, consistent: 0, convention: 0, adjusted: 0 };
  for (const v of BY_ID.values()) { c.total++; c[v.result]++; }
  return c;
};
