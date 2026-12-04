// Client-safe, no database and no exercise library in here. The weekly and monthly review: what the last 7 (or 30) days looked like next to the 7 (or 30) days before.
//
// What it can and cannot say about muscles:
//  - Charge has no way to measure muscle size. What it can compare is (1) hard sets per muscle, (2) strength: the best estimated 1RM (the same estimate as records.ts) on
//    the exercises that train the muscle directly, this period against the last, and (3) tape-measure numbers you logged. These are signs that go with muscle growth; they are
//    not muscle growth, and the screen says so. A tape reading can be off by about a centimetre, so a change under 1% is noise.
//  - The strength figure for a muscle is the middle value (median) of the changes on its exercises, so one odd lift does not swing it. Only exercises done in both periods count.
import { dayKey } from "./weeks";
import { e1rm } from "./units";
import { addDaysStr, statusOf, type DoneWorkout, type PlanItem } from "./plan";
import { trendLine, weightTrend, type Trend, type WeighIn } from "./weight-trend";

export type ReviewKind = "week" | "month";
export const PERIOD_DAYS: Record<ReviewKind, number> = { week: 7, month: 30 };
/** The muscles the weekly range is judged on (the smaller ones are listed without a verdict). */
export const JUDGED_GROUPS = ["chest", "back", "shoulders", "biceps", "triceps", "quads", "hamstrings", "glutes"] as const;
export const GROUP_NAME: Record<string, string> = { chest: "Chest", back: "Back", shoulders: "Shoulders", biceps: "Biceps", triceps: "Triceps", quads: "Quads", hamstrings: "Hamstrings", glutes: "Glutes", "lower back": "Lower back", calves: "Calves", abs: "Abs", forearms: "Forearms" };
const ORDER = [...JUDGED_GROUPS, "lower back", "calves", "abs", "forearms"];

export type RSet = { at: number; /** the workout it belongs to (sessions are counted by it) */ wid?: string; ex: string; kg: number | null; reps: number | null; kgR?: number | null; repsR?: number | null };
export type Measure = { day: string } & Partial<Record<"waist" | "chest" | "hips" | "neck" | "shoulders" | "arm" | "thigh" | "calf", number | null>>;
export type RecordLite = { ex: string; kind: string; value: number; previous: number; at: number };

export type ReviewInput = {
  kind: ReviewKind;
  /** today as YYYY-MM-DD in the person's own time zone, and the same moment in ms */
  today: string; nowMs: number;
  /** counted sets only: done, not warm-up, not skipped */
  sets: RSet[];
  /** exercise id -> the muscle groups it trains directly, and its name */
  groupsOf: Record<string, string[]>; names: Record<string, string>;
  weights: WeighIn[]; food: { day: string; kcal: number; protein: number }[]; sleep: { day: string; hours: number }[]; measures: Measure[];
  plan: PlanItem[]; done: DoneWorkout[]; records: RecordLite[];
  goal: string | null; experience?: string | null; daysPerWeek: number | null; weeklySets: [number, number];
  targets: { kcal: number; protein: number } | null; adjustDay?: string | null;
  /** how a timestamp becomes a day in the person's time zone (defaults to this machine's) */
  dayOfMs?: (ms: number) => string;
};

export type Pct = { cur: number; prev: number; pct: number | null };
export type MuscleRow = { group: string; label: string; sets: number; prevSets: number; setsPct: number | null; perWeek: number; verdict: "none" | "under" | "in" | "over" | null; strengthPct: number | null; strengthN: number };
export type MeasureRow = { key: string; label: string; from: number; to: number; diff: number; pct: number };
export type Review = {
  kind: ReviewKind; days: number; start: string; end: string; prevStart: string;
  sessions: Pct & { goal: number | null };
  sets: Pct; volumeKg: Pct;
  plan: { planned: number; done: number; missed: number } | null;
  muscles: MuscleRow[];
  records: { count: number; top: RecordLite[] };
  weight: { line: string; trend: Trend; avgKg: number | null; prevAvgKg: number | null };
  food: { days: number; kcal: number | null; protein: number | null; target: { kcal: number; protein: number } | null };
  sleep: { nights: number; avg: number | null };
  measures: MeasureRow[]; measuresNote: string | null;
  focus: string[];
};

export const pctChange = (cur: number, prev: number): number | null => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** The better side of a set: for a set logged per side, each side counts by itself. */
function sides(s: RSet): { kg: number; reps: number }[] {
  const out = [{ kg: s.kg ?? 0, reps: s.reps ?? 0 }];
  if (s.repsR != null || s.kgR != null) out.push({ kg: s.kgR ?? 0, reps: s.repsR ?? 0 });
  return out.filter((x) => x.reps > 0);
}
const setVolume = (s: RSet) => sides(s).reduce((a, x) => a + Math.max(0, x.kg) * x.reps, 0);

/** Best strength figure per exercise in a list of sets: the best estimated 1RM, or for bodyweight work the most reps. Each kind is compared with its own kind only. */
function bestPer(sets: RSet[]): Map<string, { e1rm?: number; reps?: number }> {
  const m = new Map<string, { e1rm?: number; reps?: number }>();
  for (const s of sets) for (const x of sides(s)) {
    const b = m.get(s.ex) ?? {};
    if (x.kg > 0) b.e1rm = Math.max(b.e1rm ?? 0, e1rm(x.kg, x.reps));
    else if (x.kg === 0) b.reps = Math.max(b.reps ?? 0, x.reps);
    m.set(s.ex, b);
  }
  return m;
}

export function buildReview(i: ReviewInput): Review {
  const N = PERIOD_DAYS[i.kind];
  const dayOf = i.dayOfMs ?? ((ms: number) => dayKey(new Date(ms)));
  const end = i.today, start = addDaysStr(end, -(N - 1)), prevEnd = addDaysStr(start, -1), prevStart = addDaysStr(start, -N);
  const inCur = (d: string) => d >= start && d <= end, inPrev = (d: string) => d >= prevStart && d <= prevEnd;
  const cur = i.sets.filter((s) => inCur(dayOf(s.at))), prev = i.sets.filter((s) => inPrev(dayOf(s.at)));

  // sessions: workouts with at least one counted set (the workout id when there is one, else the day)
  const days = (xs: RSet[]) => new Set(xs.map((s) => s.wid ?? dayOf(s.at))).size;
  const sessionsCur = days(cur), sessionsPrev = days(prev);
  const goalSessions = i.daysPerWeek ? Math.max(1, Math.round((i.daysPerWeek * N) / 7)) : null;

  const volCur = cur.reduce((a, s) => a + setVolume(s), 0), volPrev = prev.reduce((a, s) => a + setVolume(s), 0);

  // the plan, when the person made one: workouts planned in the period up to today, and how many were done
  const items = i.plan.filter((p) => p.kind === "workout" && p.day >= start && p.day <= end);
  const planSummary = items.length ? (() => {
    let done = 0, missed = 0;
    for (const p of items) { const st = statusOf(p, end, i.done); if (st === "done") done++; else if (st === "missed" || st === "swapped") missed++; }
    return { planned: items.length, done, missed };
  })() : null;

  // muscles
  const setsBy = (xs: RSet[]) => { const m: Record<string, number> = {}; for (const s of xs) for (const g of i.groupsOf[s.ex] ?? []) m[g] = (m[g] ?? 0) + 1; return m; };
  const sc = setsBy(cur), sp = setsBy(prev);
  const bc = bestPer(cur), bp = bestPer(prev);
  const strength = (g: string): { pct: number | null; n: number } => {
    const ch: number[] = [];
    for (const [ex, b] of bc) {
      if (!(i.groupsOf[ex] ?? []).includes(g)) continue;
      const p = bp.get(ex); if (!p) continue;
      if (b.e1rm != null && p.e1rm != null && p.e1rm > 0) ch.push((b.e1rm - p.e1rm) / p.e1rm * 100);
      else if (b.reps != null && p.reps != null && p.reps > 0 && b.e1rm == null && p.e1rm == null) ch.push((b.reps - p.reps) / p.reps * 100);
    }
    return ch.length ? { pct: Math.round(median(ch)), n: ch.length } : { pct: null, n: 0 };
  };
  const [lo, hi] = i.weeklySets;
  const muscles: MuscleRow[] = ORDER.filter((g) => (sc[g] ?? 0) > 0 || (sp[g] ?? 0) > 0 || (JUDGED_GROUPS as readonly string[]).includes(g)).map((g) => {
    const n = sc[g] ?? 0, pn = sp[g] ?? 0, perWeek = (n * 7) / N;
    const judged = (JUDGED_GROUPS as readonly string[]).includes(g);
    const verdict = !judged ? null : n === 0 ? "none" : perWeek < lo ? "under" : perWeek > hi ? "over" : "in";
    const st = strength(g);
    return { group: g, label: GROUP_NAME[g] ?? g, sets: n, prevSets: pn, setsPct: pctChange(n, pn), perWeek: r1(perWeek), verdict, strengthPct: st.pct, strengthN: st.n };
  });

  // records in the period
  const recs = i.records.filter((r) => inCur(dayOf(r.at)));
  const records = { count: recs.length, top: [...recs].sort((a, b) => b.value / (b.previous || 1) - a.value / (a.previous || 1)).slice(0, 3) };

  // weight
  const trend = weightTrend(i.weights, { goal: i.goal, experience: i.experience, today: end, since: i.adjustDay });
  const weight = { line: trendLine(trend, "kg"), trend, avgKg: trend.avgKg, prevAvgKg: trend.prevAvgKg };

  // food and sleep: averages over the days that have entries (a day with nothing logged is not a day of eating nothing)
  const perDay = new Map<string, { kcal: number; protein: number }>();
  for (const f of i.food) if (inCur(f.day)) { const c = perDay.get(f.day) ?? { kcal: 0, protein: 0 }; c.kcal += f.kcal; c.protein += f.protein; perDay.set(f.day, c); }
  const fd = [...perDay.values()];
  const food = { days: fd.length, kcal: fd.length ? Math.round(avg(fd.map((x) => x.kcal))!) : null, protein: fd.length ? Math.round(avg(fd.map((x) => x.protein))!) : null, target: i.targets };
  const sl = i.sleep.filter((s) => inCur(s.day));
  const sleep = { nights: sl.length, avg: sl.length ? r1(avg(sl.map((s) => s.hours))!) : null };

  // tape measurements (monthly only): the newest reading in this period against the newest in the period before
  const measures: MeasureRow[] = [];
  let measuresNote: string | null = null;
  if (i.kind === "month") {
    const KEYS: [keyof Omit<Measure, "day">, string][] = [["arm", "Upper arm"], ["chest", "Chest"], ["shoulders", "Shoulders"], ["thigh", "Thigh"], ["calf", "Calf"], ["waist", "Waist"], ["hips", "Hips"], ["neck", "Neck"]];
    const newest = (key: keyof Omit<Measure, "day">, ok: (d: string) => boolean) => i.measures.filter((m) => ok(m.day) && m[key] != null && (m[key] as number) > 0).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
    for (const [key, label] of KEYS) {
      const to = newest(key, inCur), from = newest(key, inPrev);
      if (!to || !from) continue;
      const a = from[key] as number, b = to[key] as number;
      measures.push({ key, label, from: a, to: b, diff: r1(b - a), pct: Math.round(((b - a) / a) * 1000) / 10 });
    }
    if (!measures.length) measuresNote = "Measure the same places about once a month (Body, Measurements) and this fills in. It needs a reading in this month and one in the month before.";
  }

  // focus
  const focus: string[] = [];
  const when = i.kind === "week" ? "next week" : "next month";
  if (sessionsCur === 0) focus.push(`Do one session ${when}, even a short one. Starting is the hard part.`);
  else if (goalSessions != null && sessionsCur < goalSessions) focus.push(`Fit in ${goalSessions} sessions ${when} (you did ${sessionsCur}).`);
  const under = muscles.filter((m) => m.verdict === "under" || m.verdict === "none").sort((a, b) => a.perWeek - b.perWeek)[0];
  if (under && sessionsCur > 0) { const add = Math.max(1, Math.round(lo - under.perWeek)); focus.push(`Add about ${add} hard set${add === 1 ? "" : "s"} a week for ${under.label.toLowerCase()} (${under.perWeek} a week now; this goal asks for ${lo} to ${hi}).`); }
  const over = muscles.filter((m) => m.verdict === "over").sort((a, b) => b.perWeek - a.perWeek)[0];
  if (over) focus.push(`${over.label} got ${over.perWeek} hard sets a week, above the ${hi} this goal asks for. Trim a little and recover.`);
  if (food.target && food.days >= 3 && food.protein != null && food.protein < food.target.protein * 0.85) focus.push(`Protein averaged ${food.protein} g on the days you logged, under your ${food.target.protein} g target.`);
  if (sleep.nights >= 3 && sleep.avg != null && sleep.avg < 7) focus.push(`Sleep averaged ${sleep.avg} hours. Most adults do best on 7 to 9.`);
  if (trend.state === "ok" && trend.pace && trend.pace !== "on") focus.push("Your weight pace is off what your goal aims for. The weight trend card on Food has a suggested calorie change.");
  if (!focus.length) focus.push("Nothing stands out as off. Keep the same plan, and add a rep or a little weight where a set felt easy.");

  return {
    kind: i.kind, days: N, start, end, prevStart,
    sessions: { cur: sessionsCur, prev: sessionsPrev, pct: pctChange(sessionsCur, sessionsPrev), goal: goalSessions },
    sets: { cur: cur.length, prev: prev.length, pct: pctChange(cur.length, prev.length) },
    volumeKg: { cur: Math.round(volCur), prev: Math.round(volPrev), pct: pctChange(volCur, volPrev) },
    plan: planSummary, muscles, records, weight, food, sleep, measures, measuresNote, focus: focus.slice(0, 2),
  };
}
