// Smart exercise search. Pure and safe in the browser and on the server.
// What it does: every word you type has to be found somewhere in the exercise (name, other names, grip words, muscles, equipment),
// in any order; plurals, abbreviations ("db", "bb", "bp") and small typos are understood; and when nothing contains ALL the words
// the exercises that contain SOME of them are shown instead (after the exact matches), never an empty list.

export type SearchDoc = { /** the exercise name */ name: string; /** other names and plain-words descriptions of the grip or stance */ more: string; /** muscles and equipment */ tags: string };

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const words = (s: string) => norm(s).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);

const STOP = new Set(["the", "a", "an", "of", "with", "for", "on", "in", "to", "and", "exercise", "exercises", "workout", "using", "use", "my", "i", "want", "do"]);

/** Other ways to say the same thing. Each entry may be a single word or a phrase. */
const SYN: Record<string, string[]> = {
  db: ["dumbbell"], dbs: ["dumbbell"], dumbell: ["dumbbell"], dumbel: ["dumbbell"], dumbells: ["dumbbell"], dumbbel: ["dumbbell"], dumbels: ["dumbbell"],
  bb: ["barbell"], barbel: ["barbell"], kb: ["kettlebell"], kbs: ["kettlebell"], kettlebells: ["kettlebell"], kettle: ["kettlebell"],
  ez: ["ez", "e z curl bar", "e z"], bw: ["body only", "bodyweight"], bodyweight: ["body only", "bodyweight"], calisthenics: ["body only"],
  band: ["bands"], bands: ["band"], smith: ["smith machine"], machine: ["machine", "lever"], cables: ["cable"], pulley: ["cable"],
  bp: ["bench press"], ohp: ["overhead press", "shoulder press", "military press"], rdl: ["romanian deadlift"], sldl: ["stiff leg deadlift", "stiff legged deadlift"], dl: ["deadlift"],
  pushup: ["push up"], pushups: ["push up"], pullup: ["pull up"], pullups: ["pull up"], chinup: ["chin up"], chinups: ["chin up"], situp: ["sit up"], situps: ["sit up"], hyperextension: ["back extension"],
  pec: ["chest"], pecs: ["chest"], lat: ["lats"], delt: ["shoulders"], delts: ["shoulders"], quad: ["quadriceps"], quads: ["quadriceps"], ham: ["hamstrings"], hams: ["hamstrings"], hammy: ["hamstrings"],
  tri: ["triceps"], tris: ["triceps"], bi: ["biceps"], bis: ["biceps"], abs: ["abdominals"], core: ["abdominals"], glute: ["glutes"], calf: ["calves"], calves: ["calf"], trap: ["traps"],
  // one-sided work is written several ways
  single: ["single", "one", "unilateral"], one: ["one", "single", "unilateral"], unilateral: ["one", "single", "unilateral"], uni: ["one", "single", "unilateral"], "1": ["one", "single"],
  hand: ["hand", "arm"], arm: ["arm", "hand"], handed: ["arm", "hand"], armed: ["arm", "hand"],
  lying: ["lying", "laying", "supine"], laying: ["lying"], sitting: ["seated"], standing: ["standing", "stand"],
  incline: ["incline", "inclined"], decline: ["decline", "declined"], inclined: ["incline"], declined: ["decline"],
  lateral: ["lateral", "side"], side: ["side", "lateral"], raises: ["raise"], flies: ["fly", "flye"], flys: ["fly"], flyes: ["fly"],
  reverse: ["reverse", "reversed"], close: ["close", "narrow"], narrow: ["narrow", "close"], wide: ["wide"],
  tricep: ["triceps"], bicep: ["biceps"], shoulder: ["shoulders"], ab: ["abdominals"],
};

function stems(t: string): string[] {
  const out: string[] = [];
  if (t.length > 4 && t.endsWith("ies")) out.push(`${t.slice(0, -3)}y`);
  if (t.length > 3 && t.endsWith("es")) out.push(t.slice(0, -2));
  if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) out.push(t.slice(0, -1));
  if (t.length > 5 && t.endsWith("ing")) out.push(t.slice(0, -3), `${t.slice(0, -3)}e`);
  if (t.length > 5 && t.endsWith("ed")) out.push(t.slice(0, -2), t.slice(0, -1));
  return out;
}

/** The word itself, its plural/-ing stems, and the other ways to say it. Phrases (with a space) are matched as phrases. */
export function variantsOf(token: string): string[] {
  const out = new Set<string>([token]);
  for (const t of [token, ...stems(token)]) { out.add(t); for (const s of SYN[t] ?? []) out.add(s); }
  return [...out].filter(Boolean);
}

/** The most that two spellings may differ by (an insert, a missing letter, two letters swapped), for typos. */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  const prev2: number[] = [], prev: number[] = [], cur: number[] = [];
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return false;
    for (let j = 0; j <= b.length; j++) { prev2[j] = prev[j]; prev[j] = cur[j]; }
  }
  return prev[b.length] <= max;
}

type Prepared = { nw: string[]; nt: string; ns: string; mw: string[]; mt: string; tw: string[]; tt: string };
const WEIGHT = { name: [4, 2.5], more: [3, 1.75], tags: [2, 1] } as const;

function fieldScore(v: string, w: string[], text: string, [hi, mid]: readonly [number, number]): number {
  if (v.includes(" ")) return ` ${text} `.includes(` ${v} `) || text.includes(v) ? hi : 0; // a phrase such as "bench press"
  let best = 0;
  for (const x of w) {
    if (x === v) return hi;
    if (v.length >= 3 && x.startsWith(v)) best = Math.max(best, hi - 0.25);
    else if (v.length >= 4 && x.includes(v)) best = Math.max(best, mid);
  }
  return best;
}

export type Ranked<T> = { exact: T[]; close: T[] };

/** Build a searcher over `all`. The returned function ranks any subset (`pool`) of them for a query. */
export function createSearch<T>(all: T[], doc: (t: T) => SearchDoc) {
  const prep = new Map<T, Prepared & { squash: string }>();
  const get = (t: T) => {
    let p = prep.get(t);
    if (!p) {
      const d = doc(t);
      const nw = words(d.name), mw = words(d.more), tw = words(d.tags);
      p = { nw, nt: nw.join(" "), ns: nw.join(""), mw, mt: mw.join(" "), tw, tt: tw.join(" "), squash: nw.join("") };
      prep.set(t, p);
    }
    return p;
  };
  let vocab: string[] | null = null;
  const vocabulary = () => {
    if (!vocab) { const s = new Set<string>(); for (const t of all) { const p = get(t); for (const x of [...p.nw, ...p.mw, ...p.tw]) if (x.length >= 4) s.add(x); } vocab = [...s]; }
    return vocab;
  };

  const tokenScore = (p: ReturnType<typeof get>, vs: string[]): number => {
    let best = 0;
    for (const v of vs) {
      const s = Math.max(
        fieldScore(v, p.nw, p.nt, WEIGHT.name),
        v.length >= 4 && !v.includes(" ") && p.ns.includes(v) ? WEIGHT.name[1] - 0.25 : 0, // "pushup" in "push up"
        fieldScore(v, p.mw, p.mt, WEIGHT.more),
        fieldScore(v, p.tw, p.tt, WEIGHT.tags),
      );
      if (s > best) best = s;
    }
    return best;
  };

  return (query: string, pool: T[] = all): Ranked<T> & { tokens: string[] } => {
    const raw = words(query);
    const plain = [...new Set(raw.filter((t) => !STOP.has(t)))];
    if (!plain.length) return { exact: pool, close: [], tokens: plain };
    // "pull up" and "pullups" are the same thing: two neighbouring words that join into a real word of the library count as one word
    const tokens: string[] = [];
    for (let k = 0; k < plain.length; k++) {
      const joined = plain[k + 1] !== undefined ? plain[k] + plain[k + 1] : "";
      if (joined.length >= 5 && vocabulary().some((w) => w.startsWith(joined))) { tokens.push(joined); k++; } else tokens.push(plain[k]);
    }

    // for each word: what it can mean. A word nothing in the whole library matches is treated as a typo of the closest real words.
    const meanings = tokens.map((t) => {
      let vs = variantsOf(t);
      if (t.length >= 4 && !all.some((x) => tokenScore(get(x), vs) > 0)) {
        const max = t.length >= 8 ? 2 : 1;
        const near = vocabulary().filter((w) => within(t, w, max));
        if (near.length) vs = [...vs, ...near.slice(0, 12)];
      }
      return vs;
    });

    const phrase = norm(raw.join(" "));
    const scored: { t: T; hit: number; strong: number; score: number; i: number }[] = [];
    pool.forEach((t, i) => {
      const p = get(t);
      let hit = 0, strong = 0, score = 0;
      meanings.forEach((vs, k) => { const s = tokenScore(p, vs); if (s > 0) { hit++; if (tokens[k].length >= 3) strong++; score += s; } });
      if (!hit) return;
      if (p.nt.includes(words(phrase).join(" "))) score += 2; // the words appear together, in order, in the name
      if (p.nt === words(phrase).join(" ")) score += 3;
      score -= p.nw.length * 0.02; // shorter, more basic names first
      scored.push({ t, hit, strong, score, i });
    });
    scored.sort((a, b) => b.hit - a.hit || b.score - a.score || a.i - b.i);
    const need = tokens.length;
    const exact = scored.filter((s) => s.hit === need).map((s) => s.t);
    // the "close" ones: with 3 or more words at least two must match, so one common word ("press") does not bring in half the library
    // short words ("up", "to", "ez") are too common to be the only reason an exercise is shown
    const strongNeed = tokens.filter((t) => t.length >= 3).length;
    const minClose = strongNeed >= 3 ? 2 : 1;
    const close = strongNeed === 0 ? [] : scored.filter((s) => s.hit < need && s.strong >= minClose).map((s) => s.t).slice(0, 80);
    return { exact, close, tokens };
  };
}
