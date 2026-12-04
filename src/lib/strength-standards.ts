/**
 * "Strength level": where a lift stands against other people who train, as a bodyweight multiple. Client-safe.
 *
 * SOURCE AND HONESTY. The ratios are read from the public strength-standard tables of Strength Level (strengthlevel.com, lifts logged by its users,
 * data until 8 March 2026, opened on 2026-12-03). Their levels are percentiles of the people who log lifts there: Beginner beats about 5%, Novice about 20%,
 * Intermediate about 50%, Advanced about 80%, Elite about 95%. I reduced their bodyweight tables to ONE ratio per level, taken at a typical bodyweight
 * (men 75 kg, women 60 kg) and rounded to 0.05: on their tables the ratio changes by about 10% or less between 60 and 90 kg (men) and 50 and 75 kg (women),
 * so this is a rough guide and says so. People who log lifts in an app are not everybody, so a level here is not "how you compare to the world".
 * Figures:  men 75 kg: squat 69/94/124/159/196 kg, bench 51/70/92/117/144, deadlift 82/111/146/186/228, shoulder press 30/43/58/76/96;
 *           women 60 kg: squat 32/49/72/99/129, bench 19/31/47/66/88, deadlift 40/60/86/116/149, shoulder press 12/20/31/43/57.
 */
export type Lift = "squat" | "bench" | "deadlift" | "press";
export const LEVELS = ["Beginner", "Novice", "Intermediate", "Advanced", "Elite"] as const;
export const LEVEL_SHARE = [5, 20, 50, 80, 95] as const;

/** the exercises of the library that these tables describe: the plain barbell version of each lift (not variations, which lift different loads) */
export const LIFT_FOR: Record<string, Lift> = {
  Barbell_Squat: "squat",
  "Barbell_Bench_Press_-_Medium_Grip": "bench",
  Barbell_Deadlift: "deadlift",
  Standing_Military_Press: "press",
};
export const LIFT_NAME: Record<Lift, string> = { squat: "back squat", bench: "bench press", deadlift: "deadlift", press: "overhead press" };

type Table = Record<Lift, readonly number[]>;
/** bodyweight multiples for Beginner, Novice, Intermediate, Advanced, Elite */
export const RATIOS: { male: Table; female: Table } = {
  male: { squat: [0.9, 1.25, 1.65, 2.1, 2.6], bench: [0.7, 0.95, 1.25, 1.55, 1.9], deadlift: [1.1, 1.5, 1.95, 2.5, 3.05], press: [0.4, 0.55, 0.75, 1.0, 1.3] },
  female: { squat: [0.55, 0.8, 1.2, 1.65, 2.15], bench: [0.3, 0.5, 0.8, 1.1, 1.45], deadlift: [0.65, 1.0, 1.45, 1.95, 2.5], press: [0.2, 0.35, 0.5, 0.7, 0.95] },
};
/** the bodyweights the ratios are good for; outside them the answer is flagged as rougher still */
export const FIT_KG = { male: [55, 100], female: [45, 80] } as const;

export type Standing = {
  table: "male" | "female";
  /** index into LEVELS of the highest level reached, or -1 when still below Beginner */
  level: number;
  levelName: string;
  ratio: number;
  /** the next level and what it takes (kg of estimated 1RM), null at Elite */
  next: { name: string; ratio: number; kg: number } | null;
  /** where each level starts, as kg of estimated 1RM at this bodyweight */
  marks: { name: string; ratio: number; kg: number }[];
  rough: boolean;
};

export function standingIn(table: "male" | "female", lift: Lift, e1rmKg: number, bodyKg: number): Standing | null {
  if (!(e1rmKg > 0) || !(bodyKg > 0)) return null;
  const r = RATIOS[table][lift], ratio = e1rmKg / bodyKg;
  let level = -1;
  for (let i = 0; i < r.length; i++) if (ratio >= r[i]) level = i;
  const nx = level + 1 < r.length ? level + 1 : -1;
  const [lo, hi] = FIT_KG[table];
  return {
    table, level, levelName: level < 0 ? "Just starting" : LEVELS[level], ratio,
    next: nx < 0 ? null : { name: LEVELS[nx], ratio: r[nx], kg: r[nx] * bodyKg },
    marks: r.map((x, i) => ({ name: LEVELS[i], ratio: x, kg: x * bodyKg })),
    rough: bodyKg < lo || bodyKg > hi,
  };
}

/** One standing, or two (men's and women's table) when the person did not say male or female. */
export function standingFor(exerciseId: string, e1rmKg: number | null | undefined, bodyKg: number | null | undefined, gender: string | null | undefined): { lift: Lift; liftName: string; standings: Standing[] } | null {
  const lift = LIFT_FOR[exerciseId];
  if (!lift || !e1rmKg || !bodyKg) return null;
  const tables: ("male" | "female")[] = gender === "male" ? ["male"] : gender === "female" ? ["female"] : ["male", "female"];
  const standings = tables.map((t) => standingIn(t, lift, e1rmKg, bodyKg)).filter((s): s is Standing => !!s);
  return standings.length ? { lift, liftName: LIFT_NAME[lift], standings } : null;
}
