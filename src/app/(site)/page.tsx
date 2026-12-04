import SeoMeta from "@/partials/SeoMeta";
import { GOAL_GUIDE } from "@/lib/goal-guide";
import Link from "next/link";

type Feature = { title: string; text: string; example: { label: string; lines: string[] } };

/** What the app does, each with one real-looking example. Kept to the main things; the app itself has the rest. */
const features: Feature[] = [
  {
    title: "A plan for your goal",
    text: "Tell Charge what you want and how many days you can train. It proposes workouts, with sets, reps and rest that fit the goal. Change anything you like.",
    example: { label: "Build muscle · 4 days", lines: ["Upper A: bench press, row, shoulder press, curls", "Lower A: squat, Romanian deadlift, leg press, calves", "Rest 2 min on big lifts, 1 min on small ones"] },
  },
  {
    title: "Log every set",
    text: "Weight, reps and rest in a few taps. Tick a set with nothing typed and it copies the one before. Do one arm or one leg at a time? Each side gets its own numbers.",
    example: { label: "Incline press", lines: ["Set 1   60 kg × 8   ✓", "Set 2   60 kg × 8   ✓", "Set 3   60 kg × 7   ✓   New record"] },
  },
  {
    title: "Switch equipment mid-workout",
    text: "No free barbell? Swipe the exercise over to the dumbbell version, for the sets that are left or for a single set. Both are logged and counted.",
    example: { label: "Incline bench", lines: ["Barbell · 1 set   |   Dumbbell · 2 sets", "Swipe sideways to switch", "Tap ⋯ on a set to move only that set"] },
  },
  {
    title: "900+ exercises, found fast",
    text: "Photos, steps and tips for every move. Search the way you talk, pick a muscle on the body map, and see the one-arm, one-leg and other-grip versions of each.",
    example: { label: "Search: incline dumbbells", lines: ["Incline Dumbbell Press", "One-Arm Incline Dumbbell Press", "Incline Dumbbell Curl"] },
  },
  {
    title: "Watch yourself improve",
    text: "Personal records, a calendar with your streak, weekly totals and body weight, so you can see what is working.",
    example: { label: "This week", lines: ["4 workouts · 36 sets · 11,400 kg lifted", "3 new records", "Streak: 6 weeks in a row"] },
  },
  {
    title: "Food, stock and more",
    text: "Log meals against your calories and protein. Keep track of the bars and powder in your cupboard. Find gyms near you, and share a workout with a friend.",
    example: { label: "Today", lines: ["1,850 of 2,400 kcal", "Protein 128 of 150 g", "Whey: about 9 days left"] },
  },
];

/** The public front page. */
export default function Home() {
  return (
    <>
      <SeoMeta />
      <section className="section pb-10">
        <div className="container">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-text-light dark:text-darkmode-text-light">Workout, food and stock tracker</p>
          <h1 className="max-w-3xl text-[2.6rem] leading-[1.05] sm:text-6xl">Plan your workouts. Log every set. See your progress.</h1>
          <p className="mt-6 max-w-xl text-lg">Free and simple. Pick a goal, get a plan, and track your training and your food from your phone or your computer.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="btn btn-primary !px-7 !py-3">Get started</Link>
            <Link href="/login" className="btn btn-outline-primary !px-7 !py-3">Log in</Link>
          </div>
        </div>
      </section>

      <section className="pb-14" aria-labelledby="what-h" data-testid="home-features">
        <div className="container">
          <h2 id="what-h" className="h3 mb-6">What you can do</h2>
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li key={f.title} className="card flex flex-col gap-4 p-5" data-testid="home-feature">
                <div>
                  <h3 className="h5 mb-2">{f.title}</h3>
                  <p>{f.text}</p>
                </div>
                <div className="mt-auto border border-border p-3 text-sm dark:border-darkmode-border" aria-label={`Example: ${f.example.label}`}>
                  <p className="mb-0.5 text-xs font-bold uppercase tracking-[0.12em]">Example</p>
                  <p className="mb-1 font-semibold">{f.example.label}</p>
                  <ul className="space-y-0.5 text-text-light dark:text-darkmode-text-light">{f.example.lines.map((l) => <li key={l}>{l}</li>)}</ul>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="pb-14" aria-labelledby="goals-h" data-testid="home-goals">
        <div className="container">
          <h2 id="goals-h" className="h3 mb-2">Whatever you are training for</h2>
          <p className="mb-5 max-w-2xl">Muscle, strength, fat loss, calisthenics, mobility, speed, sport. Each goal has its own types and a guide to what training for it looks like.</p>
          <ul className="flex flex-wrap gap-2">
            {GOAL_GUIDE.map((g) => <li key={g.id} className="chip-btn">{g.title}</li>)}
          </ul>
        </div>
      </section>

      <section className="pb-20" aria-labelledby="start-h">
        <div className="container border-t border-border pt-10 dark:border-darkmode-border">
          <h2 id="start-h" className="h3 mb-2">Start in a minute</h2>
          <p className="mb-6 max-w-xl">Make a free account, answer a few questions about you and your goal, and your first plan is ready.</p>
          <Link href="/signup" className="btn btn-primary !px-7 !py-3">Create a free account</Link>
        </div>
      </section>
    </>
  );
}
