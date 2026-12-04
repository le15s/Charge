"use client";

import { loadRemote, REMOTE_ACTIONS, REMOTE_BUTTONS, REMOTE_DEFAULTS, remoteSupported, saveRemote, startRemote, type RemoteAction, type RemoteButton, type RemoteSettings } from "@/lib/earbuds";
import { useEffect, useRef, useState } from "react";

const buttonLabel = (b: RemoteButton) => REMOTE_BUTTONS.find((x) => x.id === b)?.label ?? b;
const actionLabel = (a: RemoteAction) => REMOTE_ACTIONS.find((x) => x.id === a)?.label ?? a;

/** Settings card for the experimental earbud remote. Kept in this browser only: earbuds belong to one phone. */
export default function EarbudRemote() {
  const [cfg, setCfg] = useState<RemoteSettings>(REMOTE_DEFAULTS);
  const [ok, setOk] = useState(true);
  const [last, setLast] = useState<string | null>(null);
  const ref = useRef(cfg);
  useEffect(() => { const c = loadRemote(); ref.current = c; setCfg(c); setOk(remoteSupported()); }, []);
  const change = (next: RemoteSettings) => { ref.current = next; setCfg(next); saveRemote(next); };

  // While the switch is on, this card is the test: it listens to the earbuds and shows what arrived. It changes nothing on the page.
  useEffect(() => {
    if (!cfg.on || !ok) return;
    setLast(null);
    const r = startRemote(() => ref.current, (b, a) => setLast(`${buttonLabel(b)} arrived. In a workout it would: ${actionLabel(a).toLowerCase()}.`));
    r.info("Charge: earbud test");
    const tap = () => r.ensurePlaying();
    window.addEventListener("pointerdown", tap, true);
    return () => { window.removeEventListener("pointerdown", tap, true); r.stop(); };
  }, [cfg.on, ok]);

  if (!ok) return <p className="text-sm text-text-light dark:text-darkmode-text-light" data-testid="earbud-unsupported">This browser cannot receive earbud buttons. Try Chrome on Android, or Safari on iPhone.</p>;
  return (
    <div className="space-y-5" data-testid="earbud-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold text-text-dark dark:text-darkmode-text-dark">Use my earbuds during a workout</p>
          <p className="text-sm text-text-light dark:text-darkmode-text-light">Off by default. Only on this phone.</p>
        </div>
        <button type="button" role="switch" aria-checked={cfg.on} aria-label="Use my earbuds during a workout" data-testid="earbud-switch" onClick={() => change({ ...cfg, on: !cfg.on })}
          className={`group relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors duration-300 ${cfg.on ? "bg-primary dark:bg-darkmode-primary" : "bg-border dark:bg-darkmode-border"}`}>
          <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow-md transition-transform duration-300 ${cfg.on ? "translate-x-5" : ""}`} />
        </button>
      </div>
      <div className="space-y-2 text-sm text-text-light dark:text-darkmode-text-light">
        <p>A website cannot tell the left earbud from the right one. Your earbuds decide what each press sends (open your earbuds&apos; own app: for example right earbud, double press = next track; left earbud, double press = previous track). Charge then turns what it receives into workout actions.</p>
        <p><b>The catch:</b> to receive the buttons, Charge has to act as your phone&apos;s media player while a workout is open. Your music app may pause, and the earbud buttons will control Charge, not your music. Turn this off to get that back.</p>
      </div>
      {cfg.on && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {REMOTE_BUTTONS.map((b) => (
              <div key={b.id}>
                <label htmlFor={`earbud-${b.id}`} className="mb-1 block text-sm font-semibold text-text-dark dark:text-darkmode-text-dark">{b.label} <span className="font-normal text-text-light dark:text-darkmode-text-light">({b.hint})</span></label>
                <select id={`earbud-${b.id}`} data-testid={`earbud-${b.id}`} className="w-full" value={cfg[b.id]} onChange={(e) => change({ ...cfg, [b.id]: e.target.value as RemoteAction })}>
                  {REMOTE_ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
                </select>
              </div>
            ))}
          </div>
          <p role="status" aria-live="polite" className="rounded border border-border px-3 py-2 text-sm dark:border-darkmode-border" data-testid="earbud-last">
            {last ?? "Test: press a button on your earbuds now. If nothing shows here, your earbuds or phone are not sending it to Charge."}
          </p>
        </>
      )}
    </div>
  );
}
