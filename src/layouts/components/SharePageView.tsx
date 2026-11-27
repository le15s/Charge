"use client";

import { clearReports, deleteShare, rateShare, reportShare, saveShared } from "@/app/actions/share";
import { KIND_NOUN, sharePath, type ShareInfo } from "@/lib/share-ui";
import { addDaysTo, isoDay, mondayOf, weekLabel } from "@/lib/week";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { KindChip, RatingLine, StarPicker } from "./ShareBits";
import ShareLinks from "./ShareLinks";
import ShareManage from "./ShareManage";

export type SharePageProps = {
  info: ShareInfo; author: string; authorStats: { avg: number | null; ratings: number; items: number };
  avg: number | null; count: number; saves: number;
  /** guest = not signed in, setup = signed in but not finished setting up, member = ready */
  viewer: "guest" | "setup" | "member"; own: boolean; admin: boolean;
  stars: number | null; saved: boolean; workouts: number; origin: string; children: ReactNode;
};

const box = "mt-8 border-t border-border pt-6 dark:border-darkmode-border";
const muted = "text-text-light dark:text-darkmode-text-light";

/** The share page: who made it, its rating, what you can do with it (save a copy, rate, report, pass it on, or manage it if it is yours), then the contents. */
export default function SharePageView(p: SharePageProps) {
  const router = useRouter();
  const [info, setInfo] = useState(p.info);
  const [rating, setRating] = useState({ avg: p.avg, count: p.count, mine: p.stars });
  const [rateMsg, setRateMsg] = useState("");
  const [saveSt, setSaveSt] = useState<"idle" | "saving" | "done">("idle");
  const [saveMsg, setSaveMsg] = useState("");
  const [saveErr, setSaveErr] = useState("");
  const [asRotation, setAsRotation] = useState(false);
  const [weeks, setWeeks] = useState<{ start: string; label: string; name: string }[]>([]);
  const [week, setWeek] = useState(0);
  const [reported, setReported] = useState(false);
  const [adminAsk, setAdminAsk] = useState(false);
  const [adminErr, setAdminErr] = useState("");
  const url = `${p.origin}${sharePath(info.id)}`;
  const next = encodeURIComponent(sharePath(info.id));

  // week names depend on the person's own clock, so they are made in the browser
  useEffect(() => {
    const m = mondayOf(new Date());
    setWeeks([{ start: isoDay(m), label: weekLabel(m), name: "This week" }, { start: isoDay(addDaysTo(m, 7)), label: weekLabel(addDaysTo(m, 7)), name: "Next week" }]);
  }, []);

  async function rate(n: number) {
    setRateMsg("");
    const r = await rateShare(info.id, n).catch(() => null);
    if (!r || !r.ok) { setRateMsg(r && !r.ok ? r.error : "Couldn't save your rating. Try again."); return; }
    setRating({ avg: r.avg, count: r.count, mine: r.mine }); setRateMsg(`Thanks! You gave it ${r.mine} ${r.mine === 1 ? "star" : "stars"}.`);
  }
  async function save() {
    setSaveSt("saving"); setSaveErr(""); setSaveMsg("");
    const w = weeks[week];
    const r = await saveShared(info.id, info.kind === "meals" ? { weekStart: w?.start } : { asRotation }).catch(() => null);
    if (!r || !r.ok) { setSaveSt("idle"); setSaveErr(r && !r.ok ? r.error : "Couldn't save it. Check your connection and try again."); return; }
    setSaveSt("done");
    setSaveMsg(info.kind === "meals"
      ? (r.saved ? `Added ${r.saved} ${r.saved === 1 ? "meal" : "meals"} to your meal planner for ${w?.label}.` : `Nothing new to add: those meals are already planned for ${w?.label}.`)
      : `Saved ${r.saved} ${r.saved === 1 ? "workout" : "workouts"} to My workouts${info.kind === "plan" && asRotation ? ", and set them as your rotation" : ""}.`);
  }
  async function report() {
    const r = await reportShare(info.id).catch(() => null);
    if (r && r.ok) setReported(true);
  }
  async function adminClear() {
    setAdminErr("");
    const r = await clearReports(info.id).catch(() => null);
    if (!r || !r.ok) { setAdminErr(r && !r.ok ? r.error : "Couldn't clear the reports."); return; }
    setInfo({ ...info, hidden: false });
  }
  async function adminDelete() {
    setAdminErr("");
    const r = await deleteShare(info.id).catch(() => null);
    if (!r || !r.ok) { setAdminErr(r && !r.ok ? r.error : "Couldn't delete it."); return; }
    router.replace("/community/hub");
  }

  const canRate = p.viewer === "member" && !p.own && info.published && !info.hidden;
  const hasStats = p.authorStats.ratings > 0 && p.authorStats.avg != null;

  return (
    <article className="card mx-auto max-w-3xl p-5 sm:p-8">
      <header>
        <KindChip kind={info.kind} />
        <h1 className="h2 mt-3 break-words">{info.title}</h1>
        <p className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm ${muted}`}>
          <span>by <b className="text-text-dark dark:text-darkmode-text-dark">@{p.author}</b></span>
          <RatingLine avg={rating.avg} count={rating.count} />
          <span>{p.saves} {p.saves === 1 ? "save" : "saves"}</span>
        </p>
        {hasStats && <p className={`mt-1 text-sm ${muted}`}>@{p.author}&apos;s average over everything they published: <RatingLine avg={p.authorStats.avg} count={p.authorStats.ratings} /> on {p.authorStats.items} {p.authorStats.items === 1 ? "item" : "items"}.</p>}
        {info.note && <p className="mt-4 rounded-xl border-l-4 border-primary bg-light px-4 py-3 italic text-text-dark dark:border-darkmode-primary dark:bg-darkmode-light dark:text-darkmode-text-dark">{info.note}</p>}
        <p className={`mt-4 text-sm font-semibold ${muted}`}>{info.line}</p>
      </header>

      <section aria-labelledby="inside-h" className={box}>
        <h2 id="inside-h" className="h5 mb-4">What&apos;s inside</h2>
        {p.children}
      </section>

      {p.own ? (
        <section aria-labelledby="manage-h" className={box}>
          <h2 id="manage-h" className="h5 mb-1">Share and manage</h2>
          <p className={`mb-4 text-sm ${muted}`}>This is yours. Others see this same page{info.published ? ", and it is in the Hub" : ""}.</p>
          <ShareManage info={info} onInfo={setInfo} onDeleted={() => router.replace("/community/hub")}
            links={<ShareLinks url={url} title={info.title} kind={info.kind} shareId={info.id} />} />
        </section>
      ) : (
        <>
          <section aria-labelledby="save-h" className={box}>
            <h2 id="save-h" className="h5 mb-3">Save a copy</h2>
            {p.viewer === "guest" && (
              <div>
                <p className="mb-3">Log in or create a free account to save this {KIND_NOUN[info.kind]} to your own, change it and train with it.</p>
                <div className="flex flex-wrap gap-3">
                  <Link href={`/login?next=${next}`} className="btn btn-primary">Log in to save</Link>
                  <Link href={`/signup?next=${next}`} className="btn btn-outline-primary">Create an account</Link>
                </div>
              </div>
            )}
            {p.viewer === "setup" && <p>Finish setting up your account to save this. <Link href="/onboarding" onClick={() => { try { sessionStorage.setItem("charge-next", sharePath(info.id)); } catch { /* private mode */ } }} className="font-semibold underline">Continue setup</Link> You will come straight back here.</p>}
            {p.viewer === "member" && (
              <div>
                {info.kind === "plan" && (
                  <label className="mb-3 flex items-start gap-3">
                    <input type="checkbox" checked={asRotation} onChange={(e) => setAsRotation(e.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
                    <span>Also make this my workout rotation, in this order. <span className={`block text-sm ${muted}`}>This replaces the rotation you have now. Your other workouts stay.</span></span>
                  </label>
                )}
                {info.kind === "meals" && (
                  <fieldset className="mb-3">
                    <legend className="mb-2 text-sm font-semibold text-text-dark dark:text-darkmode-text-dark">Add it to</legend>
                    <div className="flex flex-wrap gap-2">
                      {weeks.map((w, i) => (
                        <label key={w.start} className={`cursor-pointer rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${week === i ? "border-primary bg-primary text-[color:var(--sk-ink)] dark:border-darkmode-primary dark:bg-darkmode-primary" : "border-border dark:border-darkmode-border"}`}>
                          <input type="radio" name="week" className="sr-only" checked={week === i} onChange={() => setWeek(i)} />{w.name} <span className="font-normal">({w.label})</span>
                        </label>
                      ))}
                    </div>
                    <p className={`mt-2 text-sm ${muted}`}>Meals you already planned stay as they are.</p>
                  </fieldset>
                )}
                <button type="button" onClick={() => void save()} disabled={saveSt === "saving" || (info.kind === "meals" && !weeks.length)} className="btn btn-primary">
                  {saveSt === "saving" ? "Saving…" : saveSt === "done" || p.saved ? (info.kind === "meals" ? "Add again" : "Save another copy") : info.kind === "meals" ? "Add to my meal planner" : info.kind === "plan" ? `Save the ${p.workouts} workouts` : "Save to my workouts"}
                </button>
                <p role="status" className="mt-3 min-h-5 text-sm font-medium text-text-dark dark:text-darkmode-text-dark">
                  {saveMsg} {saveSt === "done" && <Link href={info.kind === "meals" ? "/food?tab=plan" : "/workouts"} className="underline">{info.kind === "meals" ? "Open my meal planner" : "Open my workouts"}</Link>}
                </p>
                {p.saved && saveSt !== "done" && <p className={`text-sm ${muted}`}>You saved a copy of this before.</p>}
                {saveErr && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{saveErr}</p>}
              </div>
            )}
          </section>

          <section aria-labelledby="rate-h" className={box}>
            <h2 id="rate-h" className="h5 mb-2">Rate it</h2>
            {canRate ? (
              <div>
                <StarPicker value={rating.mine} onPick={(n) => void rate(n)} label="Your rating" />
                <p role="status" className={`min-h-5 text-sm ${muted}`}>{rateMsg || (rating.mine ? `Your rating: ${rating.mine} ${rating.mine === 1 ? "star" : "stars"}. Tap another star to change it.` : "Tap a star. You can change it later.")}</p>
              </div>
            ) : p.viewer === "guest" ? (
              <p className={muted}><Link href={`/login?next=${next}`} className="font-semibold underline">Log in</Link> to rate it.</p>
            ) : !info.published ? (
              <p className={muted}>Ratings open when the person who shared it publishes it in the Hub.</p>
            ) : (
              <p className={muted}>This can&apos;t be rated right now.</p>
            )}
          </section>

          <section aria-labelledby="share-h" className={box}>
            <h2 id="share-h" className="h5 mb-3">Pass it on</h2>
            <ShareLinks url={url} title={info.title} kind={info.kind} shareId={info.id} canChat={p.viewer === "member"} />
          </section>
        </>
      )}

      {!p.own && p.viewer === "member" && (
        <footer className={`${box} flex flex-wrap items-center gap-x-5 gap-y-2 text-sm`}>
          {reported ? <p role="status" className={muted}>Thanks, reported. When three people report something it is hidden.</p> : <button type="button" onClick={() => void report()} className="font-semibold underline">Report this</button>}
          {p.admin && info.hidden && <span className="flex items-center gap-2"><span>Hidden after reports.</span><button type="button" onClick={() => void adminClear()} className="font-semibold underline">Clear the reports (admin)</button></span>}
          {p.admin && (
            adminAsk
              ? <span className="flex items-center gap-2"><span>Delete it for everyone?</span><button type="button" onClick={() => void adminDelete()} className="btn btn-sm !bg-red-700 !text-white">Delete</button><button type="button" onClick={() => setAdminAsk(false)} className="btn btn-outline-primary btn-sm">Keep</button></span>
              : <button type="button" onClick={() => setAdminAsk(true)} className="font-semibold text-red-700 underline dark:text-red-300">Delete (admin)</button>
          )}
          {adminErr && <p role="alert" className="text-red-700 dark:text-red-300">{adminErr}</p>}
        </footer>
      )}
    </article>
  );
}
