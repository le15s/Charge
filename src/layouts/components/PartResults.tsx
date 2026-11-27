"use client";

// The exercises for the muscle (and parts of it) picked on the body map, best first for the person's goal.
// The ranking is done on the server (src/lib/part-search.ts); this only shows it and says how it was sorted.
import { searchByParts } from "@/app/actions/body-map";
import { GROUP_NAME } from "@/lib/body-map";
import type { ExerciseLite } from "@/lib/exercises";
import { GROUP_HEADS, HEADS, type HeadKey } from "@/lib/heads";
import type { PartResult, PartSearch } from "@/lib/part-search";
import type { Group } from "@/lib/recovery";
import { useEffect, useMemo, useRef, useState } from "react";
import ExerciseImage from "./ExerciseImage";

const FIRST = 12, MORE = 20;
const lower = (s: string) => s.toLowerCase();

/** The picked parts with one added or taken off, always in the order the parts are shown. */
export const toggled = (group: Group, parts: HeadKey[], k: HeadKey): HeadKey[] => (parts.includes(k) ? parts.filter((p) => p !== k) : (GROUP_HEADS[group] ?? []).filter((p) => p === k || parts.includes(p)));

/** The parts of a muscle as buttons: tap one to add it or take it off. Nothing is drawn if the muscle has no parts (glutes, abs, lower back, forearms). */
export function PartChips({ group, parts, onParts }: { group: Group; parts: HeadKey[]; onParts: (p: HeadKey[]) => void }) {
  const all = GROUP_HEADS[group];
  if (!all) return null;
  const toggle = (k: HeadKey) => onParts(toggled(group, parts, k));
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={`Parts of the ${lower(GROUP_NAME[group])}`}>
      {all.map((k) => <button key={k} type="button" className="bm-chip" aria-pressed={parts.includes(k)} onClick={() => toggle(k)}>{HEADS[k].label}</button>)}
    </div>
  );
}

function Row({ r, added, inWorkout, onPick }: { r: PartResult; added: boolean; inWorkout: boolean; onPick: (e: ExerciseLite) => void }) {
  return (
    <li>
      <button type="button" disabled={added} onClick={() => onPick(r.lite)} className="bm-row-btn flex w-full items-center gap-3 rounded px-3 py-2.5 text-left hover:bg-light disabled:cursor-default dark:hover:bg-darkmode-light">
        <ExerciseImage id={r.lite.id} />
        <span className="min-w-0 grow">
          <span className="block truncate font-semibold text-text-dark dark:text-darkmode-text-dark">{r.lite.name}</span>
          <span className="block truncate text-sm text-text-light dark:text-darkmode-text-light">{r.note ? `${r.note} · ` : ""}{r.lite.equipment}</span>
          {(r.goTo || r.careful || r.overLevel || inWorkout) && (
            <span className="mt-1 flex flex-wrap gap-1.5">
              {r.goTo && <span className="bm-badge" title="On the short list Charge builds its plans from">Hand-picked</span>}
              {r.careful && <span className="bm-badge" data-warn>{r.careful}</span>}
              {r.overLevel && <span className="bm-badge" title="Rated for more experienced lifters than your level">Above your level</span>}
              {inWorkout && !added && <span className="bm-badge">Already in this workout</span>}
            </span>
          )}
        </span>
        {added && <span className="shrink-0 text-sm font-bold text-text-dark dark:text-darkmode-text-dark">Added ✓</span>}
      </button>
    </li>
  );
}

function List({ items, shown, setShown, added, have, onPick }: { items: PartResult[]; shown: number; setShown: (n: number) => void; added: Set<string>; have: Set<string>; onPick: (e: ExerciseLite) => void }) {
  return (
    <>
      <ul>{items.slice(0, shown).map((r) => <Row key={r.lite.id} r={r} added={added.has(r.lite.id)} inWorkout={r.inWorkout || have.has(r.lite.id)} onPick={onPick} />)}</ul>
      {items.length > shown && <button type="button" className="btn btn-outline-primary mt-2 w-full" onClick={() => setShown(shown + MORE)}>Show more ({items.length - shown} left)</button>}
    </>
  );
}

export default function PartResults({ group, parts, onParts, anyEquipment, onAnyEquipment, have, added, onPick }: {
  group: Group;
  parts: HeadKey[];
  onParts: (p: HeadKey[]) => void;
  anyEquipment: boolean;
  onAnyEquipment: (v: boolean) => void;
  /** exercise ids that are in the workout now */
  have: string[];
  /** exercise ids added from this picker since it opened */
  added: Set<string>;
  onPick: (e: ExerciseLite) => void;
}) {
  const key = parts.join(",");
  const partList = useMemo(() => (key ? (key.split(",") as HeadKey[]) : []), [key]);
  const [data, setData] = useState<PartSearch | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [shown, setShown] = useState(FIRST);
  const [shownAlso, setShownAlso] = useState(FIRST);
  const seq = useRef(0);
  // The search leans toward movements the workout does not have yet. It uses what was in the workout when the search ran, so the list does not shuffle under a finger after an add.
  const latestHave = useRef(have);
  useEffect(() => { latestHave.current = have; });

  useEffect(() => {
    const my = ++seq.current;
    setState("loading");
    searchByParts({ group, parts: partList, anyEquipment, have: latestHave.current })
      .then((r) => {
        if (my !== seq.current) return;
        if (!r) { setState("error"); return; }
        setData(r); setShown(FIRST); setShownAlso(FIRST); setState("ok");
      })
      .catch(() => { if (my === seq.current) setState("error"); });
  }, [group, partList, anyEquipment]);

  const haveNow = useMemo(() => new Set(have), [have]);
  const name = lower(GROUP_NAME[group]);

  return (
    <div className="space-y-3">
      <PartChips group={group} parts={parts} onParts={onParts} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="m-0 text-text-light dark:text-darkmode-text-light">{data ? <>Sorted for <b className="text-text-dark dark:text-darkmode-text-dark">{data.goal.title}</b></> : "Sorting for your goal…"}</p>
        <label className="stat-pill cursor-pointer"><input type="checkbox" checked={anyEquipment} onChange={(e) => onAnyEquipment(e.target.checked)} /> Any equipment</label>
      </div>
      <details className="bm-how text-sm">
        <summary className="cursor-pointer font-semibold text-text-dark dark:text-darkmode-text-dark">How is this sorted?</summary>
        <div className="mt-2 space-y-2 text-text-light dark:text-darkmode-text-light">
          {data && <p className="m-0">For <b>{data.goal.title}</b>: {data.goal.line}.</p>}
          <p className="m-0"><b>Built for this</b> are exercises that work what you picked as a main part. <b>Also works it</b> are the ones that only help.</p>
          <p className="m-0">Higher up: exercises on the short list Charge builds plans from, ones that work several of the parts you picked together, parts with more evidence behind them, and movements your workout does not have yet. Lower down: exercises above your level, chain, band or speed variations of a lift, and ones hard on an area you marked &quot;careful&quot;. Exercises with the same movement are spread out, so the top of the list is varied.</p>
          <p className="m-0">These weights are Charge&apos;s own choices, not a study result. Anything on an area you marked &quot;avoid&quot; is hidden.</p>
        </div>
      </details>

      <div role="status" aria-live="polite">
        {state === "loading" && !data && <p className="m-0 p-4 text-center">Loading…</p>}
        {state === "error" && <p className="m-0 p-4 text-center">Could not load exercises. Check your connection and try again.</p>}
      </div>

      {data && (
        <div className={state === "loading" ? "opacity-60" : undefined} aria-busy={state === "loading"}>
          {data.unsplit && <p className="m-0 mb-2 text-sm text-text-light dark:text-darkmode-text-light">The {name} is not split into parts, so this is the whole muscle.</p>}
          <h3 className="h6 mb-1">Built for this · {data.built.length}</h3>
          {data.built.length === 0 && <p className="m-0 mb-2 text-sm">Nothing here is built for this with your equipment{anyEquipment ? "" : "; tick “Any equipment” to see more"}.</p>}
          <List items={data.built} shown={shown} setShown={setShown} added={added} have={haveNow} onPick={onPick} />
          {data.also.length > 0 && (
            <details className="mt-4">
              <summary className="cursor-pointer font-semibold text-text-dark dark:text-darkmode-text-dark">Also works it · {data.also.length}</summary>
              <div className="mt-1"><List items={data.also} shown={shownAlso} setShown={setShownAlso} added={added} have={haveNow} onPick={onPick} /></div>
            </details>
          )}
          <div className="mt-4 space-y-1.5 text-sm text-text-light dark:text-darkmode-text-light">
            {data.hiddenAvoid > 0 && <p className="m-0">{data.hiddenAvoid} hidden: they load an area you marked &quot;avoid&quot; (Settings → Pain and injuries).</p>}
            {data.outsideKit > 0 && !anyEquipment && <p className="m-0">{data.outsideKit} more need equipment you do not have. <button type="button" className="font-bold underline underline-offset-2" onClick={() => onAnyEquipment(true)}>Show them</button></p>}
            {partList.length > 0 && data.noPartInfo > 0 && <p className="m-0">{data.noPartInfo} more work the {name}, but Charge cannot tell which part, so they only show for the whole muscle. <button type="button" className="font-bold underline underline-offset-2" onClick={() => onParts([])}>Show the whole {name}</button></p>}
          </div>
        </div>
      )}
    </div>
  );
}
