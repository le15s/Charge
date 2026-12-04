// Client-safe bits of "other versions of an exercise" (the rest, with the suggestions, is in versions.ts, which needs the whole exercise list).

export const MAX_VERSIONS = 3;

/** A short name for each version on its chip: the equipment when that tells them apart ("Barbell", "Dumbbell"), else the exercise name. */
export function versionLabels(items: { id: string; name: string; equipment: string }[]): Record<string, string> {
  const count = new Map<string, number>();
  for (const x of items) count.set(x.equipment, (count.get(x.equipment) ?? 0) + 1);
  return Object.fromEntries(items.map((x) => [x.id, (count.get(x.equipment) ?? 0) === 1 ? x.equipment : x.name]));
}
