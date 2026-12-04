// Client-safe. Turns a list of weigh-ins into a trend and, when the trend is off the pace the goal calls for, a small calorie change.
//
// Where the numbers come from (general guidelines for healthy adults, not medical advice):
//  - Precision Nutrition, "rates of fat loss and muscle gain": 0.5 to 1% of body weight a week is a reasonable rate of fat loss, under 0.5% is comfortable,
//    1 to 1.5% is extreme. Change intake only after about two weeks of data.
//  - Iraki, Fitschen, Espinar & Helms (2019), off-season review: novice and intermediate lifters aim for a gain of about 0.25 to 0.5% of body weight a week
//    on a surplus of about 10 to 20%. Advanced lifters should be more conservative (the review gives no figure: 0.1 to 0.3% below is our own choice).
//  - Cleveland Clinic: body weight is lowest in the morning after using the toilet and before eating or drinking; weigh on the same scale in light clothing.
//  - Body weight swings a few hundred grams to a kilo or two from day to day (water, salt, carbohydrate, food in the gut), so one number says little:
//    the trend over weeks is what counts.
// The bands for maintain, recomp, strength and endurance are our own rules of thumb (no study gives them), and the 7700 kcal per kilo used to turn a
// pace into calories is a rough average (the body adapts, so it is only a starting point to adjust again after two more weeks).
import { goalOf, type GoalId } from "./goals";

export type WeighIn = { day: string; kg: number; /** false = weighed later in the day, not first thing: kept in the list but left out of the trend */ morning?: boolean | null };

/** Percent of body weight per week: [lowest ok, highest ok]. Negative = losing. */
export type Band = [number, number];
export function paceBand(goal: string | null | undefined, experience?: string | null): { band: Band; source: "study" | "rule" } {
  const g: GoalId = goalOf(goal);
  const advanced = experience === "advanced" || experience === "expert";
  if (g === "lose") return { band: [-1, -0.25], source: "study" };
  if (g === "muscle") return { band: advanced ? [0.1, 0.3] : [0.25, 0.5], source: advanced ? "rule" : "study" };
  if (g === "strength") return { band: [0, 0.4], source: "rule" };
  if (g === "recomp") return { band: [-0.5, 0.15], source: "rule" };
  return { band: [-0.25, 0.25], source: "rule" }; // maintain, endurance
}

const MS = 86_400_000;
export const dayNum = (d: string) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / MS);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Least-squares slope of weight against day, in kg per week. */
export function slopePerWeek(pts: { x: number; y: number }[]): number | null {
  if (pts.length < 2) return null;
  const mx = mean(pts.map((p) => p.x)), my = mean(pts.map((p) => p.y));
  const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  if (sxx === 0) return null;
  return (pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / sxx) * 7;
}

export type Trend = {
  /** none: no weigh-ins that count; few: not enough yet for a rate; ok: a rate is shown */
  state: "none" | "few" | "ok";
  /** mean of the counted weigh-ins in the last 7 days (kg), and the 7 days before that */
  avgKg: number | null;
  prevAvgKg: number | null;
  /** kg per week and percent of body weight per week over the last 4 weeks */
  rateKg: number | null;
  ratePct: number | null;
  /** how many weigh-ins the rate uses and how many days they span */
  used: number;
  span: number;
  /** on: inside the band; below: under it (losing faster, or gaining slower, than the band); above: over it */
  pace: "on" | "below" | "above" | null;
  band: Band;
  bandSource: "study" | "rule";
  /** how many weigh-ins were left out because they were not taken in the morning */
  skipped: number;
};

export type TrendOptions = { goal: string | null | undefined; experience?: string | null; today: string; /** ignore weigh-ins before this day (the day a calorie change was accepted) */ since?: string | null };

/** At least this many weigh-ins over at least this many days before a pace is shown or a calorie change is suggested. */
export const MIN_ENTRIES = 7;
export const MIN_SPAN = 12;

export function weightTrend(all: WeighIn[], o: TrendOptions): Trend {
  const { band, source } = paceBand(o.goal, o.experience);
  const t = dayNum(o.today);
  const since = o.since ? dayNum(o.since) : -Infinity;
  const ins = all.filter((w) => dayNum(w.day) <= t && Number.isFinite(w.kg));
  const counted = ins.filter((w) => w.morning !== false);
  const skipped = ins.length - counted.length;
  const empty: Trend = { state: "none", avgKg: null, prevAvgKg: null, rateKg: null, ratePct: null, used: 0, span: 0, pace: null, band, bandSource: source, skipped };
  if (!counted.length) return empty;
  const inWin = (lo: number, hi: number) => counted.filter((w) => { const n = dayNum(w.day); return n >= lo && n <= hi; });
  const cur = inWin(t - 6, t), prev = inWin(t - 13, t - 7);
  const avgKg = cur.length >= 2 ? mean(cur.map((w) => w.kg)) : cur.length === 1 ? cur[0].kg : null;
  const prevAvgKg = prev.length >= 2 ? mean(prev.map((w) => w.kg)) : prev.length === 1 ? prev[0].kg : null;
  const win = counted.filter((w) => { const n = dayNum(w.day); return n >= t - 27 && n >= since; });
  const span = win.length ? Math.max(...win.map((w) => dayNum(w.day))) - Math.min(...win.map((w) => dayNum(w.day))) : 0;
  const base = { ...empty, avgKg, prevAvgKg, used: win.length, span };
  if (win.length < MIN_ENTRIES || span < MIN_SPAN) return { ...base, state: "few" };
  const rateKg = slopePerWeek(win.map((w) => ({ x: dayNum(w.day), y: w.kg })));
  if (rateKg == null) return { ...base, state: "few" };
  const ref = avgKg ?? mean(win.map((w) => w.kg));
  const ratePct = (rateKg / ref) * 100;
  const pace = ratePct < band[0] ? "below" : ratePct > band[1] ? "above" : "on";
  return { ...base, state: "ok", rateKg, ratePct, pace };
}

export type Advice = { kcal: number; deltaKcal: number; text: string; why: string } | null;
const KCAL_PER_KG = 7700;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** A daily calorie change that would bring the pace to the middle of the band, never more than 300 kcal at once and never under the calorie floor. */
export function calorieAdvice(tr: Trend, o: { currentKcal: number; weightKg: number; gender?: string | null; goal: string | null | undefined; /** body mass index when height is known */ bmi?: number | null }): Advice {
  if (tr.state !== "ok" || tr.pace === "on" || tr.ratePct == null || tr.rateKg == null) return null;
  // never advise a fat-loss deficit for someone who is underweight (BMI under 18.5)
  if (o.bmi != null && o.bmi < 18.5 && goalOf(o.goal) === "lose") return null;
  const mid = (tr.band[0] + tr.band[1]) / 2;
  const wantKgWeek = (mid / 100) * o.weightKg;
  const raw = ((wantKgWeek - tr.rateKg) * KCAL_PER_KG) / 7;
  const floor = o.gender === "female" ? 1200 : 1500;
  let delta = Math.round(clamp(raw, -300, 300) / 50) * 50;
  if (delta === 0) delta = raw > 0 ? 50 : -50;
  let kcal = o.currentKcal + delta;
  if (kcal < floor) { kcal = floor; delta = kcal - o.currentKcal; }
  if (delta === 0) return null;
  const g = goalOf(o.goal);
  const pct = `${Math.abs(Math.round(tr.ratePct * 100) / 100)}%`;
  const edge = `${tr.band[0]}% to ${tr.band[1]}%`.replace(/-/g, "−");
  const moving = tr.rateKg < 0 ? `falling about ${pct}` : `rising about ${pct}`;
  const why = g === "lose" && tr.pace === "below" ? `Your weight is ${moving} a week, faster than the ${edge} a week this goal aims for. Losing faster than that costs more muscle.`
    : g === "lose" ? `Your weight is ${tr.rateKg < 0 ? moving : "not falling (" + moving + ")"} a week, slower than the ${edge} a week this goal aims for.`
    : tr.pace === "below" ? `Your weight is ${moving} a week, lower than the ${edge} a week this goal aims for.`
    : `Your weight is ${moving} a week, higher than the ${edge} a week this goal aims for.`;
  return { kcal, deltaKcal: delta, why, text: `Eat about ${Math.abs(delta)} kcal a day ${delta > 0 ? "more" : "less"}: ${o.currentKcal} → ${kcal} kcal.` };
}

/** One line about the trend for a summary card. */
export function trendLine(tr: Trend, unit: "kg" | "lb"): string {
  const f = (kg: number) => `${Math.round((unit === "lb" ? kg * 2.2046226 : kg) * 10) / 10} ${unit}`;
  if (tr.state === "none") return "No morning weigh-ins yet.";
  if (tr.avgKg == null) return "No morning weigh-in in the last 7 days.";
  const d = tr.prevAvgKg != null ? tr.avgKg - tr.prevAvgKg : null;
  const part = d == null ? "" : Math.abs(d) < 0.05 ? ", the same as the week before" : `, ${d > 0 ? "up" : "down"} ${f(Math.abs(d))} on the week before`;
  return `7-day average ${f(tr.avgKg)}${part}.`;
}

/** Whether to show today's weigh-in question: nothing logged today. `hour` is the local hour (0-23). */
export function weighInPrompt(days: string[], today: string, hour: number): "morning" | "later" | null {
  if (days.includes(today)) return null;
  return hour < 11 ? "morning" : "later";
}
