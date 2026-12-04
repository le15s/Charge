// Gym data from OpenStreetMap (the Overpass API). Safe in the browser AND on the server: the server uses it first (with a short-lived cache, see gyms.ts),
// and the browser uses it directly when the server could not get an answer (public map servers sometimes refuse the shared addresses of hosting companies).
import type { Gym, GymCategory } from "@/lib/gym-ui";

export type Bbox = { s: number; w: number; n: number; e: number };
export type RawGym = Omit<Gym, "d">;

export const OVERPASS_MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const STUDIO_SPORTS = /yoga|pilates|climbing|bouldering|crossfit|boxing|kickboxing|martial|karate|judo|taekwondo|bjj|brazilian|muay|wrestling|dance|gymnastics|calisthenics|parkour|barre|spinning|cycling/;

/** The OSM tags that mean "a place you can train". Split in two so the cheap, important part never waits for the slow part. */
export function coreSelectors(area: string) {
  return [
    `nwr["leisure"="fitness_centre"]${area};`,
    `nwr["amenity"="gym"]${area};`,
    `nwr["leisure"="sports_centre"]["sport"~"fitness|gym|climbing|bouldering|crossfit|yoga|pilates|boxing|martial|swimming|multi"]${area};`,
    `nwr["leisure"="sports_hall"]["sport"~"fitness|gym|climbing|crossfit|boxing|martial"]${area};`,
    `nwr["leisure"="fitness_station"]${area};`,
  ].join("\n  ");
}
export function extraSelectors(area: string) {
  return [
    `nwr["leisure"="swimming_pool"]["access"!~"private|no|customers"]["name"]${area};`,
    `nwr["sport"~"yoga|pilates|climbing|bouldering|crossfit|boxing|martial_arts|karate|judo|taekwondo|brazilian_jiu_jitsu|muay_thai|dance|gymnastics"]["name"]["leisure"!~"pitch|track|stadium"]${area};`,
    `nwr["shop"="nutrition_supplements"]${area};`,
  ].join("\n  ");
}

// A box is much cheaper for Overpass than "around" (it can use its spatial index first), and distances are worked out afterwards.
export const buildQuery = (sel: string, limit: number) => `[out:json][timeout:15];\n(\n  ${sel}\n);\nout center tags ${limit};`;

/** "(south,west,north,east)" for a square that reaches `metres` from a point. */
export function boxAround(lat: number, lon: number, metres: number) {
  const dLat = metres / 111_320, dLon = metres / (111_320 * Math.max(0.05, Math.cos((lat * Math.PI) / 180)));
  const f = (v: number) => v.toFixed(4);
  return `(${f(lat - dLat)},${f(lon - dLon)},${f(lat + dLat)},${f(lon + dLon)})`;
}

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

function categorise(t: Record<string, string>): GymCategory {
  const sport = (t.sport ?? "").toLowerCase();
  if (t.shop === "nutrition_supplements") return "shop";
  if (t.leisure === "fitness_station") return "outdoor";
  if (t.leisure === "swimming_pool" || (t.leisure === "sports_centre" && /swimming/.test(sport) && !/fitness|gym/.test(sport))) return "pool";
  if (t.leisure === "fitness_centre" || t.amenity === "gym") return STUDIO_SPORTS.test(sport) && !/fitness|gym|weight/.test(sport) ? "studio" : "gym";
  if (STUDIO_SPORTS.test(sport)) return "studio";
  return "gym";
}

const DEFAULT_NAME: Record<GymCategory, string> = { gym: "Gym", studio: "Studio", outdoor: "Outdoor fitness spot", pool: "Swimming pool", shop: "Supplement shop" };

function addressOf(t: Record<string, string>) {
  const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" ");
  const city = [t["addr:postcode"], t["addr:city"] ?? t["addr:suburb"]].filter(Boolean).join(" ");
  return [street, city].filter(Boolean).join(", ") || t["addr:full"] || undefined;
}

export function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

const clean = (s: string | undefined, max = 200) => (s ? s.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) || undefined : undefined);
function safeUrl(u: string | undefined) {
  if (!u) return undefined;
  const v = /^https?:\/\//i.test(u) ? u : `https://${u}`;
  try { const x = new URL(v); return x.protocol === "http:" || x.protocol === "https:" ? x.toString() : undefined; } catch { return undefined; }
}

export function parse(els: El[]): RawGym[] {
  const seen = new Set<string>();
  const out: RawGym[] = [];
  for (const e of els) {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
    if (lat == null || lon == null) continue;
    const id = `${e.type}/${e.id}`;
    if (seen.has(id)) continue; seen.add(id);
    const cat = categorise(t);
    // unnamed pools and shops are noise; unnamed outdoor stations are still useful
    const name = clean(t.name) ?? clean(t.brand) ?? clean(t.operator);
    if (!name && (cat === "pool" || cat === "shop")) continue;
    out.push({
      id, cat, lat, lon, name: name ?? DEFAULT_NAME[cat],
      brand: clean(t.brand, 80), addr: clean(addressOf(t)), hours: clean(t.opening_hours, 300),
      phone: clean(t.phone ?? t["contact:phone"], 40), web: safeUrl(t.website ?? t["contact:website"] ?? t.url),
      sports: t.sport ? t.sport.split(/[;,]/).map((s) => s.trim().replace(/_/g, " ")).filter(Boolean).slice(0, 6) : undefined,
      fee: t.fee ? t.fee === "yes" : undefined, wheelchair: t.wheelchair,
    });
  }
  return out;
}

export const finish = (gyms: RawGym[], lat: number, lon: number, maxD = Infinity, limit = 400): Gym[] =>
  gyms.map((g) => ({ ...g, d: Math.round(haversine(lat, lon, g.lat, g.lon)) })).filter((g) => g.d <= maxD).sort((a, b) => a.d - b.d).slice(0, limit);

const hostOf = (u: string) => { try { return new URL(u).host; } catch { return u; } };

async function askOne(url: string, query: string, headers: Record<string, string>, signal: AbortSignal): Promise<RawGym[]> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...headers }, body: `data=${encodeURIComponent(query)}`, signal, cache: "no-store" });
  if (!res.ok) throw new Error(`answered ${res.status}`);
  const json = (await res.json()) as { elements?: El[]; remark?: string };
  // Overpass answers 200 with an empty list and a "remark" when a query runs out of time or memory. That is a failure, not "no gyms here".
  if (json.remark && /runtime error|timed out|out of memory|too many|rate_limited/i.test(json.remark) && !json.elements?.length) throw new Error(`said: ${json.remark.slice(0, 80)}`);
  return parse(json.elements ?? []);
}

export type AskOptions = { headers?: Record<string, string>; mirrors?: string[]; /** start the next server if the last one has not answered after this long */ hedgeMs?: number; /** give up on one server after this long */ timeoutMs?: number; signal?: AbortSignal };

/**
 * Asks the map servers one after another, but does not wait for a slow one: the next is started after `hedgeMs`, or at once if one fails.
 * The first good answer wins and the others are cancelled. Fails only when every server has failed (the error says why).
 */
export function askOverpass(query: string, opt: AskOptions = {}): Promise<RawGym[]> {
  const { headers = {}, mirrors = OVERPASS_MIRRORS, hedgeMs = 3000, timeoutMs = 9000, signal } = opt;
  return new Promise((resolve, reject) => {
    const ctrls: AbortController[] = [];
    const errors: string[] = [];
    let started = 0, failed = 0, settled = false, timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => { settled = true; clearTimeout(timer); ctrls.forEach((c) => c.abort()); };
    const next = () => {
      clearTimeout(timer);
      if (settled || started >= mirrors.length) return;
      const url = mirrors[started++];
      const ac = new AbortController(); ctrls.push(ac);
      const cut = setTimeout(() => ac.abort(), timeoutMs);
      askOne(url, query, headers, ac.signal).then(
        (v) => { if (!settled) { stop(); resolve(v); } },
        (e: Error) => {
          if (settled) return;
          errors.push(`${hostOf(url)} ${ac.signal.aborted ? "did not answer in time" : e.message}`);
          if (++failed >= mirrors.length) { stop(); reject(new Error(errors.join("; "))); } else next();
        },
      ).finally(() => clearTimeout(cut));
      if (started < mirrors.length) timer = setTimeout(next, hedgeMs);
    };
    if (signal) {
      if (signal.aborted) return reject(new DOMException("Aborted", "AbortError"));
      signal.addEventListener("abort", () => { if (!settled) { stop(); reject(new DOMException("Aborted", "AbortError")); } }, { once: true });
    }
    next();
  });
}

const merge = (core: RawGym[], extra: RawGym[]) => { const seen = new Set(core.map((g) => g.id)); return [...core, ...extra.filter((g) => !seen.has(g.id))]; };

/** From the browser: everything within `radius` metres of a point, nearest first. The pools, studios and shops are a bonus and never make the answer fail. */
export async function gymsAroundDirect(lat: number, lon: number, radius: number, signal?: AbortSignal): Promise<Gym[]> {
  const area = boxAround(lat, lon, radius);
  const [core, extra] = await Promise.all([
    askOverpass(buildQuery(coreSelectors(area), 700), { signal }),
    askOverpass(buildQuery(extraSelectors(area), 400), { signal }).catch((e: Error) => { if (e.name === "AbortError") throw e; return [] as RawGym[]; }),
  ]);
  return finish(merge(core, extra), lat, lon, radius, 400);
}

/** From the browser: whatever is inside the visible part of the map. */
export async function gymsInBoxDirect(b: Bbox, refLat: number, refLon: number, signal?: AbortSignal): Promise<Gym[]> {
  const area = `(${b.s.toFixed(4)},${b.w.toFixed(4)},${b.n.toFixed(4)},${b.e.toFixed(4)})`;
  const [core, extra] = await Promise.all([
    askOverpass(buildQuery(coreSelectors(area), 600), { signal }),
    askOverpass(buildQuery(extraSelectors(area), 300), { signal }).catch((e: Error) => { if (e.name === "AbortError") throw e; return [] as RawGym[]; }),
  ]);
  return finish(merge(core, extra), refLat, refLon, Infinity, 400);
}
