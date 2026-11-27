"use client";

import { deleteShare, setPublished, updateShare } from "@/app/actions/share";
import { KIND_NOUN, MAX_NOTE, MAX_TITLE, type ShareInfo } from "@/lib/share-ui";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Switch } from "./ShareBits";

/**
 * What the person who shared something can change: its name, a note, whether it is in the Hub, and stopping the sharing.
 * `links` (the copy / share buttons) goes between the name and the Hub switch.
 */
export default function ShareManage({ info, onInfo, onDeleted, links }: { info: ShareInfo; onInfo: (i: ShareInfo) => void; onDeleted: () => void; links?: ReactNode }) {
  const uid = useId();
  const [title, setTitle] = useState(info.title);
  const [note, setNote] = useState(info.note);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const flash = (t: string) => { setStatus(t); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setStatus(""), 2600); };

  async function saveText() {
    if (title.trim() === info.title && note.trim() === info.note) return;
    setError("");
    const r = await updateShare(info.id, { title, note }).catch(() => null);
    if (!r || !r.ok) { setError(r && !r.ok ? r.error : "Couldn't save. Try again."); return; }
    setTitle(r.title); setNote(r.note); onInfo({ ...info, title: r.title, note: r.note }); flash("Saved");
  }
  async function toggle(on: boolean) {
    setBusy(true); setError("");
    const r = await setPublished(info.id, on).catch(() => null);
    setBusy(false);
    if (!r || !r.ok) { setError(r && !r.ok ? r.error : "Couldn't change that. Try again."); return; }
    onInfo({ ...info, published: r.published }); flash(r.published ? "Published in the Hub." : "Taken out of the Hub.");
  }
  async function remove() {
    setBusy(true); setError("");
    const r = await deleteShare(info.id).catch(() => null);
    setBusy(false);
    if (!r || !r.ok) { setError(r && !r.ok ? r.error : "Couldn't delete it. Try again."); return; }
    onDeleted();
  }

  const label = "mb-1.5 block text-sm font-semibold text-text-dark dark:text-darkmode-text-dark";
  return (
    <div className="space-y-5">
      <div>
        <label htmlFor={`${uid}-title`} className={label}>Name</label>
        <input id={`${uid}-title`} value={title} maxLength={MAX_TITLE} onChange={(e) => setTitle(e.target.value)} onBlur={() => void saveText()} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className="form-input" />
      </div>

      {links}

      <div className="flex items-start gap-4 rounded-2xl border border-border p-4 dark:border-darkmode-border">
        <div className="min-w-0 grow">
          <p className="font-semibold text-text-dark dark:text-darkmode-text-dark" id={`${uid}-pub`}>Publish in the Hub</p>
          <p className="mt-0.5 text-sm text-text-light dark:text-darkmode-text-light">{info.hidden ? "People reported this, so it is hidden from the Hub." : "Everyone on Charge can find it in Community, then Hub, save a copy and rate it. Your username shows with it. Take it out whenever you like."}</p>
        </div>
        <Switch on={info.published} onChange={(v) => void toggle(v)} label="Publish in the Hub" disabled={busy || info.hidden} />
      </div>

      <div>
        <label htmlFor={`${uid}-note`} className={label}>Note <span className="font-normal text-text-light dark:text-darkmode-text-light">(optional, shown with it)</span></label>
        <textarea id={`${uid}-note`} rows={2} value={note} maxLength={MAX_NOTE} onChange={(e) => setNote(e.target.value)} onBlur={() => void saveText()} placeholder={`Who is this ${KIND_NOUN[info.kind]} for? How should they use it?`} className="form-input resize-none" />
        {note.length > MAX_NOTE - 60 && <p className="mt-1 text-right text-xs tabular-nums text-text-light dark:text-darkmode-text-light">{note.length}/{MAX_NOTE}</p>}
      </div>

      <p role="status" className="min-h-5 text-sm font-medium text-text-dark dark:text-darkmode-text-dark">{status}</p>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}

      <div className="border-t border-border pt-4 dark:border-darkmode-border">
        {!confirm ? (
          <button type="button" onClick={() => setConfirm(true)} className="text-sm font-semibold text-red-700 underline dark:text-red-300">Stop sharing</button>
        ) : (
          <div className="rounded-2xl bg-red-50 p-4 dark:bg-red-950/60">
            <p className="text-sm text-red-900 dark:text-red-100">This deletes the link and its ratings. Anyone who has the link will see that it is gone. The {KIND_NOUN[info.kind]} in your own account stays.</p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => void remove()} className="btn btn-sm !bg-red-700 !text-white">Delete the link</button>
              <button type="button" onClick={() => setConfirm(false)} className="btn btn-outline-primary btn-sm">Keep it</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
