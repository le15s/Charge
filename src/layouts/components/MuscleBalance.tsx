"use client";

// "Muscle balance": for one workout or the whole plan, every big muscle with its hard sets, a plain-word status, and what to change.
// The numbers come from src/lib/muscle-load.ts (server side). Only types are imported from there, so none of the exercise library ends up in the browser.
import type { GroupStat, MFinding, MuscleReport, Pick, Status } from "@/lib/muscle-load";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import ExerciseImage from "./ExerciseImage";

const JUDGED = ["chest", "back", "shoulders", "biceps", "triceps", "quads", "hamstrings", "glutes"];
const WORD_PLAN: Record<Status, string> = { none: "Not worked", helper: "Not trained directly", light: "Underworked", good: "Good", high: "High", over: "Overworked", worked: "Worked" };
const WORD_SESSION: Record<Status, string> = { none: "Not worked", helper: "Only helps", light: "Light", good: "Good", high: "High", over: "Overworked", worked: "Worked" };
const DOT: Record<MFinding["level"], string> = { warn: "bg-red-500", tip: "bg-amber-500", good: "bg-emerald-500" };
const LEVEL_WORD: Record<MFinding["level"], string> = { warn: "Warning", tip: "Tip", good: "Good" };

type V = { stats: GroupStat[]; findings: MFinding[]; rest?: { hours: number; groups: string[] }[] };
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const setsWord = (n: number) => `${n} ${n === 1 ? "set" : "sets"}`;

function Bar({ s, max }: { s: GroupStat; max: number }) {
  const w = Math.min(1, s.direct / max);
  return (
    <span className="mb-track" aria-hidden>
      {s.good && <span className="mb-band" style={{ left: `${(s.good[0] / max) * 100}%`, width: `${((Math.min(s.good[1], max) - s.good[0]) / max) * 100}%` }} />}
      <span className="mb-fill" style={{ transform: `scaleX(${w})` }} />
    </span>
  );
}

/** Parts that are left out of the list while no exercise works them (the rest are always shown, so a gap is easy to see). */
const OPTIONAL_PART = ["shoulders.cuff", "back.traps"];
const partsActive = (s: GroupStat) => !!s.heads && (s.heads.general > 0 || s.heads.heads.some((h) => h.main + h.also > 0));

/** Which part of the muscle the sets go to (upper chest, long head...). Main sets and "partly" sets are kept apart, never mixed. From src/lib/heads.ts. */
function Parts({ s }: { s: GroupStat }) {
  const g = s.heads;
  if (!g || !partsActive(s)) return null;
  const shown = g.heads.filter((h) => h.main + h.also > 0 || !OPTIONAL_PART.includes(h.key));
  const top = Math.max(1, ...shown.map((h) => h.main + h.also));
  const rearMain = g.heads.find((h) => h.key === "shoulders.rear")?.main ?? 0;
  return (
    <div className="mb-parts" data-testid={`mb-parts-${s.group}`}>
      <p className="mb-parts-title">Which part of the muscle</p>
      <ul>
        {shown.map((h) => (
          <li key={h.key} className="mb-part" data-testid={`mb-part-${h.key}`}>
            <span className="mb-part-name">{h.label}</span>
            <span className="mb-part-num"><b>{h.main}</b> {h.main === 1 ? "set" : "sets"}{h.also > 0 && <small> +{h.also} partly</small>}</span>
            <span className="mb-part-bar" aria-hidden>
              <span className="mb-part-main" style={{ left: 0, width: `${(h.main / top) * 100}%` }} />
              <span className="mb-part-also" style={{ left: `${(h.main / top) * 100}%`, width: `${(h.also / top) * 100}%` }} />
            </span>
            {h.by.length > 0 && <span className="mb-part-by">{h.by.map((x) => `${x.name} (${x.sets}${x.level === "also" ? ", partly" : ""})`).join(", ")}</span>}
          </li>
        ))}
      </ul>
      {g.general > 0 && <p className="mb-parts-note">{setsWord(g.general)} from exercises where no single part can be named. They count for the whole muscle.</p>}
      {s.group === "shoulders" && rearMain > 0 && <p className="mb-parts-note">Rear-delt exercises (face pulls, reverse flyes) are pulling work, so they also count in your back total.</p>}
      {s.group === "back" && <p className="mb-parts-note">Back parts follow the exercise library&rsquo;s muscle labels, not a study.</p>}
      <p className="mb-parts-note">A set counts for every part its exercise is built for. Most of the research measures muscle activity in one session, and the differences are usually modest. <Link href="/exercises/methods#muscle-parts" className="underline">How parts are decided</Link></p>
    </div>
  );
}

function Row({ s, view, max, plan }: { s: GroupStat; view: "plan" | "workout"; max: number; plan: boolean }) {
  const [open, setOpen] = useState(false);
  const word = (plan ? WORD_PLAN : WORD_SESSION)[s.status];
  const detail = s.by.length > 0 || partsActive(s);
  // the spoken name starts with exactly what is written on the row (name, status, number), then explains it
  const written = `${s.label} ${word} ${s.direct}${s.helper > 0 ? ` +${s.helper} helper` : ""}`;
  const label = `${written}. ${setsWord(s.direct)} that train it directly${s.helper ? `, ${setsWord(s.helper)} where it only helps` : ""}.`;
  return (
    <li className="mb-row" data-tone={s.tone} data-status={s.status} data-testid={`mb-${s.group.replace(" ", "-")}`}>
      <button type="button" className="mb-btn" onClick={() => detail && setOpen((o) => !o)} aria-expanded={detail ? open : undefined} aria-label={label} disabled={!detail}>
        <span className="mb-name">{s.label}</span>{" "}
        <span className="mb-chip" data-tone={s.tone}>{word}</span>{" "}
        <Bar s={s} max={max} />{" "}
        <span className="mb-num"><b>{s.direct}</b>{s.helper > 0 && <small> +{s.helper} helper</small>}</span>
      </button>
      {open && detail && (
        <>
          {s.by.length > 0 && (
            <p className="mb-detail">
              {view === "plan" ? "Trained directly in " : "Trained directly by "}
              {view === "plan" && s.in.length ? <>{list(s.in)}. </> : null}
              {s.by.map((b) => `${b.name} (${b.sets})`).join(", ")}.
            </p>
          )}
          <Parts s={s} />
        </>
      )}
    </li>
  );
}

function PickRow({ p, editId, onPick, busy, setBusy }: { p: Pick; editId?: string; onPick?: (p: Pick) => Promise<void> | void; busy: string | null; setBusy: (k: string | null) => void }) {
  const [err, setErr] = useState(false);
  const key = `${p.kind}:${p.exerciseId}:${p.replaceId ?? ""}:${p.workoutId ?? p.workoutName}`;
  const mine = p.workoutId === undefined || p.workoutId === editId;
  const can = !!onPick && mine;
  return (
    <li className="mb-pick">
      <ExerciseImage id={p.exerciseId} className="h-11 w-11" />
      <span className="min-w-0 grow">
        <span className="block truncate font-semibold text-text-dark dark:text-darkmode-text-dark">{p.name}</span>
        <span className="block truncate text-xs text-text-light dark:text-darkmode-text-light">
          {p.muscles} · {p.sets} × {p.repsMin === p.repsMax ? p.repsMin : `${p.repsMin}-${p.repsMax}`}
          {p.kind === "swap" && p.replaceName ? ` · instead of ${p.replaceName}` : ` · to ${p.workoutName}`}
        </span>
        {err && <span role="alert" className="block text-xs text-red-700 dark:text-red-300">Could not apply that. Try again.</span>}
      </span>
      {can ? (
        <button type="button" className="btn btn-outline-primary btn-sm shrink-0" disabled={busy !== null} data-testid="mb-apply"
          onClick={async () => { setErr(false); setBusy(key); try { await onPick!(p); } catch { setErr(true); } finally { setBusy(null); } }}>
          {busy === key ? "…" : p.kind === "swap" ? "Swap in" : "Add"}
        </button>
      ) : p.workoutId ? (
        <Link href={`/workouts/${p.workoutId}`} className="shrink-0 text-sm font-semibold underline">Open {p.workoutName}</Link>
      ) : null}
    </li>
  );
}

function Finding({ f, editId, onPick, busy, setBusy }: { f: MFinding; editId?: string; onPick?: (p: Pick) => Promise<void> | void; busy: string | null; setBusy: (k: string | null) => void }) {
  return (
    <li className="py-2.5" data-testid={`mb-finding-${f.id}`}>
      <div className="flex gap-3">
        <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[f.level]}`} />
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-text-dark dark:text-darkmode-text-dark"><span className="sr-only">{LEVEL_WORD[f.level]}: </span>{f.title}</p>
          <p className="text-text dark:text-darkmode-text">{f.text}</p>
          {f.fix && <p className="mt-0.5 font-semibold text-primary dark:text-darkmode-primary">→ {f.fix}</p>}
        </div>
      </div>
      {f.picks && f.picks.length > 0 && (
        <ul className="mb-picks" aria-label="Suggested exercises">
          {f.picks.map((p) => <PickRow key={`${p.kind}${p.exerciseId}${p.replaceId ?? ""}`} p={p} editId={editId} onPick={onPick} busy={busy} setBusy={setBusy} />)}
        </ul>
      )}
    </li>
  );
}

/** The muscle rows (big muscles with bars, smaller ones as a line of pills). Used here and in the Home panel. */
export function MuscleRows({ stats, plan }: { stats: GroupStat[]; plan: boolean }) {
  const big = stats.filter((s) => JUDGED.includes(s.group));
  const small = stats.filter((s) => !JUDGED.includes(s.group));
  const hiGood = Math.max(...big.map((s) => s.good?.[1] ?? 0), 1);
  const max = Math.max(hiGood * 1.5, ...stats.map((s) => s.direct), 1);
  return (
    <>
      <ul className="mb-grid" data-testid="mb-rows">
        {big.map((s) => <Row key={s.group} s={s} view={plan ? "plan" : "workout"} max={max} plan={plan} />)}
      </ul>
      {small.length > 0 && (
        <p className="mb-small" data-testid="mb-small">
          <span className="mb-small-label">Smaller muscles</span>
          {small.map((s) => (
            <span key={s.group} className="mb-pill" data-tone={s.tone}><span className="mb-chip-dot" aria-hidden />{s.label}: {(plan ? WORD_PLAN : WORD_SESSION)[s.status].toLowerCase()}{s.direct > 0 ? ` (${s.direct})` : ""}</span>
          ))}
        </p>
      )}
    </>
  );
}

export default function MuscleBalance({ muscles, editId, onPick, className = "" }: { muscles: MuscleReport; editId?: string; onPick?: (p: Pick) => Promise<void> | void; className?: string }) {
  const reduce = useReducedMotion();
  const [busy, setBusy] = useState<string | null>(null);
  const single = muscles.workouts.length === 1;
  const seen = new Set<string>();
  const count = (v: V) => v.findings.filter((f) => f.level !== "good").length;
  const wTabs = muscles.workouts.map((w, i) => ({ key: `w${i}`, label: single ? "This workout" : w.name, view: w as V, name: w.name })).filter((t) => (seen.has(t.name) ? false : (seen.add(t.name), true)));
  const planTab = muscles.plan ? [{ key: "plan", label: "Whole plan", view: muscles.plan as V, name: "plan" }] : [];
  const tabs = single ? [...wTabs, ...planTab] : [...planTab, ...wTabs];
  const [sel, setSel] = useState(tabs[0]?.key ?? "");
  const tab = tabs.find((t) => t.key === sel) ?? tabs[0];
  if (!tab) return null;
  const plan = tab.key === "plan";
  const P = muscles.plan;
  const view = tab.view;
  const notes = view.findings.filter((f) => f.level !== "good");
  const rest = view.rest ?? [];
  const dx = reduce ? 0 : 14;

  return (
    <section className={`mb ${className}`} aria-label="Muscle balance" data-testid="muscle-balance">
      <div className="mb-head">
        <h2 className="mb-title">Muscle balance</h2>
        {tabs.length > 1 && (
          <div className="mb-tabs" role="tablist" aria-label="What to look at">
            {tabs.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={t.key === tab.key} onClick={() => setSel(t.key)} className="mb-tab" data-testid="mb-tab">{t.label}{count(t.view) > 0 && <span className="mb-count"><span className="sr-only"> ({count(t.view)} {count(t.view) === 1 ? "note" : "notes"})</span><span aria-hidden>{count(t.view)}</span></span>}</button>
            ))}
          </div>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab.key} initial={{ opacity: 0, x: dx }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -dx }} transition={{ duration: 0.18, ease: "easeOut" }}>
          <p className="mb-sub">
            {plan && P
              ? <>Hard sets for each muscle {P.unit === "week" ? "in a week" : "in one pass through your workouts"}. The shaded part of each bar is the range that suits your goal ({P.band[0]} to {P.band[1]}). {P.basis}</>
              : <>Hard sets for each muscle in this workout. The shaded part of each bar is a range that works well for one muscle in one session.</>}
          </p>
          <MuscleRows stats={view.stats} plan={plan} />
          {!plan && rest.length > 0 && (
            <p className="mb-rest" data-testid="mb-rest">
              <b>Recovery.</b> After this workout, {list(rest.map((r) => `${list(r.groups.map((g) => g.toLowerCase()))} usually need about ${r.hours} h`))} before you train {rest.reduce((n, r) => n + r.groups.length, 0) === 1 ? "it" : "them"} hard again. A rule of thumb: some people recover faster, some slower.
            </p>
          )}
          {notes.length > 0 ? (
            <div className="mb-notes">
              <h3 className="mb-h4">What to change</h3>
              <ul className="divide-y divide-border/50 dark:divide-darkmode-border/50">
                {notes.map((f) => <Finding key={f.id} f={f} editId={editId} onPick={onPick} busy={busy} setBusy={setBusy} />)}
              </ul>
            </div>
          ) : (
            <p className="mb-ok" data-testid="mb-ok">
              <span aria-hidden>✓</span> {view.findings.find((f) => f.level === "good")?.title ?? (plan ? "Nothing to change in the plan." : "Nothing to change in this workout.")}
              {!plan && P && count(P as V) > 0 && <> <button type="button" className="mb-link" onClick={() => setSel("plan")}>The whole plan has {count(P as V)} {count(P as V) === 1 ? "note" : "notes"}</button></>}
            </p>
          )}
        </motion.div>
      </AnimatePresence>
      <p className="mb-foot">
        Charge counts every planned set as a hard set: 1 for a muscle the exercise is built for, a fifth for a muscle that only helps. The ranges are rules of thumb, not medical advice. <Link href="/exercises/methods#muscles" className="underline">How Charge counts muscle work</Link>.
      </p>
    </section>
  );
}
