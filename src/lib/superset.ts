// Client-safe. Exercises with "superset with next" switched on are done back to back, with no rest between them.
// A chain of two is a superset, three a tri-set, four or more a giant set. The last exercise of a workout can never link onward.

export type Linkable = { linkNext?: boolean | null };

/** Runs of consecutive exercises that belong together: [[0], [1, 2], [3]] means the second and third exercise are a superset. */
export function groupsOf(rows: Linkable[]): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < rows.length; ) {
    let j = i;
    while (j < rows.length - 1 && rows[j].linkNext) j++;
    out.push(Array.from({ length: j - i + 1 }, (_, k) => i + k));
    i = j + 1;
  }
  return out;
}

export const groupName = (size: number) => (size <= 1 ? "" : size === 2 ? "Superset" : size === 3 ? "Tri-set" : "Giant set");

export type GroupInfo = { letter: string; place: number; size: number; first: boolean; last: boolean; name: string };
/** For each exercise: null when it stands alone, otherwise its group letter (A, B...), its place in the group and the group size. */
export function groupInfo(rows: Linkable[]): (GroupInfo | null)[] {
  const out: (GroupInfo | null)[] = rows.map(() => null);
  let letter = 0;
  for (const g of groupsOf(rows)) {
    if (g.length < 2) continue;
    const L = String.fromCharCode(65 + (letter++ % 26));
    g.forEach((idx, k) => { out[idx] = { letter: L, place: k + 1, size: g.length, first: k === 0, last: k === g.length - 1, name: groupName(g.length) }; });
  }
  return out;
}

/**
 * Take an exercise out of a list (or move it): the link flags that would now point at the wrong neighbour are switched off,
 * so a superset never changes partner by surprise. Returns the ids whose link must be cleared.
 */
export function linksToClearAfterRemove<T extends Linkable & { id: string }>(rows: T[], removedId: string): string[] {
  const i = rows.findIndex((r) => r.id === removedId);
  if (i <= 0) return [];
  const prev = rows[i - 1];
  // the one before it pointed at the removed exercise: it only keeps the link when the removed one linked on to a new partner
  return prev.linkNext && !rows[i].linkNext ? [prev.id] : [];
}

/** Moving a row swaps it with a neighbour. Everything around the swap is unlinked. */
export function linksToClearAfterMove<T extends Linkable & { id: string }>(rows: T[], i: number, j: number): string[] {
  const lo = Math.min(i, j);
  const ids = [rows[i]?.id, rows[j]?.id, rows[lo - 1]?.id].filter((x): x is string => !!x);
  return [...new Set(ids)];
}
