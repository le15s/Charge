"use client";

import { searchForPicker } from "@/app/actions/routines";
import type { ExerciseLite } from "@/lib/exercises";
import { EQUIPMENT_LABEL, MUSCLE_LABEL } from "@/lib/labels";
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import BodyMapTab from "./BodyMapTab";
import ExerciseImage from "./ExerciseImage";

export type PickerTab = "search" | "map";
const TAB_KEY = "charge.picker.tab";
/** The tab the person used last (a blocked or private browser just starts on Search). */
const lastTab = (): PickerTab => { try { return localStorage.getItem(TAB_KEY) === "map" ? "map" : "search"; } catch { return "search"; } };
const rememberTab = (t: PickerTab) => { try { localStorage.setItem(TAB_KEY, t); } catch { /* storage blocked: the tab is just not remembered */ } };

function SearchTab({ onPick, added }: { onPick: (e: ExerciseLite) => void; added: Set<string> }) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("");
  const [equipment, setEquipment] = useState("");
  const [items, setItems] = useState<ExerciseLite[]>([]);
  const [total, setTotal] = useState(0);
  const [exact, setExact] = useState(0);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);

  useEffect(() => {
    const my = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      const r = await searchForPicker(q, muscle, equipment, 0);
      if (my !== seq.current) return;
      setItems(r.items); setTotal(r.total); setExact(r.exact); setLoading(false);
    }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q, muscle, equipment]);

  async function more() {
    const r = await searchForPicker(q, muscle, equipment, items.length);
    setItems((cur) => [...cur, ...r.items]);
  }

  return (
    <>
      <div className="space-y-3 border-b border-border p-4 dark:border-darkmode-border">
        <input autoFocus type="search" className="form-input !py-3" placeholder="Search exercises (e.g. incline dumbbell, cable fly)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search exercises" />
        <div className="grid grid-cols-2 gap-3">
          <select aria-label="Muscle" className="form-input !py-2" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
            <option value="">All muscles</option>{Object.entries(MUSCLE_LABEL).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select aria-label="Equipment" className="form-input !py-2" value={equipment} onChange={(e) => setEquipment(e.target.value)}>
            <option value="">Any equipment</option>{Object.entries(EQUIPMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      <ul className="min-h-0 grow overflow-y-auto p-2">
        {items.map((e, idx) => (
          <Fragment key={e.id}>
          {q.trim() && idx === exact && <li className="px-3 pb-1 pt-3 text-sm font-semibold text-text-dark dark:text-darkmode-text-dark" data-testid="close-heading">{exact === 0 ? "Nothing has all of those words. Closest matches:" : "Close matches (some of your words):"}</li>}
          <li>
            <button type="button" disabled={added.has(e.id)} onClick={() => onPick(e)} className="flex w-full items-center gap-3 rounded px-3 py-2.5 text-left hover:bg-light disabled:cursor-default dark:hover:bg-darkmode-light">
              <ExerciseImage id={e.id} />
              <span className="min-w-0 grow"><span className="block truncate font-semibold text-text-dark dark:text-darkmode-text-dark">{e.name}</span><span className="block truncate text-sm text-text-light dark:text-darkmode-text-light">{e.muscles} · {e.equipment}</span></span>
              {added.has(e.id) && <span className="shrink-0 text-sm font-bold text-text-dark dark:text-darkmode-text-dark">Added ✓</span>}
            </button>
          </li>
          </Fragment>
        ))}
        {!loading && !items.length && <li className="p-6 text-center">No exercise matches your search.</li>}
        {loading && <li className="p-6 text-center">Loading…</li>}
        {!loading && items.length < total && <li className="p-2"><button type="button" onClick={more} className="btn btn-outline-primary w-full">Show more ({total - items.length} left)</button></li>}
      </ul>
    </>
  );
}

/**
 * Pick an exercise by searching, or by tapping the muscle on a body map (and then the part of it).
 * `multi`: the picker stays open after a pick so several exercises can be added in a row (the parent must not close it); picked ones show "Added ✓" once the parent says it saved them
 * (`onPick` returns false, or a promise of false, when it could not).
 * `have`: the exercise ids already in the workout (the body map leans toward movements the workout does not have yet).
 * `startTab`: open on this tab; without it the picker opens on the tab the person used last.
 */
export default function ExercisePicker({ title = "Choose an exercise", onPick, multi = false, have = [], startTab, onClose }: { title?: string; onPick: (e: ExerciseLite) => void | boolean | Promise<boolean | void>; multi?: boolean; have?: string[]; startTab?: PickerTab; onClose: () => void }) {
  const [tab, setTab] = useState<PickerTab>(() => startTab ?? lastTab());
  // a tab is built the first time it is shown, then kept (so the search text and the place on the body map survive a switch)
  const [built, setBuilt] = useState<Record<PickerTab, boolean>>(() => ({ search: tab === "search", map: tab === "map" }));
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const added = useMemo(() => new Set(addedIds), [addedIds]);
  const saving = useRef(new Set<string>());

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function show(t: PickerTab) {
    setTab(t); setBuilt((b) => ({ ...b, [t]: true })); rememberTab(t);
  }
  async function choose(e: ExerciseLite) {
    if (!multi) { onPick(e); return; }
    if (saving.current.has(e.id) || added.has(e.id)) return; // a second tap while it is being saved
    saving.current.add(e.id); setError("");
    try {
      const ok = await onPick(e);
      if (ok === false) setError(`Could not add ${e.name}. Try again.`);
      else setAddedIds((cur) => (cur.includes(e.id) ? cur : [...cur, e.id]));
    } catch {
      setError(`Could not add ${e.name}. Try again.`);
    } finally {
      saving.current.delete(e.id);
    }
  }
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next: PickerTab = tab === "search" ? "map" : "search";
    show(next);
    document.getElementById(`pk-tab-${next}`)?.focus();
  };
  const tabBtn = (t: PickerTab, label: string) => (
    <button type="button" role="tab" id={`pk-tab-${t}`} aria-selected={tab === t} aria-controls={`pk-panel-${t}`} tabIndex={tab === t ? 0 : -1} onClick={() => show(t)} className="bm-tab">{label}</button>
  );

  return (
    <div className="anim-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="anim-sheet flex h-[min(90dvh,736px)] w-full max-w-xl flex-col rounded-t-2xl bg-body dark:bg-darkmode-body sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 dark:border-darkmode-border">
          <h2 className="h5">{title}</h2>
          <div className="flex items-center gap-3">
            {multi && addedIds.length > 0 && <button type="button" onClick={onClose} className="btn btn-primary btn-sm" data-testid="picker-done">Done · {addedIds.length} added</button>}
            <button type="button" onClick={onClose} aria-label="Close" className="text-2xl leading-none">×</button>
          </div>
        </div>
        <div role="tablist" aria-label="How to find an exercise" className="bm-tabs" onKeyDown={onTabKey}>
          {tabBtn("search", "Search")}
          {tabBtn("map", "Body map")}
        </div>
        {error && <p role="alert" className="m-0 border-b border-border bg-light px-5 py-2 text-sm font-semibold text-text-dark dark:border-darkmode-border dark:bg-darkmode-light dark:text-darkmode-text-dark">{error}</p>}
        {built.search && (
          <div role="tabpanel" id="pk-panel-search" aria-labelledby="pk-tab-search" hidden={tab !== "search"} className={tab === "search" ? "flex min-h-0 grow flex-col" : undefined}>
            <SearchTab onPick={choose} added={added} />
          </div>
        )}
        {built.map && (
          <div role="tabpanel" id="pk-panel-map" aria-labelledby="pk-tab-map" hidden={tab !== "map"} className={tab === "map" ? "flex min-h-0 grow flex-col" : undefined}>
            <BodyMapTab onPick={choose} have={have} added={added} />
          </div>
        )}
      </div>
    </div>
  );
}
