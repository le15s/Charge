"use client";

// Home: a small sleep log. One number a morning, a goal you can change, the last 7 nights at a glance.
import { deleteSleep, logSleep, setSleepGoal } from "@/app/actions/sleep";
import { useEffect, useState, useTransition } from "react";

type Entry = { day: string; hours: number };
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmt = (h: number) => `${Number.isInteger(h) ? h : String(Math.round(h * 100) / 100)} h`;
const SCALE = 12; // the bars go up to 12 hours

export default function SleepCard({ goal: initialGoal, entries: initial }: { goal: number; entries: Entry[] }) {
  const [entries, setEntries] = useState(initial);
  const [goal, setGoal] = useState(initialGoal);
  const [today, setToday] = useState<string | null>(null); // the person's own date, known only in the browser
  const [value, setValue] = useState("");
  const [editGoal, setEditGoal] = useState(false);
  const [goalValue, setGoalValue] = useState(String(initialGoal));
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => { const t = ymd(new Date()); setToday(t); const e = initial.find((x) => x.day === t); setValue(e ? String(e.hours) : ""); }, [initial]);

  const days = today ? Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); const key = ymd(d); return { key, label: d.toLocaleDateString("en-US", { weekday: "short" }), hours: entries.find((e) => e.day === key)?.hours ?? null }; }) : [];
  const logged = days.filter((d) => d.hours != null);
  const avg = logged.length ? logged.reduce((a, d) => a + (d.hours ?? 0), 0) / logged.length : null;
  const last = today ? entries.find((e) => e.day === today)?.hours ?? null : null;

  function save() {
    const h = parseFloat(value.replace(",", "."));
    if (!today || isNaN(h)) { setMsg("Enter the hours you slept, like 7.5."); return; }
    setMsg("");
    start(async () => {
      const r = await logSleep(today, h);
      if (!r.ok) { setMsg(r.error); return; }
      setEntries((cur) => [...cur.filter((e) => e.day !== today), { day: today, hours: r.hours }]);
      setValue(String(r.hours));
    });
  }
  function remove() {
    if (!today) return;
    start(async () => { await deleteSleep(today); setEntries((cur) => cur.filter((e) => e.day !== today)); setValue(""); setMsg(""); });
  }
  function saveGoal() {
    const h = parseFloat(goalValue.replace(",", "."));
    if (isNaN(h)) { setMsg("Enter a goal between 4 and 12 hours."); return; }
    start(async () => {
      const r = await setSleepGoal(h);
      if (!r.ok) { setMsg(r.error); return; }
      setGoal(r.hours); setGoalValue(String(r.hours)); setEditGoal(false); setMsg("");
    });
  }

  return (
    <section className="mb !mt-0" aria-labelledby="sleep-h" data-testid="sleep-card">
      <div className="mb-head">
        <h2 id="sleep-h" className="mb-title">Sleep</h2>
        <span className="text-xs text-text-light dark:text-darkmode-text-light">Goal {fmt(goal)} a night · <button type="button" className="underline" onClick={() => setEditGoal((v) => !v)} aria-expanded={editGoal}>{editGoal ? "Cancel" : "Change"}</button></span>
      </div>
      {editGoal && (
        <div className="sl-row">
          <label className="sl-field text-sm">Hours a night<input className="form-input sl-input" inputMode="decimal" value={goalValue} onChange={(e) => setGoalValue(e.target.value)} aria-describedby="sleep-note" /></label>
          <button type="button" className="btn btn-primary btn-sm" onClick={saveGoal} disabled={pending}>Save goal</button>
        </div>
      )}
      <p className="mb-sub">{last != null ? (last >= goal ? `Last night: ${fmt(last)}. Goal reached.` : `Last night: ${fmt(last)}, ${fmt(Math.round((goal - last) * 100) / 100)} short of your goal.`) : "How long did you sleep last night?"}</p>
      <div className="sl-row">
        <label className="sl-field text-sm">Hours slept<input className="form-input sl-input" inputMode="decimal" placeholder="7.5" value={value} onChange={(e) => { setValue(e.target.value); setMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") save(); }} data-testid="sleep-input" /></label>
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={pending || !today} data-testid="sleep-save">{last != null ? "Update" : "Save"}</button>
        {last != null && <button type="button" className="px-2 py-1 text-sm underline" onClick={remove} disabled={pending}>Remove</button>}
      </div>
      {msg && <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-300">{msg}</p>}
      {days.length > 0 && (
        <>
          <ul className="sl-bars" aria-label="Hours slept, last 7 nights" style={{ ["--goal" as string]: `${Math.min(1, goal / SCALE) * 100}%` }}>
            {days.map((d) => (
              <li key={d.key} className="sl-day" data-met={d.hours != null && d.hours >= goal ? "yes" : undefined}>
                <span className="sl-num">{d.hours != null ? d.hours : "–"}</span>
                <span className="sl-track"><span className="sl-bar" style={{ transform: `scaleY(${Math.min(1, (d.hours ?? 0) / SCALE)})` }} /></span>
                <span className="sl-lab">{d.label}</span>
              </li>
            ))}
          </ul>
          <p className="mb-foot">{avg != null ? `Average ${fmt(Math.round(avg * 10) / 10)} over ${logged.length} night${logged.length === 1 ? "" : "s"} logged. ` : ""}The dashed line is your goal.</p>
        </>
      )}
      <p id="sleep-note" className="mb-foot">Adults are advised to sleep 7 or more hours a night (American Academy of Sleep Medicine and Sleep Research Society, 2015). The goal is yours to set.</p>
    </section>
  );
}
