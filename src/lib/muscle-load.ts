// Server-side only (it picks exercises, so it pulls in the exercise library).
// A muscle-by-muscle look at workouts: what each one trains, what is missing, what is overdone, and which exercise would fix it.
//
// How muscle work is counted: a hard set counts as 1 for the muscles the exercise is built for ("direct") and as a fifth of a set for the muscles
// that only help ("helper"). That fifth is Charge's own convention. The session limits below (about 10 and 14 sets for one muscle in one workout)
// and the "light" mark are also Charge's own rules of thumb, not research findings. The weekly band comes from goals.ts.

import { EXERCISE_BY_ID, isTimed } from "./exercises";
import type { Exercise } from "./exercises";
import { PROFILES, goalOf, type GoalId } from "./goals";
import type { Finding, WExercise } from "./analyze-workout";
import { COUNTS_AT, GROUP_LABEL, HELPER, RECOVER_HOURS, hardGroups, loadOf, splitLoad, trainedGroups, type Group } from "./recovery";
import { patternOf, suggestFor, suggestForHead, type Ctx } from "./program";
import { GAP_ORDER, HEADS, headStats, headsOf, type HeadGroup } from "./heads";
import { restClass, restFor } from "./rest";

export type Status = "none" | "helper" | "light" | "good" | "high" | "over" | "worked";
export type Tone = "ok" | "info" | "warn" | "bad";

/** The big muscle groups Charge gives an opinion about, and the smaller ones it only reports. */
export const JUDGED: Group[] = ["chest", "back", "shoulders", "biceps", "triceps", "quads", "hamstrings", "glutes"];
export const SUPPORT: Group[] = ["abs", "lower back", "calves", "forearms"];
/** Roughly how much of the body each takes up: the biggest gaps are reported first. */
const BIG: Group[] = ["quads", "back", "chest", "hamstrings", "glutes", "shoulders"];
const LOWER: Group[] = ["quads", "hamstrings", "glutes"];
/** Hard sets for one muscle in one workout: past `high` each extra set tends to give less, past `over` it is too much. The back is several muscles. */
const SESSION_CAP: Partial<Record<Group, [number, number]>> = { back: [14, 20] };
export const sessionCap = (g: Group): [number, number] => SESSION_CAP[g] ?? [10, 14];

export type GroupStat = {
  group: Group;
  label: string;
  /** hard sets that train the muscle itself, and sets where it only helps */
  direct: number;
  helper: number;
  status: Status;
  tone: Tone;
  /** the exercises that train it directly, most sets first */
  by: { name: string; sets: number }[];
  /** plan view: the workouts that train it directly */
  in: string[];
  /** the range of hard sets that counts as "good" (for drawing the bar), or null for the smaller muscles */
  good: [number, number] | null;
  /** which parts of the muscle those sets work (upper chest, long head...), for the muscles that have parts (see heads.ts) */
  heads?: HeadGroup;
};

export type Pick = {
  kind: "add" | "swap";
  /** the workout the exercise would go to */
  workoutName: string;
  workoutId?: string;
  exerciseId: string;
  name: string;
  /** "Chest · Triceps" */
  muscles: string;
  replaceId?: string;
  replaceName?: string;
  /** where a new exercise goes in the workout (a big lift after the last big lift, anything else at the end) */
  at?: number;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSeconds: number;
};

export type MFinding = Finding & { group?: Group; picks?: Pick[] };
export type MuscleView = {
  stats: GroupStat[];
  findings: MFinding[];
  /** muscles this workout works hard, with the hours they usually need before they work hard again */
  rest: { hours: number; groups: Group[] }[];
};
export type MuscleReport = {
  workouts: ({ name: string; id?: string } & MuscleView)[];
  /** `unit` says what the set counts are per: "week" when the person's days per week are known, otherwise one pass through the workouts ("round") */
  plan: ({ names: string[]; band: [number, number]; count: number; unit: "week" | "round"; basis: string } & Omit<MuscleView, "rest">) | null;
};

export type WIn = { id?: string; name: string; exercises: WExercise[] };

const lc = (g: Group) => GROUP_LABEL[g].toLowerCase();
const ORDER: Group[] = [...JUDGED, ...SUPPORT];
const isSupport = (g: Group) => SUPPORT.includes(g);

/** Status of a muscle in ONE workout. */
export function sessionStatus(g: Group, direct: number, helper: number): Status {
  if (isSupport(g)) return direct > 0 ? "worked" : helper > 0 ? "helper" : "none";
  if (direct === 0) return helper > 0 ? "helper" : "none";
  const [high, over] = sessionCap(g);
  if (direct > over) return "over";
  if (direct > high) return "high";
  return direct + helper * HELPER >= COUNTS_AT[g] ? "good" : "light";
}

/** Status of a muscle over a whole plan (or a week of real training): `direct` against the goal's weekly band. */
export function planStatus(g: Group, direct: number, helper: number, band: [number, number]): Status {
  if (isSupport(g)) return direct > 0 ? "worked" : helper > 0 ? "helper" : "none";
  if (direct === 0) return helper > 0 ? "helper" : "none";
  if (direct < band[0]) return "light";
  if (direct > band[1] * 1.5) return "over";
  if (direct > band[1]) return "high";
  return "good";
}

const SESSION_TONE: Record<Status, Tone> = { none: "info", helper: "info", light: "info", good: "ok", high: "warn", over: "bad", worked: "ok" };
const PLAN_TONE: Record<Status, Tone> = { none: "bad", helper: "warn", light: "warn", good: "ok", high: "warn", over: "bad", worked: "ok" };
export const planTone = (g: Group, s: Status): Tone => (isSupport(g) && (s === "none" || s === "helper") ? "info" : PLAN_TONE[s]);

/** The muscle groups an exercise is built for / only helps, from the exercise id. */
function groupsFor(id: string): { direct: Group[]; helper: Group[] } {
  const e = EXERCISE_BY_ID[id];
  return e ? trainedGroups(e) : { direct: [], helper: [] };
}

export function statsOf(items: WExercise[], status: (g: Group, d: number, h: number) => Status, tone: (g: Group, s: Status) => Tone, range: (g: Group) => [number, number] | null, factor = 1): GroupStat[] {
  const { direct, helper } = splitLoad(items.map((x) => ({ exerciseId: x.exerciseId, sets: x.sets * factor })));
  const by: Partial<Record<Group, Map<string, number>>> = {};
  for (const it of items) {
    const e = EXERCISE_BY_ID[it.exerciseId]; if (!e) continue;
    for (const g of groupsFor(it.exerciseId).direct) { const m = (by[g] ??= new Map()); m.set(e.name, (m.get(e.name) ?? 0) + it.sets * factor); }
  }
  const parts = headStats(items.flatMap((it) => {
    const e = EXERCISE_BY_ID[it.exerciseId];
    return e ? [{ name: e.name, sets: it.sets * factor, direct: groupsFor(it.exerciseId).direct, read: headsOf(e) }] : [];
  }));
  return ORDER.map((g) => {
    const d = Math.round(direct[g] ?? 0), h = Math.round(helper[g] ?? 0), s = status(g, d, h);
    return {
      group: g, label: GROUP_LABEL[g], direct: d, helper: h, status: s, tone: tone(g, s),
      by: [...(by[g] ?? [])].map(([name, sets]) => ({ name, sets: Math.round(sets) })).sort((a, b) => b.sets - a.sets).slice(0, 4), in: [], good: range(g),
      heads: roundParts(parts[g]),
    };
  });
}

/** Whole sets for the parts of a muscle (the weekly view works in fractions), with the same exercise listed once, biggest first. */
function roundParts(g: HeadGroup | undefined): HeadGroup | undefined {
  if (!g) return undefined;
  return {
    general: Math.round(g.general),
    heads: g.heads.map((h) => {
      const by = new Map<string, { name: string; sets: number; level: "main" | "also" }>();
      for (const x of h.by) { const k = `${x.name}|${x.level}`; const cur = by.get(k); if (cur) cur.sets += x.sets; else by.set(k, { ...x }); }
      return { ...h, main: Math.round(h.main), also: Math.round(h.also), by: [...by.values()].map((x) => ({ ...x, sets: Math.round(x.sets) })).filter((x) => x.sets > 0).sort((a, b) => b.sets - a.sets).slice(0, 4) };
    }),
  };
}

/** What a new exercise should be prescribed: the goal's numbers for a support lift or an accessory, and the rest that suits this exercise and goal (rest.ts). */
export function prescribe(e: Exercise, goal: GoalId, level: string): { sets: number; repsMin: number; repsMax: number; restSeconds: number } {
  const restSeconds = restFor(e, goal).seconds;
  if (isTimed(e)) return { sets: 3, repsMin: 30, repsMax: 60, restSeconds };
  const big = e.mechanic === "compound";
  const ideal = PROFILES[goal].ideal[big ? "support" : "accessory"], v = ideal.variants[0];
  const sets = level === "beginner" ? Math.max(2, ideal.sets - (big ? 0 : 1)) : ideal.sets;
  return { sets, repsMin: v.lo, repsMax: v.hi, restSeconds };
}

function makePick(c: { exercise: Exercise }, target: WIn, goal: GoalId, level: string, replace?: WExercise): Pick {
  const e = c.exercise;
  const fresh = prescribe(e, goal, level);
  const r = replace ? EXERCISE_BY_ID[replace.exerciseId] : undefined;
  // a swap keeps the sets, reps and rest of the exercise it replaces, unless one counts seconds and the other counts reps
  const same = !!replace && !!r && isTimed(r) === isTimed(e);
  // the rest follows the kind of exercise: it only stays when the new exercise needs the same sort of rest (a curl for a curl, not a curl for a squat)
  const sameRest = !!r && restClass(r) === restClass(e);
  const base = !replace ? fresh
    : same ? { sets: replace.sets, repsMin: replace.repsMin, repsMax: replace.repsMax, restSeconds: sameRest ? (replace.restSeconds ?? fresh.restSeconds) : fresh.restSeconds }
    : { ...fresh, sets: replace.sets };
  let at: number | undefined;
  if (!replace) {
    const lastBig = target.exercises.reduce((n, x, i) => (EXERCISE_BY_ID[x.exerciseId]?.mechanic === "compound" ? i : n), -1);
    at = e.mechanic === "compound" ? lastBig + 1 : target.exercises.length;
  }
  return {
    kind: replace ? "swap" : "add", workoutName: target.name, workoutId: target.id, exerciseId: e.id, name: e.name,
    muscles: groupsFor(e.id).direct.map((g) => GROUP_LABEL[g]).join(" · "),
    replaceId: replace?.exerciseId, replaceName: r?.name, at, ...base,
  };
}

/** Pairs of exercises in one workout that train a muscle in the same way (and are not deliberately done back to back as a superset). */
function repeats(w: WIn, stats: GroupStat[]): { group: Group; first: WExercise; later: WExercise; sets: number }[] {
  const out: { group: Group; first: WExercise; later: WExercise; sets: number }[] = [];
  const seen = new Map<string, number[]>();
  w.exercises.forEach((x, i) => {
    const g = groupsFor(x.exerciseId).direct.find((d) => JUDGED.includes(d));
    if (!g) return;
    const k = `${g}|${patternOf(x.exerciseId)}`;
    seen.set(k, [...(seen.get(k) ?? []), i]);
  });
  for (const [k, idx] of seen) {
    if (idx.length < 2) continue;
    const g = k.split("|")[0] as Group;
    const rows = idx.map((i) => w.exercises[i]);
    if (new Set(rows.map((r) => r.exerciseId)).size < 2) continue;
    // done on purpose as a pair (a superset, a pre-exhaust): leave it alone
    if (idx.some((i, n) => n > 0 && w.exercises[i - 1]?.linkNext)) continue;
    const sets = rows.reduce((a, r) => a + r.sets, 0);
    if (sets < 6) continue;
    if (!stats.some((s) => s.group === g)) continue;
    out.push({ group: g, first: rows[0], later: rows[rows.length - 1], sets });
  }
  return out;
}

function sessionView(w: WIn, goal: GoalId, level: string, ctx: Ctx, withPicks: boolean): MuscleView {
  const stats = statsOf(w.exercises, sessionStatus, (g, s) => SESSION_TONE[s], (g) => (isSupport(g) ? null : [Math.ceil(COUNTS_AT[g]), sessionCap(g)[0]]));
  const findings: MFinding[] = [];
  const ids = w.exercises.map((x) => x.exerciseId);
  const name = (id: string) => EXERCISE_BY_ID[id]?.name ?? id;
  const dupes = repeats(w, stats);
  const used = new Set<string>();

  // 1) too much for one muscle in one workout
  for (const s of stats) {
    if (s.status !== "over") continue;
    const [, over] = sessionCap(s.group);
    findings.push({
      id: `m-over-${s.group}`, level: "tip", group: s.group,
      title: `${s.label} gets ${s.direct} sets in this workout`,
      text: `That is more than about ${over} hard sets for one muscle in one session. Past that point many people get less from each extra set and need longer to recover. (This is Charge's own rule of thumb, not a research finding.)`,
      fix: `Move some sets to another workout, or drop the smallest ${lc(s.group)} exercise.`,
    });
  }

  // 2) a full-body style workout (upper and lower body, five or more big muscles) that misses a big muscle
  const hit = stats.filter((s) => JUDGED.includes(s.group) && s.direct > 0);
  const trained = hit.length;
  if (trained >= 5 && hit.some((s) => LOWER.includes(s.group)) && hit.some((s) => !LOWER.includes(s.group))) {
    let gaps = 0;
    for (const g of BIG) {
      const s = stats.find((x) => x.group === g)!;
      if (s.status !== "none" || gaps >= 2) continue;
      gaps++;
      s.tone = "warn";
      // a repeated movement is the cheapest thing to swap out for what is missing
      const dupe = dupes.find((d) => !used.has(d.later.exerciseId) && d.group !== g);
      const cands = withPicks ? suggestFor(g, ctx, ids, { kind: "c", n: 2, avoid: [] }) : [];
      const picks = cands.map((c) => makePick(c, w, goal, level, dupe?.later));
      if (dupe) used.add(dupe.later.exerciseId);
      findings.push({
        id: `m-none-${g}`, level: "tip", group: g, picks,
        title: `No ${lc(g)} work in this workout`,
        text:
          `This workout trains ${trained} different muscle groups, so it looks like a full-body session, but nothing in it works your ${lc(g)}.` +
          (dupe ? ` ${name(dupe.later.exerciseId)} repeats ${name(dupe.first.exerciseId)}, so swapping it costs you little.` : ""),
        fix: picks[0] ? `${picks[0].kind === "swap" ? `Swap ${picks[0].replaceName} for` : "Add"} ${picks[0].name}.` : "Add one exercise for it.",
      });
    }
  }

  // 3) the same movement twice
  for (const d of dupes) {
    if (used.has(d.later.exerciseId)) continue;
    const kind = EXERCISE_BY_ID[d.later.exerciseId]?.mechanic === "compound" ? "c" : "a";
    const inUse = w.exercises.map((x) => patternOf(x.exerciseId));
    const cands = withPicks ? suggestFor(d.group, ctx, ids, { kind, n: 2, avoid: inUse }) : [];
    const picks = cands.map((c) => makePick(c, w, goal, level, d.later));
    findings.push({
      id: `m-dupe-${d.group}`, level: "tip", group: d.group, picks,
      title: `${name(d.first.exerciseId)} and ${name(d.later.exerciseId)} work your ${lc(d.group)} the same way`,
      text: `Two exercises that move the same way train the same muscle in much the same way. A different movement trains it from another angle and adds variety.`,
      fix: picks[0] ? `Swap ${name(d.later.exerciseId)} for ${picks[0].name}.` : `Swap ${name(d.later.exerciseId)} for a different ${lc(d.group)} movement.`,
    });
  }
  return { stats, findings, rest: restOf(w.exercises) };
}

/** The muscles a workout works hard (see recovery.ts), grouped by how many hours they usually need before they work hard again. */
function restOf(items: WExercise[]): MuscleView["rest"] {
  const hard = hardGroups(loadOf(items.map((x) => ({ exerciseId: x.exerciseId, sets: x.sets }))));
  const by = new Map<number, Group[]>();
  for (const g of hard) by.set(RECOVER_HOURS[g], [...(by.get(RECOVER_HOURS[g]) ?? []), g]);
  return [...by].sort((a, b) => b[0] - a[0]).map(([hours, groups]) => ({ hours, groups }));
}

/** Which workout a missing muscle fits best in: the one that already trains its usual partners and is not too long. */
const PARTNERS: Record<Group, Group[]> = {
  chest: ["shoulders", "triceps"], back: ["biceps", "shoulders"], shoulders: ["chest", "triceps", "back"], biceps: ["back"], triceps: ["chest", "shoulders"],
  quads: ["hamstrings", "glutes"], hamstrings: ["quads", "glutes"], glutes: ["quads", "hamstrings"], "lower back": ["hamstrings", "back"],
  calves: ["quads", "hamstrings"], abs: [], forearms: ["biceps", "back"],
};
function bestWorkout(g: Group, plan: WIn[], views: MuscleView[]): number {
  let best = 0, score = -Infinity;
  plan.forEach((w, i) => {
    const st = (x: Group) => views[i].stats.find((s) => s.group === x)?.direct ?? 0;
    const sc = PARTNERS[g].reduce((a, p) => a + st(p), 0) + (st(g) > 0 ? 3 : 0) - (w.exercises.length >= 9 ? 100 : 0) - w.exercises.length * 0.1;
    if (sc > score) { score = sc; best = i; }
  });
  return best;
}

export const bandOf = (goal: string | null | undefined): [number, number] => PROFILES[goalOf(goal)].weeklySets;
/** A muscle that only helps in other exercises but gets at least this many helper sets in the period is clearly being used. */
const HELPER_OK = 8;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function planView(plan: WIn[], goal: GoalId, level: string, ctx: Ctx, views: MuscleView[], withPicks: boolean, perWeek: { days: number; source: string } | null): NonNullable<MuscleReport["plan"]> {
  const band = bandOf(goal);
  // sets per week: if the person trains N days a week and goes through the workouts in order, each workout comes round N / (number of workouts) times a week
  const factor = perWeek ? perWeek.days / plan.length : 1;
  const unit: "week" | "round" = perWeek ? "week" : "round";
  const per = unit === "week" ? "a week" : "per round";
  const all = plan.flatMap((w) => w.exercises);
  const stats = statsOf(all, (g, d, h) => planStatus(g, d, h, band), planTone, (g) => (isSupport(g) ? null : band), factor);
  plan.forEach((w, i) => views[i].stats.forEach((s) => { if (s.direct > 0) stats.find((x) => x.group === s.group)!.in.push(w.name); }));
  for (const s of stats) if (s.status === "helper" && s.helper >= HELPER_OK) s.tone = "info";
  const ids = all.map((x) => x.exerciseId);
  const [lo, hi] = band, focus = PROFILES[goal].focus;
  const arm = (g: Group) => g === "biceps" || g === "triceps";
  const pickFor = (g: Group): Pick[] => {
    if (!withPicks) return [];
    const t = bestWorkout(g, plan, views);
    return suggestFor(g, ctx, ids, { kind: arm(g) || isSupport(g) ? "a" : "c", n: 2 }).map((c) => makePick(c, plan[t], goal, level));
  };
  const findings: MFinding[] = [];
  const aim = `Charge aims for ${lo} to ${hi} hard sets per muscle per week for ${focus} (a rule of thumb).`;

  // too much
  for (const s of stats.filter((x) => x.status === "over")) {
    const heavy = plan.map((w, i) => ({ w, d: views[i].stats.find((x) => x.group === s.group)?.direct ?? 0 })).sort((a, b) => b.d - a.d)[0];
    findings.push({
      id: `p-over-${s.group}`, level: "tip", group: s.group, title: `${s.label}: ${s.direct} hard sets ${per}`,
      text: `That is well above the ${lo} to ${hi} Charge aims for (a rule of thumb), and it may be more than you can recover from.`,
      fix: `Cut some ${lc(s.group)} sets${heavy && heavy.d > 0 ? ` from ${heavy.w.name}` : ""}.`,
    });
  }
  // nothing built for it (a few helper sets from other lifts do not count as "worked")
  const missing = stats.filter((s) => (JUDGED.includes(s.group) && (s.status === "none" || (s.status === "helper" && s.helper < HELPER_OK))) || ((s.group === "calves" || s.group === "abs") && s.status === "none"));
  for (const s of missing.slice(0, 3)) {
    const picks = pickFor(s.group), small = !JUDGED.includes(s.group);
    findings.push({
      id: `p-none-${s.group}`, level: "tip", group: s.group, picks, title: `No ${lc(s.group)} work in your plan`,
      text: small
        ? `Nothing in your workouts trains the ${lc(s.group)}. They are small muscles and plenty of plans skip them, so this only matters if you want to train them.`
        : `No exercise in your plan is built mainly for your ${lc(s.group)}.` + (s.helper > 0 ? ` Other exercises do work them a little (about ${plural(s.helper, "helper set")} ${per}).` : ""),
      fix: picks[0] ? `Add ${picks[0].name} to ${picks[0].workoutName}.` : "Add one exercise that trains it directly.",
    });
  }
  // below the usual range
  const light = stats.filter((s) => s.status === "light");
  if (light.length >= 4) {
    findings.push({
      id: "p-low-many", level: "tip", title: "Several muscles get fewer sets than usual",
      text: `${aim} Your plan gives ${light.map((s) => `${lc(s.group)} ${s.direct}`).join(", ")} ${per}.`,
      fix: "Add a workout day, or a couple of sets for each.",
    });
  } else {
    light.forEach((s, i) => {
      const picks = i < 2 ? pickFor(s.group) : [], more = Math.max(1, lo - s.direct);
      findings.push({
        id: `p-low-${s.group}`, level: "tip", group: s.group, picks, title: `${s.label}: ${s.direct} hard sets ${per}`,
        text: `${aim} Your plan gives your ${lc(s.group)} ${s.direct}.`,
        fix: picks[0] ? `Add ${picks[0].name} to ${picks[0].workoutName}, or ${plural(more, "more set")}.` : `Add ${plural(more, "more set")}.`,
      });
    });
  }
  // a part of a muscle that nothing in the plan is built for (see heads.ts). Only for muscles that already get a fair number of sets, never when the whole
  // muscle is already flagged as missing, only when there is an exercise to add, and at most two tips so the list stays short.
  let partTips = 0;
  for (const key of GAP_ORDER) {
    if (partTips >= 2) break;
    const info = HEADS[key];
    const s = stats.find((x) => x.group === info.group);
    const part = s?.heads?.heads.find((x) => x.key === key);
    if (!s || !part || part.main > 0 || s.direct < info.minSets || s.status === "none" || s.status === "helper") continue;
    // only worth a tip when there is something the person can actually add with their equipment
    const cands = suggestForHead(key, ctx, ids, 2);
    if (!cands.length) continue;
    const picks = withPicks ? cands.map((c) => makePick(c, plan[bestWorkout(info.group, plan, views)], goal, level)) : [];
    partTips++;
    findings.push({
      id: `p-head-${key}`, level: "tip", group: info.group, picks, title: `${info.label}: nothing in your plan is built for it`,
      text: info.gap, fix: picks[0] ? `Add ${picks[0].name} to ${picks[0].workoutName}.` : info.fix,
    });
  }
  if (!findings.length) findings.push({ id: "p-good", level: "good", title: "Every big muscle gets a fair share", text: `Each of the big muscle groups gets about ${lo} to ${hi} hard sets ${per} and nothing is overdone.` });
  const basis = perWeek
    ? `Worked out for about ${plural(perWeek.days, "workout")} a week (from ${perWeek.source}), going through your ${plural(plan.length, "workout")} in order.`
    : `One pass through your ${plural(plan.length, "workout")}, which is about a week if you do each one once. Once you have logged a few workouts, Charge shows sets per week from your own pace.`;
  return { stats, findings, names: plan.map((w) => w.name), band, count: plan.length, unit, basis };
}

export function muscleReport(input: { goal: string | null | undefined; level?: string | null; ctx: Ctx; workouts: WIn[]; plan?: WIn[] | null; picks?: boolean; perWeek?: { days: number; source: string } | null }): MuscleReport {
  const goal = goalOf(input.goal), level = input.level ?? input.ctx.level ?? "intermediate", withPicks = input.picks !== false;
  const views = input.workouts.map((w) => sessionView(w, goal, level, input.ctx, withPicks));
  const planSrc = (input.plan ?? (input.workouts.length > 1 ? input.workouts : null))?.filter((w) => w.exercises.length > 0) ?? null;
  const planViews = planSrc ? planSrc.map((w) => (input.workouts.includes(w) ? views[input.workouts.indexOf(w)] : sessionView(w, goal, level, input.ctx, false))) : [];
  return {
    workouts: input.workouts.map((w, i) => ({ name: w.name, id: w.id, ...views[i] })),
    plan: planSrc && planSrc.length > 1 ? planView(planSrc, goal, level, input.ctx, planViews, withPicks, input.perWeek ?? null) : null,
  };
}
