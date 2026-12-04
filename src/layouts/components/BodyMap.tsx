"use client";

// The drawings for the body map picker: the whole body (front and back) and a closer drawing of one muscle with its parts.
// The shapes live in src/lib/body-map.ts. A muscle (or a part) is one button: tap it once and it lights up (dark theme) or darkens (light theme)
// with its name next to it; tap it again to open it. Only opacity animates (see "Body map picker" in sections.css).
import { FIGURES, MIRROR, VIEW, ZOOMS, type BodySide, type Region, type ZoomPart } from "@/lib/body-map";
import { HEADS, type HeadKey } from "@/lib/heads";
import type { Group } from "@/lib/recovery";
import { useId, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

const SIDE_NAME: Record<BodySide, string> = { front: "Front", back: "Back" };
/** SVG ids can not hold the colons and brackets that useId() puts in. */
const useSvgId = () => `bm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

/** One shape, drawn twice: the right half, and the same shape flipped for the left half. */
function Both({ d, className, evenOdd, dashed, onClick }: { d: string; className?: string; evenOdd?: boolean; dashed?: boolean; onClick?: (e: MouseEvent<SVGPathElement>) => void }) {
  const p = { className, d, onClick, fillRule: evenOdd ? ("evenodd" as const) : undefined, strokeDasharray: dashed ? "5 4" : undefined };
  return (
    <>
      <path {...p} />
      <path {...p} transform={MIRROR} />
    </>
  );
}

/** A tappable muscle or part. `pressed` is what a screen reader hears as on / off. */
function Spot({ label, lit, picked, pressed, onTap, children }: { label: string; lit: boolean; picked?: boolean; pressed: boolean; onTap: () => void; children: ReactNode }) {
  const onKey = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault(); e.stopPropagation();
    onTap();
  };
  return (
    <g className={`bm-r${lit ? " is-lit" : ""}${picked ? " is-picked" : ""}`} role="button" tabIndex={0} aria-label={label} aria-pressed={pressed} onClick={(e) => { e.stopPropagation(); onTap(); }} onKeyDown={onKey}>
      {children}
    </g>
  );
}

/** The name that appears on a lit muscle. It sits over the drawing; near the left or right edge it is pulled inward so it never leaves the picture. */
function Tag({ x, y, label }: { x: number; y: number; label: string }) {
  return <span className="bm-tag" data-edge={x > 70 ? "r" : x < 30 ? "l" : undefined} style={{ left: `${x}%`, top: `${y}%` }}>{label}</span>;
}

const ratio = (r: number) => ({ "--r": r.toFixed(4) }) as CSSProperties;

/** The whole body from one side. `picked` (optional) is a list of muscle groups that are selected, all of their drawings are filled. `lit` is the id of the muscle that is lit (a muscle seen from the front and the back lights on both); its name shows on the side where it was tapped. */
export function BodyFigure({ side, lit, showTag, onTap, onBlank, picked }: { side: BodySide; lit: string | null; showTag: boolean; onTap: (r: Region) => void; onBlank: () => void; picked?: Group[] }) {
  const f = FIGURES[side];
  const clip = useSvgId();
  const tagged = showTag && lit ? f.regions.find((r) => r.id === lit) : undefined;
  return (
    <figure className="bm-fig" style={ratio(VIEW.w / VIEW.h)}>
      <div className="bm-box">
      <svg className="bm-svg" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="group" aria-label={`${SIDE_NAME[side]} of the body`} onClick={onBlank}>
        <defs><clipPath id={clip}><path d={f.clip} /><path d={f.clip} transform={MIRROR} /></clipPath></defs>
        <g className="bm-tint"><path d={f.head} /><Both d={f.clip} /></g>
        {/* A little room around every muscle, so a finger can hit a thin arm or leg. It is not clipped to the body and it sits under all the muscles,
            so it only counts where no muscle is: next to a neighbour's edge the neighbour wins. (Keyboard and screen reader users use the buttons below.) */}
        <g aria-hidden>
          {f.regions.map((r) => r.d.map((d, i) => <Both key={`${r.id}${i}`} d={d} className="bm-hit" onClick={(e) => { e.stopPropagation(); onTap(r); }} />))}
        </g>
        {f.regions.map((r) => (
          <Spot key={r.id} label={r.label} lit={lit === r.id} picked={picked?.includes(r.group)} pressed={picked ? picked.includes(r.group) : lit === r.id} onTap={() => onTap(r)}>
            <g clipPath={`url(#${clip})`}>
              {r.d.map((d, i) => <Both key={`f${i}`} d={d} className="bm-fill" />)}
              {r.d.map((d, i) => <Both key={`e${i}`} d={d} className="bm-edge" />)}
            </g>
          </Spot>
        ))}
        <g clipPath={`url(#${clip})`}><g className="bm-detail">{f.lines.map((d, i) => <Both key={i} d={d} />)}</g></g>
        <g className="bm-line"><path d={f.head} /><Both d={f.body} /></g>
      </svg>
      {tagged && <Tag key={tagged.id} x={(tagged.at[0] / VIEW.w) * 100} y={(tagged.at[1] / VIEW.h) * 100} label={tagged.label} />}
      </div>
      <figcaption className="bm-label" aria-hidden>{SIDE_NAME[side]}</figcaption>
    </figure>
  );
}

/** A closer drawing of one muscle with its parts. `lit` is the part that is lit, `picked` the parts that are selected. */
export function ZoomFigure({ group, lit, picked, onTap, onBlank }: { group: Group; lit: HeadKey | null; picked: HeadKey[]; onTap: (k: HeadKey) => void; onBlank: () => void }) {
  const clip = useSvgId();
  const z = ZOOMS[group];
  if (!z) return null;
  const [x, y, w, h] = z.box;
  const fig = z.of === "own" ? null : FIGURES[z.of];
  const near = fig ? z.near.map((id) => fig.regions.find((r) => r.id === id)).filter((r): r is Region => !!r) : [];
  const spot = (p: ZoomPart, body: ReactNode) => (
    <Spot key={p.key} label={HEADS[p.key].label} lit={lit === p.key} picked={picked.includes(p.key)} pressed={picked.includes(p.key)} onTap={() => onTap(p.key)}>{body}</Spot>
  );
  const litPart = lit ? z.parts.find((p) => p.key === lit) : undefined;
  return (
    <div className={`bm-box${fig ? " bm-crop" : ""}`} style={ratio(w / h)}>
      <svg className="bm-svg" viewBox={`${x} ${y} ${w} ${h}`} role="group" aria-label={`${z.title}, close up`} onClick={onBlank}>
        {!fig ? (
          // drawn on its own (the side view of the shoulder): nothing is mirrored
          <>
            <g className="bm-line">{(z.outline ?? []).map((d, i) => <path key={i} d={d} />)}</g>
            <g className="bm-detail">{z.lines.map((d, i) => <path key={i} d={d} />)}</g>
            {z.parts.map((p) => spot(p, (
              <>
                {p.d.map((d, i) => <path key={`f${i}`} className="bm-fill" d={d} />)}
                {p.d.map((d, i) => <path key={`e${i}`} className="bm-edge" d={d} strokeDasharray={p.deep ? "5 4" : undefined} />)}
              </>
            )))}
            {(z.captions ?? []).map((c) => <text key={c.text} className="bm-cap" x={c.at[0]} y={c.at[1]} textAnchor={c.anchor ?? "middle"}>{c.text}</text>)}
          </>
        ) : (
          <>
            <defs><clipPath id={clip}><path d={fig.clip} /><path d={fig.clip} transform={MIRROR} /></clipPath></defs>
            <g clipPath={`url(#${clip})`}>
              {near.map((r) => r.d.map((d, i) => <Both key={`${r.id}${i}`} d={d} className="bm-near" />))}
              {z.parts.map((p) => spot(p, (
                <>
                  {p.d.map((d, i) => <Both key={`f${i}`} d={d} className="bm-fill" evenOdd={p.holes} />)}
                  {p.d.map((d, i) => <Both key={`e${i}`} d={d} className="bm-edge" evenOdd={p.holes} />)}
                </>
              )))}
              <g className="bm-detail">{z.lines.map((d, i) => <Both key={i} d={d} />)}</g>
            </g>
            {z.outline
              ? <g className="bm-line">{z.outline.map((d, i) => <path key={i} d={d} />)}</g>
              : <g className="bm-line"><path d={fig.head} /><Both d={fig.body} /></g>}
          </>
        )}
      </svg>
      {litPart && <Tag key={litPart.key} x={((litPart.at[0] - x) / w) * 100} y={((litPart.at[1] - y) / h) * 100} label={HEADS[litPart.key].label} />}
    </div>
  );
}
