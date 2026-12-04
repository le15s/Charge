import { PageHeader } from "@/components/SectionHeaders";
import ExerciseImage from "@/components/ExerciseImage";
import { EXERCISE_BY_ID } from "@/lib/exercises";
import { GOAL_GUIDE, GUIDE_SOURCES } from "@/lib/goal-guide";
import { PROFILES } from "@/lib/goals";
import { SOURCES, shortCite } from "@/lib/methods";
import { requireOnboarded } from "@/lib/session";
import Link from "next/link";

export const metadata = { title: "Goals guide" };

export default async function GoalsGuide() {
  const { profile } = await requireOnboarded();
  const mine = profile.goal;
  const subCount = GOAL_GUIDE.reduce((n, g) => n + g.subs.length, 0);
  const noPlan = GOAL_GUIDE.filter((g) => g.builtFrom.length === 0).map((g) => g.title);
  return (
    <div className="space-y-10">
      <PageHeader title="Goals guide" action={<Link href="/exercises/methods" className="btn btn-outline-primary btn-sm">Training methods</Link>}>
        {GOAL_GUIDE.length} kinds of goals and {subCount} ways to train for them, with what each looks like and what Charge does for it.
      </PageHeader>

      <section aria-label="About this page" className="card space-y-3 p-5">
        <p>When you set up Charge you pick one of {Object.keys(PROFILES).length} goals: the settings that decide sets, reps and rest in your plans. People want more than that. A calisthenics athlete, a powerlifter and a runner who lifts are all training, but not for the same thing.</p>
        <p>Below, every goal says what it is, its sub-types, what a week looks like, and <strong>which of the {Object.keys(PROFILES).length} settings Charge builds it from</strong>. Where Charge does not build a plan for a goal ({noPlan.join(", ").toLowerCase()}), the page says so.</p>
        <p className="text-sm text-text-light dark:text-darkmode-text-light">General information for healthy adults, not medical advice. A line with a source restates what that source says, and the link is next to it. Where we found no source, the page does not make a claim.</p>
        <nav aria-label="On this page" className="flex flex-wrap gap-2 pt-1">
          {GOAL_GUIDE.map((g) => <a key={g.id} href={`#${g.id}`} className="chip-btn">{g.title}</a>)}
        </nav>
      </section>

      {GOAL_GUIDE.map((g) => (
        <section key={g.id} id={g.id} className="scroll-mt-24 space-y-5" aria-labelledby={`${g.id}-h`} data-testid="goal-section">
          <div>
            <h2 id={`${g.id}-h`} className="h3">{g.title}{mine === g.id ? <span className="ml-3 align-middle text-sm font-bold tracking-wide">· Your goal</span> : null}</h2>
            <p className="mt-1 text-lg font-semibold">{g.line}</p>
            <p className="mt-2 max-w-3xl text-text-light dark:text-darkmode-text-light">{g.about}</p>
          </div>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={`Example exercises for ${g.title}`}>
            {g.pictures.map((id) => (
              <li key={id} className="card flex flex-col gap-2 p-2">
                <ExerciseImage id={id} className="h-28 w-full sm:h-32" />
                <span className="text-sm font-semibold leading-snug">{EXERCISE_BY_ID[id]?.name ?? id}</span>
              </li>
            ))}
          </ul>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card space-y-3 p-5">
              <h3 className="h5">Types inside it</h3>
              <ul className="space-y-2">
                {g.subs.map((s) => <li key={s.name}><span className="font-semibold">{s.name}.</span> <span className="text-text-light dark:text-darkmode-text-light">{s.text}</span></li>)}
              </ul>
            </div>
            <div className="card space-y-3 p-5">
              <h3 className="h5">A week of it</h3>
              <ul className="list-disc space-y-1 pl-5">{g.training.map((t) => <li key={t}>{t}</li>)}</ul>
              <h3 className="h5 pt-2">What Charge does</h3>
              <p>{g.charge}</p>
              <p className="text-sm font-semibold">{g.builtFrom.length ? `Built from: ${g.builtFrom.map((b) => PROFILES[b].title).join(", ")}` : "No plan of its own"}</p>
            </div>
          </div>

          {(g.found || g.careful) && (
            <div className="card space-y-2 p-5">
              {g.found && <><h3 className="h5">What the studies found</h3><ul className="list-disc space-y-1 pl-5">{g.found.map((f) => <li key={f}>{f}</li>)}</ul></>}
              {g.careful && <p className="text-sm"><span className="font-semibold">Be careful: </span>{g.careful}</p>}
              {(g.sources?.length || g.methodSources?.length) ? (
                <p className="text-sm text-text-light dark:text-darkmode-text-light">
                  Sources:{" "}
                  {[
                    ...(g.sources ?? []).map((s) => ({ key: s, label: GUIDE_SOURCES[s].cite, url: GUIDE_SOURCES[s].url })),
                    ...(g.methodSources ?? []).map((s) => ({ key: s, label: shortCite(s), url: SOURCES[s].url })),
                  ].map((s, i) => <span key={s.key}>{i ? " · " : ""}<a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.label}</a></span>)}
                </p>
              ) : null}
            </div>
          )}

          <p><Link href={`/exercises?q=${encodeURIComponent(g.browse.q)}`} className="font-semibold underline decoration-2 underline-offset-4">{g.browse.label} →</Link></p>
        </section>
      ))}
    </div>
  );
}
