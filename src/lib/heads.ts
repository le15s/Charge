// Client-safe. Which PART of a muscle an exercise works: upper vs middle chest, front, side and rear delts, the triceps' long head, and so on.
// Before this, every exercise counted for "chest" or "shoulders" as a whole, so a bench press and an incline press looked identical.
//
// Rules for this file (so nothing on the site is a guess):
//  - A part ("head") only exists here when anatomy or a study separates it. The biceps are NOT split into long and short head: we found no study showing
//    that an exercise trains one of them on its own. They are split into biceps vs brachialis/brachioradialis instead, which anatomy supports.
//  - Every classification says how sure we are: "good" (two or more studies point the same way), "some" (one study, or plain anatomy) or "limited"
//    (a common teaching, or a guess from the exercise's name or the library's muscle tags, with little or no direct evidence). A "limited" rule never
//    raises a warning on its own.
//  - Most of the research is surface EMG (how active a muscle is during one set), which is not the same as how much it grows. The few studies that
//    measured growth say so in the text. Differences between exercises are usually modest.
//  - An exercise we cannot place gets no part at all ("general"): its sets still count for the whole muscle, as before.
//  - Muscles with no clear parts (glutes, abs, lower back, forearms) are not split. Neck, hip adductors and abductors are not counted anywhere (as before).

import type { SourceId } from "./methods";
import type { Group } from "./recovery";

export type Confidence = "good" | "some" | "limited";
export type Level = "main" | "also";
export type HeadKey =
  | "chest.upper" | "chest.mid"
  | "shoulders.front" | "shoulders.side" | "shoulders.rear" | "shoulders.cuff"
  | "triceps.long" | "triceps.short"
  | "biceps.biceps" | "biceps.deep"
  | "back.lats" | "back.mid" | "back.traps"
  | "quads.rf" | "quads.vasti"
  | "hamstrings.main" | "hamstrings.short"
  | "calves.gastroc" | "calves.soleus";

export const CONF_LABEL: Record<Confidence, { label: string; text: string }> = {
  good: { label: "Well supported", text: "Two or more studies point the same way." },
  some: { label: "Some evidence", text: "One study, or plain anatomy." },
  limited: { label: "Limited evidence", text: "A common teaching or a guess from the exercise name or the library's muscle tags. Little or no direct evidence." },
};

export type HeadInfo = {
  group: Group; label: string;
  /** The anatomy name and where it is, in plain words. */
  where: string;
  /** Show a "nothing in your plan is built for this" tip when no exercise works it as a main part (only where the advice is backed by evidence or by plain anatomy). */
  flag: boolean;
  /** The muscle needs at least this many hard sets in the period before a gap in one of its parts is worth a tip: 6 for a muscle with two parts (3 sets for each), 9 for the shoulders (three parts). Charge's own rule of thumb. */
  minSets: number;
  /** The tip when no exercise is built for this part. */
  gap: string;
  /** What to add. */
  fix: string;
  /** Sources behind this part (ids in src/lib/methods.ts). */
  sources: SourceId[];
};

export const HEADS: Record<HeadKey, HeadInfo> = {
  "chest.upper": { group: "chest", label: "Upper chest", where: "The clavicular head: the fibres closest to the collarbone.", flag: true, minSets: 6, sources: ["lauver2016", "rodriguez2020"],
    gap: "None of your chest sets is built for the upper chest. Flat pressing works it too, but in two studies a bench at about 30° to 45° worked it more (the difference was modest).", fix: "Add an incline press or a low-to-high cable fly." },
  "chest.mid": { group: "chest", label: "Middle & lower chest", where: "The sternal and costal heads: the big middle and lower fibres, attached to the breastbone and ribs.", flag: true, minSets: 6, sources: ["lauver2016", "rodriguez2020"],
    gap: "All your chest sets are inclines. In one study the middle and lower chest worked most on a flat bench and less the steeper the bench was.", fix: "Add a flat press, a dip or a fly." },
  "shoulders.front": { group: "shoulders", label: "Front delts", where: "The anterior deltoid: the front of the shoulder cap.", flag: false, minSets: 6, sources: ["campos2020", "rodriguez2020"], gap: "", fix: "" },
  "shoulders.side": { group: "shoulders", label: "Side delts", where: "The lateral (middle) deltoid: the part that gives the shoulder its width.", flag: true, minSets: 9, sources: ["campos2020"],
    gap: "Nothing is built for the side delts. In one study of trained men an overhead press and a lateral raise worked them about equally, while a bench press and a fly hardly did.", fix: "Add a shoulder press or lateral raises." },
  "shoulders.rear": { group: "shoulders", label: "Rear delts", where: "The posterior deltoid: the back of the shoulder cap. Charge counts rear-delt exercises in your back total, because they are pulling work.", flag: true, minSets: 9, sources: ["campos2020", "reinold2004"],
    gap: "Nothing in your plan is built for the rear delts. Pressing uses them very little (in one study a bench press gave them only a few percent of their maximum). Rows and pulldowns help a little, but they are built for your back.", fix: "Add reverse flyes or face pulls." },
  "shoulders.cuff": { group: "shoulders", label: "Rotator cuff", where: "The small muscles that turn and steady the shoulder joint. They are not part of the deltoid.", flag: false, minSets: 6, sources: ["reinold2004"], gap: "", fix: "" },
  "triceps.long": { group: "triceps", label: "Triceps long head", where: "The big head on the inner back of the arm. It also crosses the shoulder, so it is stretched most when the arm is raised.", flag: true, minSets: 6, sources: ["maeo2022"],
    gap: "None of your triceps work has the arm overhead or in front of the body. In a 12-week study of 21 adults, extensions with the arm overhead grew the triceps more, in every region measured, than extensions with the arm by the side.", fix: "Add an overhead or lying triceps extension." },
  "triceps.short": { group: "triceps", label: "Triceps side & inner heads", where: "The lateral and medial heads. They cross only the elbow, so they work in every extension.", flag: false, minSets: 6, sources: ["maeo2022"], gap: "", fix: "" },
  "biceps.biceps": { group: "biceps", label: "Biceps", where: "Both heads of the biceps brachii (long and short). We found no study showing that an exercise trains one head alone, so they are counted together.", flag: false, minSets: 6, sources: ["kassiano2025", "oliveira2009"], gap: "", fix: "" },
  "biceps.deep": { group: "biceps", label: "Brachialis & brachioradialis", where: "The elbow flexors under and beside the biceps. They pull at the elbow whichever way your forearm is turned.", flag: false, minSets: 6, sources: [], gap: "", fix: "" },
  "back.lats": { group: "back", label: "Lats", where: "The big muscles that pull your arms down and back (latissimus dorsi).", flag: true, minSets: 6, sources: [],
    gap: "None of your back exercises lists the lats as its main muscle (pulldowns and pull-ups do). This follows the exercise library's muscle labels.", fix: "Add a pulldown or a pull-up." },
  "back.mid": { group: "back", label: "Mid-back", where: "Rhomboids and the middle and lower trapezius, between the shoulder blades.", flag: true, minSets: 6, sources: [],
    gap: "None of your back exercises lists the mid-back (rhomboids and middle traps) as its main muscle (most rows do). This follows the exercise library's muscle labels.", fix: "Add a row." },
  "back.traps": { group: "back", label: "Upper traps", where: "The upper trapezius, from the neck to the shoulder.", flag: false, minSets: 6, sources: [], gap: "", fix: "" },
  "quads.rf": { group: "quads", label: "Rectus femoris", where: "The middle quad. It also lifts the thigh at the hip, so the hip angle changes how much it works.", flag: false, minSets: 6, sources: ["larsen2025"], gap: "", fix: "" },
  "quads.vasti": { group: "quads", label: "Outer, inner & deep quads", where: "The three vasti. They cross only the knee. No exercise has been shown to train the inner quad on its own.", flag: false, minSets: 6, sources: ["larsen2025"], gap: "", fix: "" },
  "hamstrings.main": { group: "hamstrings", label: "Main hamstrings", where: "Semitendinosus, semimembranosus and the long head of the biceps femoris. They cross the hip and the knee.", flag: false, minSets: 6, sources: ["maeo2021"], gap: "", fix: "" },
  "hamstrings.short": { group: "hamstrings", label: "Short head", where: "The short head of the biceps femoris. It crosses only the knee, so it has no job in a hip hinge (Romanian deadlift, good morning).", flag: true, minSets: 6, sources: ["maeo2021"],
    gap: "All your hamstring sets are hip hinges. The short head of the biceps femoris crosses only the knee, so only knee curls work it as a main muscle.", fix: "Add a leg curl." },
  "calves.gastroc": { group: "calves", label: "Gastrocnemius", where: "The upper, visible calf. It crosses the knee, so it works most with the leg straight.", flag: false, minSets: 6, sources: ["signorile2002"], gap: "", fix: "" },
  "calves.soleus": { group: "calves", label: "Soleus", where: "The calf muscle under the gastrocnemius. It crosses only the ankle, so it works most with the knee bent.", flag: true, minSets: 6, sources: ["signorile2002"],
    gap: "All your calf work is done with straight legs. The soleus works most with the knee bent, so a seated calf raise reaches it better.", fix: "Add a seated calf raise." },
};

/** The parts of each muscle, in the order they are shown. */
export const GROUP_HEADS: Partial<Record<Group, HeadKey[]>> = {
  chest: ["chest.upper", "chest.mid"],
  back: ["back.lats", "back.mid", "back.traps"],
  shoulders: ["shoulders.front", "shoulders.side", "shoulders.rear", "shoulders.cuff"],
  biceps: ["biceps.biceps", "biceps.deep"],
  triceps: ["triceps.long", "triceps.short"],
  quads: ["quads.rf", "quads.vasti"],
  hamstrings: ["hamstrings.main", "hamstrings.short"],
  calves: ["calves.gastroc", "calves.soleus"],
};
export const HEADED_GROUPS = Object.keys(GROUP_HEADS) as Group[];

/** The order a "no exercise is built for this part" tip is raised in when there are several (the most useful advice first). */
export const GAP_ORDER: HeadKey[] = ["chest.upper", "shoulders.side", "shoulders.rear", "triceps.long", "hamstrings.short", "calves.soleus", "back.lats", "back.mid", "chest.mid"];

/** Rear-delt exercises (pulling work). recovery.ts counts these in the back total instead of the shoulders. */
export const REAR_DELT = /face pull|reverse (machine )?fl|rear.?delt|rear lateral|back flyes|band pull apart|bent.?over.*(lateral|raise)|low pulley row to neck/i;

/** What the classification looks at. The `Exercise` type from the library fits this. */
export type HeadExercise = { name: string; category: string; force: string | null; mechanic: string | null; equipment: string | null; primaryMuscles: string[]; secondaryMuscles: string[] };
export type HeadHit = { head: HeadKey; level: Level };
export type HeadRead = {
  hits: HeadHit[];
  /** One or two plain sentences about THIS exercise. Empty for a general exercise. */
  why: string;
  src: SourceId[];
  conf: Confidence;
};
const NONE: HeadRead = { hits: [], why: "", src: [], conf: "limited" };
const rule = (main: HeadKey[], also: HeadKey[], conf: Confidence, why: string, src: SourceId[] = []): HeadRead => ({ hits: [...main.map((head) => ({ head, level: "main" as const })), ...also.map((head) => ({ head, level: "also" as const }))], why, src, conf });

const has = (e: HeadExercise, m: string) => e.primaryMuscles.includes(m);

// The two studies behind the chest rules tested the bench PRESS at different angles. Flyes, cable work and push-ups follow the same idea but were not measured.
function chest(n: string): HeadRead {
  if (/pullover|neck press|guillotine/.test(n)) return NONE; // no part claimed: a pullover is a stretch, a neck press has no study behind it
  if (/push[- ]?ups?/.test(n)) {
    if (/feet|decline/.test(n)) return rule(["chest.upper"], ["chest.mid"], "limited", "With your feet raised you push at an angle like an incline press, so the upper chest should work more. We found no study that tested this.");
    if (/incline|hands elevated/.test(n)) return rule(["chest.mid"], ["chest.upper"], "limited", "With your hands raised you push downward, like a decline press, so Charge counts it as middle and lower chest work. We found no study that tested this.");
    return rule(["chest.mid"], ["chest.upper"], "limited", "A push-up is a flat pressing movement, so Charge counts it like a flat bench press: mostly the middle and lower chest. We found no study that tested this directly.");
  }
  const press = /press|bench|dip/.test(n);
  if (/incline/.test(n)) {
    if (!press) return rule(["chest.upper"], ["chest.mid"], "limited", "A fly on an incline bench follows the same angle as an incline press, so the upper chest should work more. The studies tested the bench press, not flyes.", ["lauver2016", "rodriguez2020"]);
    return rule(["chest.upper"], ["chest.mid"], "good", "A bench at about 30° to 45° moves some of the work to the upper chest and away from the middle and lower chest. Two studies point the same way, though the differences were modest. At a steep 60° the front delts worked the most in one of them.", ["lauver2016", "rodriguez2020"]);
  }
  if (/low cable crossover|low pulley/.test(n)) return rule(["chest.upper"], ["chest.mid"], "limited", "Bringing the handles up and in from low pulleys follows the direction of the upper-chest fibres. This is a common teaching, with little direct evidence.");
  if (/decline|dips?\b/.test(n)) return rule(["chest.mid"], ["chest.upper"], "limited", "A decline press or a forward-leaning dip is often said to hit the lower chest harder. We found no strong evidence for that, so Charge counts it like a flat press: mostly the middle and lower chest.");
  if (!press) return rule(["chest.mid"], ["chest.upper"], "limited", "A fly, a pec deck or a cable crossover works the whole chest, mostly the middle and lower fibres. The studies tested the bench press, not flyes, so Charge counts it the same way.", ["lauver2016", "rodriguez2020"]);
  return rule(["chest.mid"], ["chest.upper"], "good", "A flat press works the whole chest, with the middle and lower fibres doing the most. The upper chest helps, and works a bit more on an incline.", ["lauver2016", "rodriguez2020"]);
}

function shoulders(e: HeadExercise, n: string): HeadRead {
  if (e.category !== "strength") return NONE; // Olympic lifts, throws, sled work: whole-body movements
  if (/push press|thruster|clean|jerk|snatch/.test(n)) return NONE; // the legs drive these, so the study results for a strict press do not carry over
  if (REAR_DELT.test(n)) return rule(["shoulders.rear"], ["shoulders.side"], "some", "Pulling the arm back and out to the side works the rear delts hardest. In one study of 10 healthy people the rear delt reached about 88% of its maximum in a prone version of this movement (and the side delt 87%).", ["reinold2004"]);
  if (/(external|internal) rotation/.test(n)) return rule(["shoulders.cuff"], [], "some", "This trains the rotator cuff, the small muscles that turn and steady the shoulder, not the three deltoid heads.", ["reinold2004"]);
  if (/side laterals to front raise/.test(n)) return rule(["shoulders.side", "shoulders.front"], [], "limited", "Raises to the side work the side delts and raises to the front work the front delts.");
  if (/lateral raise|side lateral|side laterals|lateral$/.test(n)) return rule(["shoulders.side"], ["shoulders.front", "shoulders.rear"], "some", "A lateral raise works the side delts most. In one study of 13 trained men it matched an overhead press for the side delts (about 30% vs 28% of their maximum), and it worked the rear delts more than a press did.", ["campos2020"]);
  if (/upright/.test(n)) return rule(["shoulders.side"], ["shoulders.front"], "limited", "Upright rows are said to work the side delts and upper traps. We found no study that compared them with lateral raises.");
  if (/front (dumbbell|two-dumbbell|plate|cable|incline|barbell) raise|front raise|straight-arm front delt/.test(n)) return rule(["shoulders.front"], [], "limited", "Lifting the arm forward is what the front delts do, so they work most. We found little study data on front raises themselves.");
  if (/scaption/.test(n)) return rule(["shoulders.front", "shoulders.side"], [], "limited", "Raising the arm in the plane between front and side works the front and side delts.");
  if (/press|handstand|thruster/.test(n) && !/cuban/.test(n)) return rule(["shoulders.front", "shoulders.side"], [], "some", "An overhead press works the front and side delts most. In one study of 13 trained men the front delt reached about 33% of its maximum and the side delt about 28%, against 11% for the rear delt.", ["campos2020"]);
  return NONE;
}

// Triceps: the long head crosses the shoulder, so it is stretched when the arm is raised. The only study that measured growth compared overhead with arm-by-the-side.
const OVERHEAD = /overhead|behind the head|standing towel|standing (one-arm )?dumbbell triceps extension|dumbbell one-arm triceps extension|seated triceps press|kneeling cable triceps extension|standing low-pulley one-arm triceps extension|incline (barbell )?triceps extension|cable incline triceps extension/;
const IN_FRONT = /skull ?crusher|lying|decline|(pronated|supinated) dumbbell triceps extension|dumbbell tricep extension ?-? ?pronated|tate press|chain handle extension|body tricep press|body-up|low cable triceps extension/;
const BY_SIDE = /pushdown|kickback|bent-over|dips?\b|dip machine|press|push-?ups?|one arm tricep extension|machine triceps extension/;
function triceps(n: string): HeadRead {
  if (OVERHEAD.test(n)) return rule(["triceps.long"], ["triceps.short"], "some", "With the arm raised overhead the long head is stretched, so it works most. In a 12-week study of 21 adults, extensions with the arm overhead grew every region of the triceps more than extensions with the arm by the side.", ["maeo2022"]);
  if (IN_FRONT.test(n)) return rule(["triceps.long"], ["triceps.short"], "limited", "With the arm in front of the body the long head is partly stretched. The 12-week study compared overhead with arm-by-the-side, not this position, so this is a guess between the two.", ["maeo2022"]);
  if (BY_SIDE.test(n)) return rule(["triceps.short"], ["triceps.long"], "limited", "With the arm by your side or behind you the long head is not stretched. In a 12-week study it grew less than in an overhead version, so Charge counts this as mostly lateral and medial head work, with the long head helping. All three heads extend the elbow, so this is a simplification.", ["maeo2022"]);
  return NONE;
}

function biceps(n: string): HeadRead {
  if (/zottman/.test(n)) return rule(["biceps.biceps", "biceps.deep"], [], "some", "A Zottman curl goes up palms-up (biceps) and down palms-down (brachialis and brachioradialis), so it works both.");
  if (/hammer|reverse|cross body/.test(n)) return rule(["biceps.deep"], ["biceps.biceps"], "some", "With a neutral or palms-down grip the brachialis and brachioradialis do more of the work and the biceps less. The biceps is the main muscle that turns the palm up, so it works hardest palms-up.");
  return rule(["biceps.biceps"], ["biceps.deep"], "some", "Palms-up curls work the biceps most, with the brachialis helping. Charge does not split the biceps into long and short head: we found no study showing that an exercise trains one of them alone.", ["kassiano2025", "oliveira2009"]);
}

function back(e: HeadExercise): HeadRead {
  const main: HeadKey[] = [], also: HeadKey[] = [];
  const map: Record<string, HeadKey> = { lats: "back.lats", "middle back": "back.mid", traps: "back.traps" };
  for (const m of e.primaryMuscles) if (map[m]) main.push(map[m]);
  for (const m of e.secondaryMuscles) if (map[m] && !main.includes(map[m]) && !also.includes(map[m])) also.push(map[m]);
  if (!main.length && !also.length) return NONE;
  return rule(main, also, "limited", "Charge reads this from the exercise library's muscle labels (lats, middle back, traps), not from a study.");
}

function quads(n: string): HeadRead {
  if (/leg extension/.test(n)) return rule(["quads.vasti", "quads.rf"], [], "some", "A leg extension works the whole quad. In a 10-week study of 22 untrained men, leaning back (hips more open) grew the rectus femoris more than sitting upright, and the outer quad about the same. The seat angle of the machine sets this.", ["larsen2025"]);
  if (/squat|lunge|leg press|step.?up|hack/.test(n)) return rule(["quads.vasti"], ["quads.rf"], "limited", "In squats, lunges and presses the knee-only vasti are thought to do most of the work, because the rectus femoris also crosses the hip. This is reasoning from anatomy, with little direct evidence.");
  return NONE;
}

function hamstrings(e: HeadExercise, n: string): HeadRead {
  if (/leg curl|hamstring curl|hamstring slide|glute.?ham/.test(n)) return rule(["hamstrings.main", "hamstrings.short"], [], "some", "A knee curl works every hamstring muscle, including the short head of the biceps femoris, which crosses only the knee. In a 12-week study of 20 adults, a seated curl (hip bent) grew the hamstrings more than a prone one.", ["maeo2021"]);
  if (/deadlift|good morning|reverse hyperextension|swing|stiff/.test(n) && e.category !== "olympic weightlifting") return rule(["hamstrings.main"], [], "some", "Hip hinges work the hamstring muscles that cross the hip. The short head of the biceps femoris crosses only the knee, so it has no job in a hinge.");
  return NONE;
}

function calves(n: string): HeadRead {
  if (/reverse calf|balance board/.test(n)) return NONE;
  if (/seated/.test(n)) return rule(["calves.soleus"], ["calves.gastroc"], "some", "With the knee bent the gastrocnemius is slack, so the soleus does more. In a study of 11 experienced people the soleus was best targeted with the knee bent to 90°.", ["signorile2002"]);
  return rule(["calves.gastroc"], ["calves.soleus"], "some", "With the knee straight the gastrocnemius works most. In a study of 11 experienced people its medial head was most active with the knee straight, and the soleus less so.", ["signorile2002"]);
}

/** Which parts of which muscles this exercise works (each of its main muscles is looked at in turn). */
export function headsOf(e: HeadExercise): HeadRead {
  // stretches, cardio, jumps, Olympic lifts, strongman events and timed holds: no part is claimed (the research is on lifts and the legs or the hips do too much of the work)
  if (["stretching", "cardio", "plyometrics", "olympic weightlifting", "strongman"].includes(e.category) || e.force === "static") return NONE;
  const n = e.name.toLowerCase();
  const reads: HeadRead[] = [];
  if (has(e, "chest")) reads.push(chest(n));
  if (has(e, "shoulders")) reads.push(shoulders(e, n));
  if (has(e, "triceps")) reads.push(triceps(n));
  if (has(e, "biceps")) reads.push(biceps(n));
  if (has(e, "quadriceps")) reads.push(quads(n));
  if (has(e, "hamstrings")) reads.push(hamstrings(e, n));
  if (has(e, "calves")) reads.push(calves(n));
  if (has(e, "lats") || has(e, "middle back") || has(e, "traps") || (has(e, "shoulders") && REAR_DELT.test(n))) reads.push(back(e));
  const used = reads.filter((r) => r.hits.length > 0);
  if (!used.length) return NONE;
  if (used.length === 1) return used[0];
  // an exercise with more than one muscle: keep every part. The explanation and the confidence come from the reads that name a MAIN part
  // (a rear-delt row's mid-back help is only a footnote), and the confidence is the weakest of them.
  const lead = used.filter((r) => r.hits.some((h) => h.level === "main"));
  const rank: Record<Confidence, number> = { good: 2, some: 1, limited: 0 };
  const best = new Map<HeadKey, Level>();
  for (const r of used) for (const h of r.hits) { const cur = best.get(h.head); if (!cur || h.level === "main") best.set(h.head, h.level); }
  return {
    hits: [...best].map(([head, level]) => ({ head, level })),
    why: lead.map((r) => r.why).filter(Boolean).join(" "),
    src: [...new Set(lead.flatMap((r) => r.src))],
    conf: lead.reduce<Confidence>((c, r) => (rank[r.conf] < rank[c] ? r.conf : c), "good"),
  };
}

/** The parts an exercise works as a MAIN part. */
export const mainHeads = (r: HeadRead): HeadKey[] => r.hits.filter((h) => h.level === "main").map((h) => h.head);

/** How one muscle's parts add up over a set of exercises. */
export type HeadStat = { key: HeadKey; label: string; main: number; also: number; by: { name: string; sets: number; level: Level }[] };
export type HeadGroup = { heads: HeadStat[]; /** sets for this muscle from exercises with no clear part */ general: number };

/**
 * Add up the parts of each muscle. `direct` is the muscle groups the exercise trains directly (the same ones the weekly muscle count uses). A set
 * that is "main" for a part counts 1 for it; a set that only partly works it is counted separately as "also", never mixed into the main number.
 * Rear-delt exercises count for the back in the muscle total (pulling, not pressing), but their rear-delt sets show up under the shoulders here.
 */
export function headStats(items: { name: string; sets: number; direct: Group[]; read: HeadRead }[]): Partial<Record<Group, HeadGroup>> {
  const out: Partial<Record<Group, HeadGroup>> = {};
  for (const g of HEADED_GROUPS) out[g] = { heads: GROUP_HEADS[g]!.map((key) => ({ key, label: HEADS[key].label, main: 0, also: 0, by: [] })), general: 0 };
  for (const it of items) {
    for (const h of it.read.hits) {
      const g = out[HEADS[h.head].group]!, s = g.heads.find((x) => x.key === h.head)!;
      if (h.level === "main") s.main += it.sets; else s.also += it.sets;
      s.by.push({ name: it.name, sets: it.sets, level: h.level });
    }
    for (const g of it.direct) {
      const slot = out[g];
      // an exercise with no part in this muscle (its sets count for the whole muscle). Rear-delt work is counted in the back total, so it is not "general" back work.
      if (slot && !it.read.hits.some((h) => HEADS[h.head].group === g) && !(g === "back" && it.read.hits.some((h) => h.head === "shoulders.rear"))) slot.general += it.sets;
    }
  }
  return out;
}
