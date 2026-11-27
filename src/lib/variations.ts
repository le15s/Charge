// Ways to change an exercise: the grip, stance and body-position changes that matter, grouped in families (src/data/variations.json).
//
// Every change ("lever") says what it does in plain words and how well that is supported:
//   good    two or more studies point the same way
//   some    one study (src lists it), or plain anatomy (basis "anatomy": how the muscle or the exercise works, not a study result)
//   mixed   studies exist, but they do not agree
//   limited a common teaching; we found no study we could read that tests it
// Most of the studies measure muscle activity with sensors on the skin (surface EMG). That shows how hard a muscle works in one session,
// not how much it grows. A few measure growth over weeks, and the text says so when they do.
import data from "@/data/variations.json";
import { EXERCISE_BY_ID } from "./exercises";
import { SOURCES, shortCite, type SourceId } from "./methods";

export type LeverConf = "good" | "some" | "mixed" | "limited";
export type VOption = { label: string; effect?: string; ex?: string[] };
export type Lever = { id: string; part: string; title: string; summary?: string; options: VOption[]; conf: LeverConf; basis?: "anatomy"; src?: SourceId[]; note?: string };
export type Family = { id: string; name: string; members: string[]; levers: Lever[] };

export const FAMILIES = (data as unknown as { families: Family[] }).families;
export const FAMILY_BY_ID: Record<string, Family> = Object.fromEntries(FAMILIES.map((f) => [f.id, f]));

const BY_MEMBER = new Map<string, Family[]>();
for (const f of FAMILIES) for (const m of f.members) BY_MEMBER.set(m, [...(BY_MEMBER.get(m) ?? []), f]);
export const familiesOf = (id: string): Family[] => BY_MEMBER.get(id) ?? [];

/** The label and the one-line meaning shown under each lever. */
export function confWords(l: Pick<Lever, "conf" | "basis" | "src">): { label: string; text: string } {
  if (l.conf === "good") return { label: "Well supported", text: "Two or more studies point the same way." };
  if (l.conf === "mixed") return { label: "Mixed evidence", text: "Studies exist, but they do not agree." };
  if (l.conf === "some") return l.basis === "anatomy"
    ? { label: "Plain anatomy", text: "How the muscle or the exercise works, not a study result." }
    : { label: "Some evidence", text: "One study. Treat it as a lead, not a rule." };
  return { label: "Limited evidence", text: "A common teaching. We found no study we could read that tests it." };
}

const nameOf = (id: string) => EXERCISE_BY_ID[id]?.name ?? id;

/** What the exercise page shows for one exercise: its families (usually one), with the exercises named by id resolved to names and the studies to links. Plain data, safe to send to the browser. */
export function variationsFor(id: string) {
  return familiesOf(id).map((f) => ({
    id: f.id, name: f.name,
    versions: f.members.map((m) => ({ id: m, name: nameOf(m), here: m === id })),
    levers: f.levers.map((l) => {
      const w = confWords(l);
      return {
        id: l.id, part: l.part, title: l.title, summary: l.summary ?? null, note: l.note ?? null, conf: l.conf, confLabel: w.label, confText: w.text,
        options: l.options.map((o) => ({ label: o.label, effect: o.effect ?? null, ex: (o.ex ?? []).map((x) => ({ id: x, name: nameOf(x), here: x === id })), here: (o.ex ?? []).includes(id) })),
        sources: (l.src ?? []).map((s) => ({ id: s as string, label: shortCite(s), url: SOURCES[s].url })),
      };
    }),
  }));
}
export type SheetVariations = ReturnType<typeof variationsFor>;

/** How much of the library this covers, for the methods page and the checker. */
export function coverage(lifting: (id: string) => boolean, ids: string[]) {
  const all = ids.filter(lifting);
  const inFamily = all.filter((i) => BY_MEMBER.has(i));
  return { total: all.length, inFamily: inFamily.length };
}
