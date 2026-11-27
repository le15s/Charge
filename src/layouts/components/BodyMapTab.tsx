"use client";

// The "Body map" tab of the exercise picker: tap a muscle (it lights up and shows its name), tap it again to see its parts, pick the parts you want,
// then get the exercises that work them, best first for your goal. The breadcrumb at the top always leads back to the body.
import { GROUP_NAME, ZOOMS, type BodySide, type Region } from "@/lib/body-map";
import type { ExerciseLite } from "@/lib/exercises";
import { HEADS, type HeadKey } from "@/lib/heads";
import type { Group } from "@/lib/recovery";
import { useEffect, useRef, useState } from "react";
import { BodyFigure, ZoomFigure } from "./BodyMap";
import PartResults, { PartChips, toggled } from "./PartResults";

type View = "map" | "zoom" | "results";
const lower = (s: string) => s.toLowerCase();

export default function BodyMapTab({ onPick, have, added }: { onPick: (e: ExerciseLite) => void; have: string[]; added: Set<string> }) {
  const [view, setView] = useState<View>("map");
  const [lit, setLit] = useState<{ id: string; side: BodySide; label: string; group: Group } | null>(null);
  const [group, setGroup] = useState<Group>("chest");
  const [parts, setParts] = useState<HeadKey[]>([]);
  const [litPart, setLitPart] = useState<HeadKey | null>(null);
  const [anyEquipment, setAnyEquipment] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // a new screen starts at the top, and the keyboard (and a screen reader) lands on its heading instead of on a button that is gone
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    scroller.current?.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [view]);

  const zoom = ZOOMS[group];
  const name = GROUP_NAME[group];

  function open(r: Region) {
    setGroup(r.group);
    setLitPart(null);
    if (ZOOMS[r.group]) { setParts(r.part ? [r.part] : []); setView("zoom"); } // lats, mid-back, upper traps and rear delts already stand for one part
    else { setParts([]); setView("results"); }
  }
  const tapRegion = (r: Region, side: BodySide) => (lit?.id === r.id ? open(r) : setLit({ id: r.id, side, label: r.label, group: r.group }));
  const tapPart = (k: HeadKey) => (litPart === k ? setParts((cur) => toggled(group, cur, k)) : setLitPart(k));
  const toMap = () => setView("map");

  const crumbs = (
    <nav aria-label="Where you are" className="bm-crumbs">
      <button type="button" className="bm-crumb" onClick={toMap}>‹ Body map</button>
      <span aria-hidden>›</span>
      {view === "results" && zoom ? <button type="button" className="bm-crumb" onClick={() => { setLitPart(null); setView("zoom"); }}>{name}</button> : <span className="font-bold" aria-current={view === "zoom" ? "page" : undefined}>{name}</span>}
      {view === "results" && <><span aria-hidden>›</span><span className="font-bold" aria-current="page">Exercises</span></>}
    </nav>
  );

  const litLabel = litPart ? HEADS[litPart].label : "";
  const status =
    view === "map"
      ? lit ? `${lit.label} — tap it again to ${ZOOMS[lit.group] ? `open the ${lower(GROUP_NAME[lit.group])}` : "see its exercises"}.` : "Tap a muscle to see its name."
      : litPart
        ? parts.includes(litPart) ? `${litLabel} is selected. Tap it again to take it off.` : `${litLabel}: ${HEADS[litPart].where} Tap it again to select it.`
        : "Tap a part to see its name, tap it again to select it. Pick as many as you like.";

  return (
    <div ref={scroller} className="min-h-0 grow overflow-y-auto p-4">
      {view !== "map" && <div className="bm-bar">{crumbs}</div>}

      {view === "map" && (
        <div className="bm bm-enter">
          <h3 ref={heading} tabIndex={-1} className="h6 mb-1 outline-none">Pick a muscle</h3>
          <div className="bm-row">
            {(["front", "back"] as const).map((side) => <BodyFigure key={side} side={side} lit={lit?.id ?? null} showTag={lit?.side === side} onTap={(r) => tapRegion(r, side)} onBlank={() => setLit(null)} />)}
          </div>
          <p role="status" aria-live="polite" className="bm-status">{status}</p>
        </div>
      )}

      {view === "zoom" && zoom && (
        <div className="bm bm-zoom bm-enter">
          <h3 ref={heading} tabIndex={-1} className="h6 mb-1 outline-none">{name}: pick the parts you want</h3>
          <ZoomFigure key={group} group={group} lit={litPart} picked={parts} onTap={tapPart} onBlank={() => setLitPart(null)} />
          <p role="status" aria-live="polite" className="bm-status">{status}</p>
          <PartChips group={group} parts={parts} onParts={setParts} />
          <div className="bm-cta">
            <button type="button" className="btn btn-primary w-full" onClick={() => setView("results")}>
              {parts.length ? `Show exercises · ${parts.map((k) => HEADS[k].label).join(" + ")}` : `Show all ${lower(name)} exercises`}
            </button>
          </div>
        </div>
      )}

      {view === "results" && (
        <div className="bm-enter">
          <h3 ref={heading} tabIndex={-1} className="h6 mb-2 outline-none">{name} exercises</h3>
          <PartResults group={group} parts={parts} onParts={setParts} anyEquipment={anyEquipment} onAnyEquipment={setAnyEquipment} have={have} added={added} onPick={onPick} />
        </div>
      )}
    </div>
  );
}
