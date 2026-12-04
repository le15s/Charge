import raw from "@/data/exercises.json";
import extras from "@/data/exercise-extras.json";
import added from "@/data/variation-exercises.json";
import variations from "@/data/variations.json";
import muscleFixes from "@/data/muscle-fixes.json";
import { restClass, type RestClass } from "./rest";
import { createSearch } from "./smart-search";
import mechanicFixes from "@/data/mechanic-fixes.json";

export type Exercise = {
  id: string;
  name: string;
  force: string | null;
  level: "beginner" | "intermediate" | "expert";
  mechanic: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  category: string;
  instructions: string[];
};

/** Light version that is safe to send to the browser. */
export type ExerciseLite = { id: string; name: string; muscles: string; equipment: string; level: string; timed: boolean; /** the kind of exercise as far as rest goes (src/lib/rest.ts), so the browser can show the rest that suits it */ rc: RestClass };

type Raw = {
  id: string; name: string; force: string | null; level: Exercise["level"]; mechanic: string | null; equipment: string;
  primary: string[]; secondary: string[]; category: string; instructions: string[];
};

/** Corrections to the library's muscle tags where an official source disagrees (src/data/muscle-fixes.json, each with its reason and source). */
const FIX = muscleFixes as Record<string, { primary: string[]; secondary: string[] }>;
/** "Compound or isolation" labels. The library leaves it empty for 23 of its 603 strength exercises (Barbell Bench Press, Hammer Curl...) and marks some clearly wrong (a row as single-joint, a fly as multi-joint).
 *  src/data/mechanic-fixes.json fills in 19 of the empty ones and corrects 12 wrong ones (31 in all). Four lifts stay empty (Double Kettlebell Windmill, Kettlebell Figure 8, Reverse Hyperextension, Side Bridge):
 *  they count as single-joint work. The empty labels on stretches, cardio and three jumps do not matter, as those are not lifted. */
const MECH = mechanicFixes as Record<string, string>;

/** The library plus the exercises that were missing from it (src/data/variation-exercises.json: variations such as the Pendlay row or the low-bar squat, with instructions written for Charge).
 *  Each one goes in its alphabetical place; the order of the rest of the library does not change. */
const ALL: Raw[] = [...(raw as Raw[])];
for (const n of added.exercises as Raw[]) {
  const at = ALL.findIndex((x) => x.name.toLowerCase() > n.name.toLowerCase());
  ALL.splice(at < 0 ? ALL.length : at, 0, n);
}

export const EXERCISES: Exercise[] = ALL.map((e) => ({
  id: e.id, name: e.name, force: e.force, level: e.level, mechanic: MECH[e.id] ?? e.mechanic ?? null,
  equipment: e.equipment === "none" ? null : e.equipment,
  primaryMuscles: FIX[e.id]?.primary ?? e.primary, secondaryMuscles: FIX[e.id]?.secondary ?? e.secondary, category: e.category, instructions: e.instructions,
}));
export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
export const EXERCISE_BY_NAME: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.name.toLowerCase(), e]));

export const equipmentKey = (e: Exercise) => e.equipment ?? "none";

/** Timed holds (planks etc.) are logged in seconds rather than reps. */
export const isTimed = (x: string | Exercise) => {
  const e = typeof x === "string" ? EXERCISE_BY_ID[x] : x;
  return !!e && ((e.force === "static" && e.category !== "stretching") || e.name === "Plank");
};

const MUSCLE: Record<string, string> = {
  abdominals: "Abs", abductors: "Abductors", adductors: "Adductors", biceps: "Biceps", calves: "Calves", chest: "Chest",
  forearms: "Forearms", glutes: "Glutes", hamstrings: "Hamstrings", lats: "Lats", "lower back": "Lower back",
  "middle back": "Middle back", neck: "Neck", quadriceps: "Quads", shoulders: "Shoulders", traps: "Traps", triceps: "Triceps",
};
const EQUIP: Record<string, string> = {
  barbell: "Barbell", dumbbell: "Dumbbell", cable: "Cable", machine: "Machine", "body only": "Bodyweight", kettlebells: "Kettlebell",
  bands: "Bands", "e-z curl bar": "EZ bar", other: "Other", "medicine ball": "Medicine ball", "exercise ball": "Exercise ball",
  "foam roll": "Foam roller", none: "No equipment",
};

export function toLite(id: string): ExerciseLite {
  const e = EXERCISE_BY_ID[id];
  if (!e) return { id, name: id, muscles: "", equipment: "", level: "beginner", timed: false, rc: "compound" };
  return { id, name: e.name, muscles: e.primaryMuscles.map((m) => MUSCLE[m] ?? m).join(", "), equipment: EQUIP[equipmentKey(e)] ?? "", level: e.level, timed: isTimed(id), rc: restClass(e) };
}

export type SearchFilters = { q?: string; muscle?: string; equipment?: string; level?: string; category?: string; /** any of these categories (instead of one) */ categories?: string[] };
/** What a search matches against: the name, other names, a plain description of the grip or stance (src/data/variations.json "words"), the muscles and the equipment. */
const ALIAS = (id: string) => [...((extras as Record<string, { aliases?: string[] }>)[id]?.aliases ?? []), ...((added.extras as Record<string, { aliases?: string[] }>)[id]?.aliases ?? [])].join(" ");
const WORDS = (variations as { words: Record<string, string> }).words;
/** Smart search (src/lib/smart-search.ts): every word must be found, in any order, with plurals, abbreviations and typos understood; if nothing has all the words, the ones with some of them are shown. */
const SEARCH = createSearch(EXERCISES, (e) => ({
  name: e.name,
  more: `${ALIAS(e.id)} ${WORDS[e.id] ?? ""}`,
  tags: `${e.primaryMuscles.map((m) => `${m} ${MUSCLE[m] ?? ""}`).join(" ")} ${EQUIP[equipmentKey(e)] ?? ""}`,
}));

/** `exact` is how many of the results contain every word of the search; the rest (shown only when there are few exact ones) contain some of them. */
export function searchExercises(f: SearchFilters, limit = 30, offset = 0) {
  const pool = EXERCISES.filter((e) =>
    (!f.category || e.category === f.category) &&
    (!f.categories || f.categories.includes(e.category)) &&
    (!f.muscle || e.primaryMuscles.includes(f.muscle) || e.secondaryMuscles.includes(f.muscle)) &&
    (!f.equipment || equipmentKey(e) === f.equipment) &&
    (!f.level || e.level === f.level),
  );
  if (!(f.q ?? "").trim()) return { total: pool.length, exact: pool.length, items: pool.slice(offset, offset + limit) };
  const r = SEARCH(f.q!, pool);
  const hits = r.exact.length >= 6 ? r.exact : [...r.exact, ...r.close];
  return { total: hits.length, exact: r.exact.length, items: hits.slice(offset, offset + limit) };
}
