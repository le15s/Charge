import { PageHeader } from "@/components/SectionHeaders";
import { PROFILES, aimFor, goalOf, type GoalId } from "@/lib/goals";
import { EVIDENCE, METHODS, SOURCES, type Evidence, type SourceId } from "@/lib/methods";
import { EXERCISES } from "@/lib/exercises";
import { FAMILIES, coverage, confWords } from "@/lib/variations";
import { CONF_LABEL, GROUP_HEADS, HEADED_GROUPS, HEADS, headsOf, type Confidence } from "@/lib/heads";
import { muscleCheckCounts } from "@/lib/muscle-source";
import { GROUP_LABEL, type Group } from "@/lib/recovery";
import { REST_CLASS_LABEL, REST_TABLE, fmtRest, type RestClass } from "@/lib/rest";
import { requireOnboarded } from "@/lib/session";
import fixes from "@/data/muscle-fixes.json";
import checks from "@/data/muscle-checks.json";
import Link from "next/link";

export const metadata = { title: "Training methods" };

/** What the research says about each goal's numbers. Every line restates a source listed beside it. Goals with no line are our own rule of thumb. */
const GOAL_NOTES: Record<GoalId, { found: string[]; sources: SourceId[] }> = {
  muscle: {
    found: [
      "The summary of the American College of Sports Medicine (ACSM) position stand suggests loads of 1 to 12 reps over time for building muscle, with the emphasis on 6 to 12, and 1 to 2 minutes of rest between sets.",
      "A meta-analysis of 15 studies found that more weekly sets per muscle went with more muscle growth, with a small gain for each extra set. The group doing 10 or more sets a week gained the most, but the comparison between the three groups of set numbers was only a trend.",
      "A 2017 meta-analysis of low-load and high-load training found muscle growth was similar with lighter or heavier loads when sets were taken to failure, while strength gains were greater with heavier loads.",
    ],
    sources: ["acsm2009", "schoenfeld2017vol", "schoenfeld2017load"],
  },
  strength: {
    found: [
      "The summary of the American College of Sports Medicine (ACSM) position stand suggests 1 to 12 reps over time, with the emphasis on heavy loading (1 to 6 reps), and 3 to 5 minutes of rest between sets for intermediate and advanced lifters. Its main text says at least 2 to 3 minutes of rest on core lifts such as the squat and bench press.",
      "In 21 trained men over 8 weeks, resting 3 minutes between sets built more strength (squat and bench press) and more muscle at the front of the thigh than resting 1 minute.",
    ],
    sources: ["acsm2009", "schoenfeld2016rest"],
  },
  lose: { found: [], sources: [] },
  endurance: {
    found: ["The main text of the American College of Sports Medicine (ACSM) position stand suggests relatively light loads and 10 to 15 reps per set for beginners and intermediates, and 10 to 25 reps or more for advanced lifters. Its summary says light to moderate loads (40 to 60% of your maximum), more than 15 reps and rests under 90 seconds."],
    sources: ["acsm2009"],
  },
  recomp: { found: [], sources: [] },
  maintain: {
    found: ["In a study of 70 adults, everyone trained for 16 weeks. They were then assigned to stop training or to cut it to a third or a ninth of what they had done. Both reduced amounts kept the muscle growth in the young adults (20 to 35) but not in the older adults (60 to 75), who needed a higher dose. Strength gains were largely kept."],
    sources: ["bickel2011"],
  },
};

/**
 * Which part of each muscle an exercise works: what the research found, how sure Charge is, and what is Charge's own reading (src/lib/heads.ts holds the rules the code follows).
 * Every line under `found` restates a study listed in `sources` (numbers and wording as in heads.ts). Where there is no study, the note says so.
 */
const PART_NOTES: Record<Exclude<Group, "glutes" | "lower back" | "abs" | "forearms">, { found: string[]; sure: { level: Confidence; text: string }[]; note?: string; sources: SourceId[] }> = {
  chest: {
    found: ["Two studies of the bench press at different angles found that a bench at about 30° to 45° moved some of the work to the upper chest and away from the middle and lower chest. The differences were modest. In one of them, at a steep 60° the front delts worked the most."],
    sure: [{ level: "good", text: "incline and flat presses" }, { level: "limited", text: "flyes, cable crossovers, dips and push-ups: the studies tested the bench press, so Charge applies the same idea to them" }],
    sources: ["lauver2016", "rodriguez2020"],
  },
  shoulders: {
    found: [
      "In one study of 13 trained men, an overhead press took the front delt to about 33% of its maximum activity, the side delt to about 28% and the rear delt to about 11%. A lateral raise gave the side delt about the same (about 30%) and the rear delt more than the press did. A bench press and a fly hardly worked the side delt.",
      "In one study of 10 healthy people, the rear delt reached about 88% of its maximum in a prone exercise that pulls the arm back and out to the side (the side delt reached 87%). The rotator cuff, the small muscles that turn and steady the shoulder, is trained by rotation exercises, not by the deltoid heads.",
    ],
    sure: [{ level: "some", text: "overhead presses, lateral raises, rear-delt work and rotation work (one study each)" }, { level: "limited", text: "front raises, upright rows and scaption" }],
    note: "Charge counts rear-delt exercises (face pulls, reverse flyes) in your back total, because they are pulling work. Their rear-delt sets still show under the shoulders.",
    sources: ["campos2020", "reinold2004"],
  },
  triceps: {
    found: ["In a 12-week study of 21 adults, one arm was trained with triceps extensions overhead and the other with the arm by the side. The overhead arm grew more in every region of the triceps that was measured. The long head crosses the shoulder, so Charge reads this as: it works most when the arm is raised."],
    sure: [{ level: "some", text: "overhead extensions (one study)" }, { level: "limited", text: "extensions with the arm in front of the body (a guess between the two positions) and with the arm by the side" }],
    note: "All three heads extend the elbow, so splitting them into the long head and the side and inner heads is a simplification.",
    sources: ["maeo2022"],
  },
  biceps: {
    found: ["We found no study showing that an exercise trains the long head or the short head of the biceps on its own, so Charge counts them together. It separates the biceps from the brachialis and brachioradialis, the elbow flexors under and beside it. Palms-up curls work the biceps most. Hammer and reverse grips move work to those two muscles."],
    sure: [{ level: "some", text: "palms-up curls against hammer and reverse grips (plain anatomy)" }],
    sources: ["kassiano2025", "oliveira2009"],
  },
  back: {
    found: [],
    sure: [{ level: "limited", text: "all of it: Charge reads the lats, mid-back and upper traps from the exercise library's muscle labels, not from a study" }],
    note: "Rear delts are counted with the back but shown under the shoulders.",
    sources: [],
  },
  quads: {
    found: ["In a 10-week study of 22 untrained men, a leg extension done leaning back (hips more open) grew the rectus femoris more than one done sitting upright, and the outer quad about the same. The rectus femoris also crosses the hip, which is why the hip angle changes how much it works."],
    sure: [{ level: "some", text: "leg extensions (one study)" }, { level: "limited", text: "squats, lunges and presses: the knee-only vasti are thought to do most of the work, from anatomy, with little direct evidence" }],
    sources: ["larsen2025"],
  },
  hamstrings: {
    found: ["In a 12-week study of 20 adults, a seated leg curl (hip bent) grew the hamstrings more than a prone one. The short head of the biceps femoris crosses only the knee, so it has no job in a hip hinge such as a Romanian deadlift. That part is plain anatomy."],
    sure: [{ level: "some", text: "leg curls and hip hinges (one study and plain anatomy)" }],
    sources: ["maeo2021"],
  },
  calves: {
    found: ["In a study of 11 experienced people, the soleus was best targeted with the knee bent to 90°. The medial gastrocnemius was most active with the knee straight, and the soleus less so."],
    sure: [{ level: "some", text: "seated and standing calf raises (one small study)" }],
    sources: ["signorile2002"],
  },
};
const PART_COUNTS = (() => {
  const c: Record<Confidence, number> = { good: 0, some: 0, limited: 0 };
  let placed = 0;
  for (const e of EXERCISES) { const r = headsOf(e); if (r.hits.length) { placed++; c[r.conf]++; } }
  return { placed, ...c };
})();
const CONF_E: Record<Confidence, Evidence> = { good: "some", some: "early", limited: "opinion" };
/** The "ways to change an exercise" (src/data/variations.json): how many changes sit at each level of support, how much of the library is covered, and which studies they rest on. */
const VARY = (() => {
  const levers = FAMILIES.flatMap((f) => f.levers.map((l) => ({ ...l, family: f.name })));
  const n = { good: 0, study: 0, anatomy: 0, mixed: 0, limited: 0 };
  for (const l of levers) { if (l.conf === "some") n[l.basis === "anatomy" ? "anatomy" : "study"]++; else n[l.conf]++; }
  const cov = coverage((id) => { const e = EXERCISES.find((x) => x.id === id); return !!e && (e.category === "strength" || e.category === "powerlifting"); }, EXERCISES.map((e) => e.id));
  const sources = [...new Set(levers.flatMap((l) => l.src ?? []))] as SourceId[];
  return { levers, n, cov, sources };
})();
const VARY_E = { good: "some", study: "early", anatomy: "early", mixed: "mixed", limited: "opinion" } as const satisfies Record<string, Evidence>;
function ConfBadge({ c }: { c: Confidence }) {
  return <span className="ev" data-e={CONF_E[c]} title={CONF_LABEL[c].text}>{CONF_LABEL[c].label}</span>;
}
const REST_EXAMPLES: Record<RestClass, string> = {
  heavy: "barbell squat, bench press, deadlift, Romanian deadlift, leg press, barbell row, barbell shoulder press",
  compound: "dumbbell bench press, pull-ups, lat pulldown, push-ups, bodyweight squat",
  isolation: "dumbbell flyes, leg extensions, leg curls, shrugs",
  small: "curls, triceps pushdown, lateral raise, calf raises, crunches, planks",
  power: "clean and jerk, box jumps",
};

const span = (b: [number, number], unit = "") => (b[0] === b[1] ? `${b[0]}${unit}` : `${b[0]} to ${b[1]}${unit}`);

function Badge({ e }: { e: Evidence }) {
  return <span className="ev" data-e={e} title={EVIDENCE[e].text}>{EVIDENCE[e].label}</span>;
}

function SourceList({ ids }: { ids: SourceId[] }) {
  return (
    <ol className="list-decimal space-y-1.5 pl-5 text-sm">
      {ids.map((id) => {
        const s = SOURCES[id] as { cite: string; url: string; viaArticle?: boolean };
        return (
          <li key={id}>
            {s.cite} <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">Open the source<span className="sr-only"> (opens in a new tab)</span></a>
            {s.viaArticle && <span> (We read a magazine summary of this study, not the paper.)</span>}
          </li>
        );
      })}
    </ol>
  );
}

export default async function Methods() {
  const { profile } = await requireOnboarded();
  const mine = goalOf(profile.goal);
  const goals = Object.values(PROFILES);
  return (
    <div className="space-y-12">
      <PageHeader title="Methods">Supersets, drop sets, rep ranges and more: what each one is, how to do it, and what researchers actually found.</PageHeader>

      <section aria-label="About this page" className="card space-y-4 p-5">
        <p>These are general guidelines for healthy adults, not medical advice. If you have pain or an injury, ask a doctor or physiotherapist before you try something new.</p>
        <p>Every line under &ldquo;What the studies found&rdquo; restates a published study, and the link is next to it so you can read it yourself. Where the research is thin, mixed, or only expert opinion, the label says so.</p>
        <ul className="grid gap-2 sm:grid-cols-2" aria-label="What the labels mean">
          {(Object.keys(EVIDENCE) as Evidence[]).map((e) => <li key={e} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"><Badge e={e} /><span>{EVIDENCE[e].text}</span></li>)}
        </ul>
        <nav aria-label="On this page" className="flex flex-wrap gap-2 pt-1">
          <a href="#goals" className="chip-btn">Goals</a>
          <a href="#muscles" className="chip-btn">Counting muscle work</a>
          <a href="#muscle-parts" className="chip-btn">Parts of a muscle</a>
          <a href="#variations" className="chip-btn">Ways to change an exercise</a>
          <a href="#rest" className="chip-btn">Rest between sets</a>
          {METHODS.map((m) => <a key={m.id} href={`#${m.id}`} className="chip-btn">{m.name}</a>)}
        </nav>
      </section>

      <section id="goals" className="scroll-mt-24 space-y-5" aria-labelledby="goals-h">
        <div>
          <h2 id="goals-h" className="h3">What each goal asks for</h2>
          <p className="mt-1 max-w-3xl text-text-light dark:text-darkmode-text-light">Charge builds workouts and checks them against these ranges. They are rules of thumb built from the sources on each card, not the result of one study.</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          {goals.map((g) => {
            const big = aimFor(g.id, true);
            const small = aimFor(g.id, false);
            const note = GOAL_NOTES[g.id];
            return (
              <article key={g.id} className="card flex flex-col gap-3 p-5" data-testid={`goal-${g.id}`} data-mine={g.id === mine ? "true" : undefined}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="h5 m-0">{g.title}</h3>
                  {g.id === mine && <span className="ev" data-e="mine">Your goal</span>}
                </div>
                <p>{g.summary}</p>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  <li><b>Big lifts:</b> {span(big.reps)} reps, {span(big.rest)} seconds of rest.</li>
                  <li><b>Other exercises:</b> {span(small.reps)} reps, {span(small.rest)} seconds of rest.</li>
                  <li><b>Hard sets per muscle per week:</b> {span(g.weeklySets)}.</li>
                </ul>
                {note.found.length > 0 ? (
                  <details className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3">
                    <summary className="cursor-pointer font-semibold">What the studies found</summary>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">{note.found.map((t, i) => <li key={i}>{t}</li>)}</ul>
                    <h4 className="h6 mb-1 mt-3">Sources</h4>
                    <SourceList ids={note.sources} />
                  </details>
                ) : (
                  <p className="text-sm text-text-light dark:text-darkmode-text-light">These numbers are our rule of thumb. We have not tied them to a single study.</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section id="muscles" className="scroll-mt-24 space-y-4" aria-labelledby="muscles-h" data-testid="muscles-section">
        <div>
          <h2 id="muscles-h" className="h3">How Charge counts muscle work</h2>
          <p className="mt-1 max-w-3xl text-text-light dark:text-darkmode-text-light">The &ldquo;Muscle balance&rdquo; panel in your workouts, and &ldquo;Your muscles this week&rdquo; on Home, add up hard sets for each muscle. Here is exactly how, and which parts come from research and which are Charge&apos;s own rules of thumb.</p>
        </div>
        <div className="card max-w-4xl space-y-4 p-5">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold">A hard set</dt><dd className="m-0">Every working set counts as one. In a plan that is every set you planned. On Home it is every set you finished. Warm-up sets and skipped sets do not count.</dd></div>
            <div><dt className="font-semibold">Main target and also works</dt><dd className="m-0">Each exercise in the library lists the muscles it is built for and the ones it also works. A set counts as 1 for each muscle it is built for and one fifth of a set for each muscle that also works. The fifth is Charge&apos;s own convention: studies and coaches count helper work in different ways, so it is a judgement call.</dd></div>
            <div><dt className="font-semibold">The weekly range</dt><dd className="m-0">Each goal has a range of hard sets per muscle per week (see the cards above): {goals.map((g) => `${g.title.toLowerCase()} ${span(g.weeklySets)}`).join(", ")}. They are rules of thumb. The one study behind the muscle-growth range is a meta-analysis of 15 studies: more weekly sets per muscle went with more growth, and the group doing 10 or more sets a week gained the most, but the comparison between the three groups of set numbers was only a trend. We have not tied the other goals&apos; ranges to a study.</dd></div>
            <div><dt className="font-semibold">One workout</dt><dd className="m-0">In a single workout, a muscle is marked &ldquo;high&rdquo; above 10 sets for it and &ldquo;overworked&rdquo; above 14 (for the back, which is several muscles, 14 and 20). These limits are Charge&apos;s own rule of thumb to stop one workout piling onto one muscle. No study sets them.</dd></div>
            <div><dt className="font-semibold">Recovery</dt><dd className="m-0">After a hard workout Charge assumes big muscles need about 48 hours before they work hard again, biceps and triceps about 36, and calves, abs and forearms about 24. Another rule of thumb: some people recover faster, some slower, and it depends on sleep, food and how hard you trained.</dd></div>
            <div><dt className="font-semibold">Sets per week</dt><dd className="m-0">Charge works out sets per week from your pace: the days per week in your profile if you set them, otherwise the workouts you finished in the last 4 weeks divided by 4 (it needs at least 4). Until then it shows one pass through your workouts, which is about a week if you do each one once.</dd></div>
          </dl>
          <div className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3 text-sm"><b>What it cannot see.</b> Charge only knows what your plan and your log say. It cannot see your effort, your form, how close to failure you stop, or how well you sleep. Treat the panel as a prompt to think about your week, not a verdict.</div>
          <details className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3">
            <summary className="cursor-pointer font-semibold">Source for the weekly range</summary>
            <div className="mt-2"><SourceList ids={["schoenfeld2017vol"]} /></div>
          </details>
          {(() => {
            const n = muscleCheckCounts(), fx = fixes as Record<string, { primary: string[]; secondary: string[]; was: { primary: string[]; secondary: string[] }; why: string }>;
            const named = (checks as { id: string; name: string; result: string; viaVariant?: boolean; nasm: { title: string; url: string } }[]).filter((c) => c.result === "adjusted" && !c.viaVariant);
            const variants = (checks as { name: string; viaVariant?: boolean }[]).filter((c) => c.viaVariant).map((c) => c.name);
            return (
              <details className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3" data-testid="muscle-audit">
                <summary className="cursor-pointer font-semibold">Where the muscle tags come from, and what was checked</summary>
                <div className="mt-2 space-y-3 text-sm">
                  <p>The main and helper muscles of the {EXERCISES.length} exercises come from the open exercise library free-exercise-db. They were <b>not all checked</b>. Charge compared the {n.total - variants.length} exercises that have a matching page in the NASM exercise library (nasm.org) with the library&rsquo;s tags: {n.consistent} name the same main muscles, {n.convention} differ only in which muscle is called &ldquo;main&rdquo; and which &ldquo;helper&rdquo;, and {named.length} were wrong enough to correct. The same fixes were applied to {variants.length} variants of the same movement ({variants.join(", ")}). The other exercises have not been checked against a second source.</p>
                  <p><b>Kept on purpose.</b> NASM often lists more muscles as main movers than the library does (the triceps in presses and push-ups, the glutes in squats, leg presses and Romanian deadlifts). Charge keeps the library&rsquo;s tags and counts those muscles as helpers (a fifth of a set), the same way for every exercise. That is a counting choice, not a claim that those muscles do little.</p>
                  <div>
                    <p className="font-semibold">Corrected using NASM</p>
                    <ul className="mt-1 list-disc space-y-1.5 pl-5">
                      {named.map((c) => (
                        <li key={c.id}><b>{c.name}</b>: main muscles were {fx[c.id].was.primary.join(", ")}, now {fx[c.id].primary.join(", ")}. {fx[c.id].why.split(" Applied to")[0]} <a href={c.nasm.url} target="_blank" rel="noopener noreferrer" className="underline">NASM: {c.nasm.title}</a></li>
                      ))}
                    </ul>
                  </div>
                  <p>Not used: ExRx.net asks automated readers to stay out, and the NASM page for Bench Dips lists the muscles of a deadlift (a copy error on their page), so it was left out. A published page is not a measurement: NASM&rsquo;s lists are a certification body&rsquo;s classification, and other sources can differ.</p>
                </div>
              </details>
            );
          })()}
        </div>
      </section>

      <section id="muscle-parts" className="scroll-mt-24 space-y-4" aria-labelledby="parts-h" data-testid="parts-section">
        <div>
          <h2 id="parts-h" className="h3">Which part of a muscle</h2>
          <p className="mt-1 max-w-3xl text-text-light dark:text-darkmode-text-light">A bench press and an incline press are both &ldquo;chest&rdquo; exercises, but they do not load the chest the same way. Charge looks at the part of the muscle each exercise works, for {HEADED_GROUPS.length} muscles ({Object.keys(HEADS).length} parts in all). You see it on the exercise sheet, in Muscle balance, in swap suggestions and in the tips.</p>
        </div>
        <div className="card max-w-4xl space-y-4 p-5">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold">Main and partly</dt><dd className="m-0">Each exercise lists the parts it is built for (main) and the parts that only help (partly). In Muscle balance a set counts 1 for every part its exercise is built for, so an exercise that works two parts adds to both. Sets that only work a part partly are shown next to it as &ldquo;+N partly&rdquo; and are never added into the main number.</dd></div>
            <div><dt className="font-semibold">When no part is named</dt><dd className="m-0">Stretches, cardio, jumps, Olympic lifts, strongman events, timed holds and some other moves get no part. Their sets still count for the whole muscle, as before. Glutes, abs, lower back and forearms are not split into parts at all.</dd></div>
            <div><dt className="font-semibold">When Charge gives a tip</dt><dd className="m-0">A tip such as &ldquo;nothing in your plan is built for the upper chest&rdquo; shows up only when the muscle already gets 6 or more hard sets (9 for the shoulders, which have three parts), no exercise in the plan is built for that part, and there is an exercise you could add with your equipment. Only 9 of the {Object.keys(HEADS).length} parts get tips, and there are never more than two at once. Part advice is always a tip, never a warning. The 6, the 9 and the two are Charge&apos;s own rule of thumb, not research numbers.</dd></div>
            <div><dt className="font-semibold">Swaps</dt><dd className="m-0">When you swap an exercise, Charge ranks the ones that keep the same main parts higher, and says so when a swap moves the work to another part (from the upper chest to the middle chest, for example).</dd></div>
          </dl>
          <div className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3 text-sm" data-testid="parts-sure">
            <p><b>How sure is Charge?</b> Every part comes with a label:</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-3">
              {(["good", "some", "limited"] as Confidence[]).map((c) => <li key={c} className="space-y-1"><ConfBadge c={c} /><span className="block">{CONF_LABEL[c].text}</span><span className="block font-semibold">{PART_COUNTS[c]} exercises</span></li>)}
            </ul>
            <p className="mt-2">Of the {EXERCISES.length} exercises in the library, {PART_COUNTS.placed} have a part. The other {EXERCISES.length - PART_COUNTS.placed} count for the whole muscle. Most parts rest on one study or on anatomy, and many on a common teaching, so read them as a way to plan, not as a measurement.</p>
          </div>
          <div className="space-y-3">
            {HEADED_GROUPS.map((g) => {
              const n = PART_NOTES[g as keyof typeof PART_NOTES];
              const keys = GROUP_HEADS[g] ?? [];
              return (
                <details key={g} className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3" data-testid={`parts-${g}`}>
                  <summary className="cursor-pointer font-semibold">{GROUP_LABEL[g]}: {keys.map((k) => HEADS[k].label.toLowerCase()).join(", ")}</summary>
                  <div className="mt-2 space-y-3 text-sm">
                    <dl className="space-y-1.5">{keys.map((k) => <div key={k}><dt className="inline font-semibold">{HEADS[k].label}.</dt> <dd className="m-0 inline">{HEADS[k].where}</dd></div>)}</dl>
                    {n.found.length > 0 && <div><p className="font-semibold">What the studies found</p><ul className="mt-1 list-disc space-y-1.5 pl-5">{n.found.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
                    <div><p className="font-semibold">How sure</p><ul className="mt-1 space-y-1.5">{n.sure.map((x, i) => <li key={i} className="flex flex-wrap items-baseline gap-x-2"><ConfBadge c={x.level} /><span>{x.text}</span></li>)}</ul></div>
                    {n.note && <p>{n.note}</p>}
                    {n.sources.length > 0 && <div><p className="mb-1 font-semibold">Sources</p><SourceList ids={n.sources} /></div>}
                  </div>
                </details>
              );
            })}
          </div>
          <div className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3 text-sm"><b>What it cannot tell you.</b> Most of this research measures how active a muscle is during one session (surface EMG), which is not the same as how much it grows. Only the triceps, hamstring and leg-extension studies above measured growth, over 10 to 12 weeks. The ones that report their size had 10 to 22 people, and the differences between exercises were usually modest. Muscles do not have clean borders: every exercise works the whole muscle to some degree. Splitting a muscle into parts is a way to plan your week, not a map of what will grow.</div>
        </div>
      </section>

      <section id="variations" className="scroll-mt-24 space-y-4" aria-labelledby="vary-h" data-testid="variations-section">
        <div>
          <h2 id="vary-h" className="h3">Ways to change an exercise</h2>
          <p className="mt-1 max-w-3xl text-text-light dark:text-darkmode-text-light">Where your hands, feet, arms and body go changes what an exercise does. The exercise sheet lists the changes that matter for the lift you opened (grip width, stance, bench angle, which way your palms face and so on) and the versions of that lift in the library. There are {FAMILIES.length} families, with {VARY.levers.length} changes in all. {VARY.cov.inFamily} of the {VARY.cov.total} lifting exercises in the library are in a family. The other {VARY.cov.total - VARY.cov.inFamily} are not covered yet, so no section shows for them.</p>
        </div>
        <div className="card max-w-4xl space-y-4 p-5">
          <div className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3 text-sm" data-testid="variations-sure">
            <p><b>How sure is Charge?</b> Every change comes with a label:</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {([["good", { conf: "good" }], ["study", { conf: "some" }], ["anatomy", { conf: "some", basis: "anatomy" }], ["mixed", { conf: "mixed" }], ["limited", { conf: "limited" }]] as const).map(([k, l]) => {
                const w = confWords(l as Parameters<typeof confWords>[0]);
                return <li key={k} className="space-y-1"><span className="ev" data-e={VARY_E[k]} title={w.text}>{w.label}</span><span className="block">{w.text}</span><span className="block font-semibold">{VARY.n[k]} changes</span></li>;
              })}
            </ul>
            <p className="mt-2">Most of the changes are a common teaching or plain anatomy. Only {VARY.n.good + VARY.n.study + VARY.n.mixed} rest on studies, and those studies are small: usually 8 to 40 people (one had 63), and several had only men. Read this as a way to choose between versions, not as a ranking.</p>
          </div>
          <details className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3" data-testid="variations-list">
            <summary className="cursor-pointer font-semibold">All {VARY.levers.length} changes, by family</summary>
            <div className="mt-2 space-y-3 text-sm">
              {FAMILIES.map((f) => (
                <div key={f.id}>
                  <p className="font-semibold">{f.name} <span className="font-normal text-text-light dark:text-darkmode-text-light">({f.members.length} exercises)</span></p>
                  <ul className="mt-1 space-y-1">{f.levers.map((l) => <li key={l.id} className="flex flex-wrap items-baseline gap-x-2"><span className="ev" data-e={VARY_E[l.conf === "some" ? (l.basis === "anatomy" ? "anatomy" : "study") : l.conf]}>{confWords(l).label}</span><span>{l.part}: {l.title}</span></li>)}</ul>
                </div>
              ))}
            </div>
          </details>
          <div className="space-y-1.5 text-sm"><p className="font-semibold">Studies behind the changes</p><SourceList ids={VARY.sources} /></div>
          <div className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3 text-sm"><b>What it cannot tell you.</b> Most of these studies put sensors on the skin to see how active a muscle is in one session (surface EMG), which is not the same as how much it grows. Six of them measured growth over 8 to 12 weeks (hip thrust against squat, the arm position in a curl, dumbbell against cable lateral raises, the triceps, the hamstrings and the leg extension). The push-up study measured the force pushed into the ground. The sensors sit on one spot of a muscle and they are most reliable for the big surface muscles. A change that shows up in one study of a dozen people may not show up in yours. Where we found no study we could read, we say so and give the usual teaching instead. Some other studies exist that we could not open. That is why a lot of changes say &ldquo;limited evidence&rdquo;, not &ldquo;does not work&rdquo;.</div>
        </div>
      </section>

      <section id="rest" className="scroll-mt-24 space-y-4" aria-labelledby="rest-h" data-testid="rest-section">
        <div>
          <h2 id="rest-h" className="h3">Rest between sets</h2>
          <p className="mt-1 max-w-3xl text-text-light dark:text-darkmode-text-light">Charge picks the rest for each exercise from two things: what kind of exercise it is and your goal. A heavy squat gets a longer rest than a cable curl, in every goal, wherever it sits in the workout.</p>
        </div>
        <div className="card max-w-4xl space-y-4 p-5">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Rest times table (scrolls sideways on a small screen)">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm [&_td]:border-t [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2 [&_tbody_th]:border-t [&_tbody_th]:border-border dark:[&_td]:border-darkmode-border dark:[&_tbody_th]:border-darkmode-border" data-testid="rest-table">
              <caption className="sr-only">Suggested rest between sets in minutes and seconds, by kind of exercise and goal</caption>
              <thead>
                <tr>
                  <th scope="col">Kind of exercise</th>
                  {goals.map((g) => <th key={g.id} scope="col" className={g.id === mine ? "font-extrabold" : undefined}>{g.title}{g.id === mine && <span className="sr-only"> (your goal)</span>}</th>)}
                </tr>
              </thead>
              <tbody>
                {(["heavy", "compound", "isolation", "small", "power"] as RestClass[]).map((c) => (
                  <tr key={c}>
                    <th scope="row" className="font-semibold">{REST_CLASS_LABEL[c]}<span className="block text-xs font-normal text-text-light dark:text-darkmode-text-light">{REST_EXAMPLES[c]}</span></th>
                    {goals.map((g) => <td key={g.id} className={`tabular-nums ${g.id === mine ? "font-extrabold" : ""}`}>{fmtRest(REST_TABLE[g.id][c])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold">Where it shows up</dt><dd className="m-0">On every exercise sheet (&ldquo;Suggested rest&rdquo;), under the rest timer in a workout (with a &ldquo;Use it&rdquo; button), next to each exercise in the workout editor (with one button for the whole workout), and as the starting rest of every exercise Charge adds or swaps in.</dd></div>
            <div><dt className="font-semibold">A rest you set</dt><dd className="m-0">Charge does not change a rest you set yourself, except when you accept a swap suggestion for a different kind of exercise: that comes with its own suggested rest.</dd></div>
            <div><dt className="font-semibold">Supersets</dt><dd className="m-0">Inside a superset only the last exercise has a rest, the one after the group. Charge suggests the longest of the rests its exercises would get on their own, because the hardest lift in the group decides how long you need. That is Charge&apos;s own rule: no study sets it.</dd></div>
            <div><dt className="font-semibold">Older workouts</dt><dd className="m-0">Exercises saved without a rest get the suggested one when you start the workout. The &ldquo;Backup rest&rdquo; in Settings is only used for an exercise that has none.</dd></div>
          </dl>
          <details className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3" data-testid="rest-studies">
            <summary className="cursor-pointer font-semibold">What the studies found</summary>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
              <li>The American College of Sports Medicine (ACSM) position stand: its main text says at least 2 to 3 minutes of rest on heavy core lifts such as the squat and bench press, and 1 to 2 minutes on assistance exercises. Its summary suggests 1 to 2 minutes for building muscle, 3 to 5 minutes for strength in intermediate and advanced lifters, and rests under 90 seconds for endurance.</li>
              <li>A review of what sets the length of the rest says it depends on the goal and the load: 3 to 5 minutes for heavy strength work, and at least 3 minutes for repeated maximal explosive lifts.</li>
              <li>In 21 trained men over 8 weeks, resting 3 minutes between sets built more strength (squat and bench press) and more muscle at the front of the thigh than resting 1 minute.</li>
              <li>A meta-analysis of 9 studies found that resting longer than about 60 seconds gave a small advantage for muscle size, and past about 90 seconds no clear extra advantage.</li>
            </ul>
            <p className="mb-1 mt-3 font-semibold">Sources</p>
            <SourceList ids={["acsm2009", "willardson2006", "schoenfeld2016rest", "singer2024"]} />
          </details>
          <div className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3 text-sm"><b>What it cannot tell you.</b> The studies compare rest lengths between groups of people. They do not say what is best for you. The numbers in the table are Charge&apos;s own choices inside those ranges, and each one sits inside the range that Charge&apos;s workout check accepts for that goal. If you are still out of breath, or your reps drop from set to set, rest longer. If your reps stay the same with less rest, you can shorten it. For repeated maximal jumps or Olympic lifts the review above says at least 3 minutes, which is longer than Charge suggests for every goal except strength, so add rest if you slow down.</div>
        </div>
      </section>

      <section id="methods" className="space-y-5" aria-labelledby="methods-h">
        <h2 id="methods-h" className="h3">The methods</h2>
        <div className="grid gap-5 lg:grid-cols-2">
          {METHODS.map((m) => (
            <article key={m.id} id={m.id} className="card scroll-mt-24 flex flex-col gap-3 p-5" data-testid={`method-${m.id}`}>
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="h5 m-0">{m.name}</h3>
                  <Badge e={m.evidence} />
                </div>
                <p className="mt-1 text-sm text-text-light dark:text-darkmode-text-light">{m.tag}</p>
              </div>
              <p>{m.what}</p>
              <div>
                <h4 className="h6 mb-1">How to do it</h4>
                <ol className="list-decimal space-y-1 pl-5 text-sm">{m.how.map((t, i) => <li key={i}>{t}</li>)}</ol>
              </div>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="font-semibold">Good for</dt><dd className="m-0">{m.use}</dd></div>
                <div><dt className="font-semibold">Watch out</dt><dd className="m-0">{m.watch}</dd></div>
              </dl>
              {m.inApp && <p className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3 text-sm"><b>In Charge:</b> {m.inApp}</p>}
              {m.findings.length > 0 && (
                <details className="rounded-xl bg-[color:var(--sk-light)] px-4 py-3">
                  <summary className="cursor-pointer font-semibold">What the studies found</summary>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">{m.findings.map((t, i) => <li key={i}>{t}</li>)}</ul>
                  <h4 className="h6 mb-1 mt-3">Sources</h4>
                  <SourceList ids={m.sources} />
                </details>
              )}
            </article>
          ))}
        </div>
      </section>

      <p className="text-sm text-text-light dark:text-darkmode-text-light">
        Want to try one? Open <Link href="/workouts" className="underline">your workouts</Link>, or tap any exercise in the <Link href="/exercises" className="underline">library</Link> to see which methods suit it.
      </p>
    </div>
  );
}
