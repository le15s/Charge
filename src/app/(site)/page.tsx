import SeoMeta from "@/partials/SeoMeta";
import Link from "next/link";

const points = [
  { title: "Workouts", text: "Build a routine or let Charge propose one for your goal. Log weight, reps and rest, and swap any exercise you don't like." },
  { title: "Food", text: "Log what you eat and see your calories and macros against today's goal." },
  { title: "Progress", text: "Your history, personal records, body weight and measurements in one place." },
];

/** The public front page: what it is, two buttons, three lines. Nothing else. */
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

      <section className="pb-20">
        <div className="container">
          <ul className="grid border-t border-border md:grid-cols-3 dark:border-darkmode-border">
            {points.map((p, i) => (
              <li key={p.title} className={`border-b border-border py-6 md:border-b-0 md:py-8 dark:border-darkmode-border ${i > 0 ? "md:border-l md:pl-8" : ""} ${i < points.length - 1 ? "md:pr-8" : ""}`}>
                <h2 className="h5 mb-2">{p.title}</h2>
                <p>{p.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
