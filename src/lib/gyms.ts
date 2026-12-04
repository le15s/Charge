import "server-only";
import { askOverpass, boxAround, buildQuery, coreSelectors, extraSelectors, finish, haversine, OVERPASS_MIRRORS, type Bbox, type RawGym } from "@/lib/gym-osm";
import type { Gym } from "@/lib/gym-ui";

/**
 * Gym finder data. Everything comes from OpenStreetMap (through the Overpass API), which is free and needs no key.
 * Results are cached in memory for ten minutes so a busy city is only asked about once.
 * (The shared parts, including asking the map servers, live in gym-osm.ts: the browser uses them too when this server gets no answer.)
 */

export type { Gym, GymCategory } from "@/lib/gym-ui";
export type { Bbox } from "@/lib/gym-osm";
export { haversine };

export const MAX_RADIUS = 10_000;
const MAX_BBOX_DEG = 0.3; // explore mode: about 30 km on a side

const MIRRORS = process.env.OVERPASS_URL ? process.env.OVERPASS_URL.split(",").map((u) => u.trim()).filter(Boolean) : OVERPASS_MIRRORS;
// The public OpenStreetMap servers ask every app to identify itself with a contact. Set CONTACT_URL (your site or an email) when you deploy.
const UA = `ChargeFitnessApp/1.0 (gym finder; ${process.env.CONTACT_URL ?? "self-hosted"})`;

type Hit = { at: number; gyms: RawGym[] };
const cache = new Map<string, Hit>();
const inflight = new Map<string, Promise<RawGym[]>>();
const TTL = 10 * 60_000;

async function cached(key: string, query: string) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.gyms;
  let p = inflight.get(key);
  if (!p) {
    p = askOverpass(query, { mirrors: MIRRORS, headers: { "user-agent": UA } })
      .then((g) => { cache.set(key, { at: Date.now(), gyms: g }); if (cache.size > 300) cache.delete(cache.keys().next().value as string); return g; })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}

/** Core places must load; the extras (pools, studios, shops) are a bonus and never block or fail the answer. */
async function both(key: string, area: string, limits: [number, number]) {
  const core = cached(`${key}:c`, buildQuery(coreSelectors(area), limits[0]));
  const extra = cached(`${key}:x`, buildQuery(extraSelectors(area), limits[1])).catch(() => [] as RawGym[]);
  const [c, x] = await Promise.all([core, extra]);
  const seen = new Set(c.map((g) => g.id));
  return [...c, ...x.filter((g) => !seen.has(g.id))];
}

/** Everything to train at within `radius` metres of a point, nearest first. */
export async function gymsAround(lat: number, lon: number, radius: number): Promise<Gym[]> {
  const r = Math.min(MAX_RADIUS, Math.max(500, Math.round(radius)));
  // ask around a rounded centre with some slack so nearby searches share one answer
  const cLat = Math.round(lat * 100) / 100, cLon = Math.round(lon * 100) / 100;
  const slack = Math.ceil(haversine(lat, lon, cLat, cLon)) + 200;
  const ask = Math.min(MAX_RADIUS + 1500, MAX_RADIUS + slack);
  const all = await both(`r:${cLat}:${cLon}:${ask}`, boxAround(cLat, cLon, ask), [700, 400]);
  return finish(all, lat, lon, r, 400);
}

/** Explore mode: whatever is inside the visible part of the map (kept small so the answer stays fast). */
export async function gymsInBox(b: Bbox, refLat: number, refLon: number): Promise<{ gyms: Gym[]; tooBig: boolean }> {
  if (b.n - b.s > MAX_BBOX_DEG || b.e - b.w > MAX_BBOX_DEG * 1.6) return { gyms: [], tooBig: true };
  const q = (v: number, dir: "down" | "up") => (dir === "down" ? Math.floor(v * 200) / 200 : Math.ceil(v * 200) / 200); // 0.005° grid
  const s = q(b.s, "down"), w = q(b.w, "down"), n = q(b.n, "up"), e = q(b.e, "up");
  const all = await both(`b:${s}:${w}:${n}:${e}`, `(${s},${w},${n},${e})`, [600, 300]);
  return { gyms: finish(all, refLat, refLon, Infinity, 400), tooBig: false };
}

// ---- place search (OpenStreetMap Nominatim) ----
export type Place = { name: string; lat: number; lon: number };
const NOMINATIM = process.env.NOMINATIM_URL ?? "https://nominatim.openstreetmap.org";
const placeCache = new Map<string, { at: number; v: Place[] }>();
let nextSlot = 0;

export async function searchPlaces(q: string): Promise<Place[]> {
  const key = q.trim().toLowerCase().slice(0, 100);
  if (key.length < 2) return [];
  const hit = placeCache.get(key);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.v;
  // the public service allows one request per second
  const wait = Math.max(0, nextSlot - Date.now()); nextSlot = Date.now() + wait + 1100;
  if (wait) await new Promise((r) => setTimeout(r, wait));
  const res = await fetch(`${NOMINATIM}/search?format=jsonv2&limit=5&addressdetails=0&q=${encodeURIComponent(key)}`, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`nominatim ${res.status}`);
  const rows = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  const v = rows.map((r) => ({ name: r.display_name.split(",").slice(0, 3).join(",").trim(), lat: +r.lat, lon: +r.lon })).filter((p) => isFinite(p.lat) && isFinite(p.lon));
  placeCache.set(key, { at: Date.now(), v }); if (placeCache.size > 500) placeCache.delete(placeCache.keys().next().value as string);
  return v;
}

// ---- tiny per-user rate limit ----
const hits = new Map<string, number[]>();
export function limited(userId: string, max = 40, windowMs = 60_000) {
  const now = Date.now();
  const list = (hits.get(userId) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) { hits.set(userId, list); return true; }
  list.push(now); hits.set(userId, list);
  if (hits.size > 2000) hits.delete(hits.keys().next().value as string);
  return false;
}
