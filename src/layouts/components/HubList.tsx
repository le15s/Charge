"use client";

import { hubList, rateShare, type HubItem, type HubPage } from "@/app/actions/share";
import { sharePath, type ShareKind } from "@/lib/share-ui";
import Link from "next/link";
import { useRef, useState } from "react";
import { KindChip, RatingLine, StarPicker } from "./ShareBits";

type Sort = "top" | "new" | "saved";
const SORTS: { id: Sort; label: string }[] = [{ id: "top", label: "Top rated" }, { id: "new", label: "Newest" }, { id: "saved", label: "Most saved" }];
const KINDS: { id: ShareKind | "all"; label: string }[] = [{ id: "all", label: "All" }, { id: "workout", label: "Workouts" }, { id: "plan", label: "Plans" }, { id: "meals", label: "Meals" }];
const muted = "text-text-light dark:text-darkmode-text-light";

function Card({ it, onRate, note }: { it: HubItem; onRate: (id: string, n: number) => void; note: string }) {
  return (
    <li className="card flex min-w-0 flex-col p-5" data-testid="hub-item">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <KindChip kind={it.kind} />
        {it.own && <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[color:var(--sk-ink)] dark:bg-darkmode-primary">Yours</span>}
        {it.own && <span className="rounded-full bg-light px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide dark:bg-darkmode-light">{it.hidden ? "Hidden after reports" : it.published ? "In the Hub" : "Private link"}</span>}
      </div>
      <h2 className="h5 break-words"><Link href={sharePath(it.id)} className="hover:underline">{it.title}</Link></h2>
      <p className={`mt-1 text-sm ${muted}`}>{it.line}</p>
      {it.note && <p className="mt-2 line-clamp-2 text-sm italic">{it.note}</p>}
      <p className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm ${muted}`}>
        <span>by <b className="text-text-dark dark:text-darkmode-text-dark">@{it.author}</b></span>
        {it.authorAvg != null && <span className="inline-flex items-center gap-1">their average <RatingLine avg={it.authorAvg} count={it.authorRatings} /></span>}
      </p>
      <p className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <RatingLine avg={it.avg} count={it.count} className="font-semibold text-text-dark dark:text-darkmode-text-dark" />
        <span className={muted}>{it.saves} {it.saves === 1 ? "save" : "saves"}</span>
      </p>
      {!it.own && it.published && (
        <div className="mt-2">
          <StarPicker value={it.mine} onPick={(n) => onRate(it.id, n)} label={`Your rating for ${it.title}`} />
          <p role="status" className={`min-h-5 text-xs ${muted}`}>{note || (it.mine ? `Your rating: ${it.mine} ${it.mine === 1 ? "star" : "stars"}` : "Tap a star to rate it")}</p>
        </div>
      )}
      <div className="mt-auto pt-4"><Link href={sharePath(it.id)} className="btn btn-outline-primary btn-sm">{it.own ? "Open and manage" : "Open and save a copy"}</Link></div>
    </li>
  );
}

/** The Hub: what people published, ranked by their ratings, and a second view of what you shared yourself. */
export default function HubList({ initial, mine }: { initial: HubPage; mine: HubItem[] }) {
  const [view, setView] = useState<"browse" | "mine">("browse");
  const [sort, setSort] = useState<Sort>("top");
  const [kind, setKind] = useState<ShareKind | "all">("all");
  const [items, setItems] = useState(initial.items);
  const [more, setMore] = useState(initial.more);
  const [mineItems, setMineItems] = useState(mine);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const seq = useRef(0);

  async function load(nextSort: Sort, nextKind: ShareKind | "all", append: boolean) {
    const my = ++seq.current;
    setBusy(true); setError("");
    const r = await hubList({ sort: nextSort, kind: nextKind, offset: append ? items.length : 0 }).catch(() => null);
    if (my !== seq.current) return;
    setBusy(false);
    if (!r) { setError("Couldn't load the Hub. Check your connection and try again."); return; }
    setItems((cur) => (append ? [...cur, ...r.items.filter((x) => !cur.some((c) => c.id === x.id))] : r.items)); setMore(r.more);
  }
  const pickSort = (s: Sort) => { setSort(s); void load(s, kind, false); };
  const pickKind = (k: ShareKind | "all") => { setKind(k); void load(sort, k, false); };

  async function rate(id: string, n: number) {
    const r = await rateShare(id, n).catch(() => null);
    const patch = (list: HubItem[]) => list.map((x) => (x.id === id && r && r.ok ? { ...x, avg: r.avg, count: r.count, mine: r.mine } : x));
    setItems(patch); setMineItems(patch);
    setNotes((s) => ({ ...s, [id]: r ? (r.ok ? `Thanks! You gave it ${r.mine} ${r.mine === 1 ? "star" : "stars"}.` : r.error) : "Couldn't save your rating. Try again." }));
  }

  const seg = (on: boolean) => `rounded-full px-4 py-2 text-sm font-semibold transition-colors ${on ? "bg-primary text-[color:var(--sk-ink)] dark:bg-darkmode-primary" : "bg-light text-text-dark hover:bg-border dark:bg-darkmode-light dark:text-darkmode-text-dark"}`;
  const shown = view === "browse" ? items : mineItems;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Hub view">
        <button type="button" aria-pressed={view === "browse"} onClick={() => setView("browse")} className={seg(view === "browse")}>Browse the Hub</button>
        <button type="button" aria-pressed={view === "mine"} onClick={() => setView("mine")} className={seg(view === "mine")}>What I shared{mineItems.length ? ` (${mineItems.length})` : ""}</button>
      </div>

      {view === "browse" && (
        <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
            {KINDS.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => pickKind(k.id)} className={seg(kind === k.id)}>{k.label}</button>)}
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold text-text-dark dark:text-darkmode-text-dark">Sort by
            <select value={sort} onChange={(e) => pickSort(e.target.value as Sort)} className="form-input !w-auto !py-2">
              {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        </div>
      )}

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}

      <ul className={`grid gap-4 transition-opacity sm:grid-cols-2 ${busy ? "opacity-60" : ""}`} aria-busy={busy} aria-label={view === "browse" ? "Published in the Hub" : "What I shared"}>
        {shown.map((it) => <Card key={it.id} it={it} onRate={(id, n) => void rate(id, n)} note={notes[it.id] ?? ""} />)}
      </ul>

      {!shown.length && !busy && (
        <div className="card p-10 text-center">
          {view === "browse" ? (
            <>
              <h2 className="h4 mb-2">{kind === "all" ? "Nothing is published yet" : "Nothing here yet"}</h2>
              <p>Be the first: open one of your workouts, tap <b>Share</b>, and switch on <b>Publish in the Hub</b>.</p>
              <Link href="/workouts" className="btn btn-primary mt-5">Go to my workouts</Link>
            </>
          ) : (
            <>
              <h2 className="h4 mb-2">You haven&apos;t shared anything yet</h2>
              <p>Open a workout (or your meal planner), tap <b>Share</b>, and you get a link you can send anywhere.</p>
            </>
          )}
        </div>
      )}

      {view === "browse" && more && <div className="mt-6 text-center"><button type="button" disabled={busy} onClick={() => void load(sort, kind, true)} className="btn btn-outline-primary">{busy ? "Loading…" : "Show more"}</button></div>}
      <p className={`mt-8 text-sm ${muted}`}>Top rated needs a few votes to climb, so one 5-star vote does not beat fifty 4.8s. You can&apos;t rate your own. Report anything that doesn&apos;t belong: when three people do, it is hidden.</p>
    </div>
  );
}
