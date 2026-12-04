// "Other versions" of an exercise: the same movement with other equipment (an incline barbell press and an incline dumbbell press).
// A workout can list up to 3 other versions of an exercise, and during the workout the person can switch to one, either for every set still to do
// or for single sets (2 sets with dumbbells, 1 with the barbell). The suggestions come from the names and muscles of the library.
import { EXERCISES, EXERCISE_BY_ID, type Exercise } from "./exercises";
import { looksOneSided } from "./sides";

import { MAX_VERSIONS } from "./version-labels";
export { MAX_VERSIONS, versionLabels } from "./version-labels";

// words that say what the exercise is done with, or how it is held: they do not say which movement it is
const NOT_THE_MOVEMENT = new Set(["barbell", "dumbbell", "dumbbells", "db", "cable", "cables", "machine", "smith", "kettlebell", "kettlebells", "band", "bands", "ez", "e", "z", "curl bar", "bar", "lever", "leverage", "with", "the", "a", "on", "to", "and", "of", "grip", "medium", "wide", "close", "narrow", "neutral", "alternate", "alternating", "single", "one", "arm", "leg", "hand", "unilateral", "two", "standing", "seated", "bench", "chest", "version", "attachment", "rope"]);
const stem = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const SAME: Record<string, string> = { side: "lateral", laterals: "lateral", flye: "fly", flyes: "fly", flys: "fly", incline: "incline", inclined: "incline", pushdown: "pushdown", pulldown: "pulldown" };

/** The words that identify the movement itself: "Barbell Incline Bench Press - Medium Grip" and "Incline Dumbbell Press" both give {incline, press}. */
export function movementWords(name: string): string[] {
  const raw = name.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean);
  const out = raw.filter((w) => !NOT_THE_MOVEMENT.has(w)).map((w) => SAME[w] ?? stem(w));
  return [...new Set(out)];
}
const jaccard = (a: string[], b: string[]) => { const s = new Set(a); const inter = b.filter((x) => s.has(x)).length; const union = new Set([...a, ...b]).size; return union ? inter / union : 0; };

const LIFTS = new Set(["strength", "powerlifting"]);
const EQUIP_ORDER = ["dumbbell", "cable", "machine", "barbell", "kettlebells", "bands", "e-z curl bar", "body only"];

/**
 * The exercises that look like another version of this one: the same movement words and the same main muscle, but different equipment.
 * One per kind of equipment first (the closest name), then more of the same, at most `limit`.
 */
export function versionSuggestions(id: string, limit = 8): Exercise[] {
  const base = EXERCISE_BY_ID[id]; if (!base) return [];
  const words = movementWords(base.name); if (!words.length) return [];
  const main = base.primaryMuscles[0];
  const scored = EXERCISES.filter((e) => e.id !== id && LIFTS.has(e.category) && e.equipment !== base.equipment && e.primaryMuscles[0] === main)
    .map((e) => ({ e, j: jaccard(words, movementWords(e.name)) - (looksOneSided(e.name) === looksOneSided(base.name) ? 0 : 0.2) })) // a one-arm version of a two-arm exercise is a different choice, so it ranks lower
    .filter((x) => x.j >= 0.4)
    .sort((a, b) => b.j - a.j || a.e.name.length - b.e.name.length);
  const out: Exercise[] = [], used = new Set<string>();
  for (const eq of EQUIP_ORDER) { const hit = scored.find((x) => x.e.equipment === eq && !used.has(x.e.id)); if (hit) { out.push(hit.e); used.add(hit.e.id); } }
  for (const x of scored) if (!used.has(x.e.id)) { out.push(x.e); used.add(x.e.id); }
  return out.slice(0, limit);
}

/** Keep a list of version ids sane: real exercises, no repeats, not the exercise itself, at most MAX_VERSIONS. */
export function cleanVersionIds(list: unknown, own: string): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const x of list) if (typeof x === "string" && x !== own && EXERCISE_BY_ID[x] && !out.includes(x) && out.length < MAX_VERSIONS) out.push(x);
  return out;
}
