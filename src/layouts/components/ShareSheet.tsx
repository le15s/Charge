"use client";

import { createShare } from "@/app/actions/share";
import { sharePath, type ShareInfo, type ShareKind } from "@/lib/share-ui";
import { useEffect, useState } from "react";
import { Sheet } from "./ChatBits";
import ShareLinks from "./ShareLinks";
import ShareManage from "./ShareManage";

/** What is being shared: one workout, your plan (workouts in order) or a week of meals (the Monday, YYYY-MM-DD). */
export type ShareTarget = { kind: ShareKind; routineIds?: string[]; weekStart?: string };

type St = { s: "making" } | { s: "error"; error: string } | { s: "ready"; info: ShareInfo; origin: string | null } | { s: "gone" };

/** Makes the link when it opens (the same content always gives the same link), then shows everything for passing it on. `onClose` must stay the same function between renders. */
export default function ShareSheet({ open, onClose, target, heading }: { open: boolean; onClose: () => void; target: ShareTarget; heading: string }) {
  const [st, setSt] = useState<St>({ s: "making" });
  const key = JSON.stringify(target);
  useEffect(() => {
    if (!open) return;
    let live = true;
    setSt({ s: "making" });
    createShare(JSON.parse(key) as ShareTarget)
      .then((r) => { if (live) setSt(r.ok ? { s: "ready", info: r.info, origin: r.origin } : { s: "error", error: r.error }); })
      .catch(() => { if (live) setSt({ s: "error", error: "Couldn't make the link. Check your connection and try again." }); });
    return () => { live = false; };
  }, [open, key]);

  return (
    <Sheet open={open} onClose={onClose} title={heading} wide>
      {st.s === "making" && <p className="py-10 text-center text-text-light dark:text-darkmode-text-light" role="status">Making your link…</p>}
      {st.s === "error" && <p role="alert" className="rounded-lg bg-red-50 px-3 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{st.error}</p>}
      {st.s === "gone" && <p className="py-10 text-center" role="status">The link was deleted.</p>}
      {st.s === "ready" && (
        <>
          <p className="mb-4 text-sm text-text-light dark:text-darkmode-text-light">{st.info.line}. Only the exercises, sets, reps and rest are shared: never your weights, history, body data or email.</p>
          <ShareManage
            info={st.info}
            onInfo={(info) => setSt((cur) => (cur.s === "ready" ? { ...cur, info } : cur))}
            onDeleted={() => { setSt({ s: "gone" }); setTimeout(onClose, 900); }}
            links={<ShareLinks url={`${st.origin ?? window.location.origin}${sharePath(st.info.id)}`} title={st.info.title} kind={st.info.kind} shareId={st.info.id} />}
          />
        </>
      )}
    </Sheet>
  );
}
