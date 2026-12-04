"use client";

import { authClient } from "@/lib/auth-client";
import { ago, describeDevice } from "@/lib/devices";
import { useCallback, useEffect, useState } from "react";

type Row = { token: string; createdAt: number; updatedAt: number; userAgent: string | null };

/** Every device this account is logged in on. The same account can be logged in on as many devices as you like; here you can end any of them. */
export default function SessionsCard() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [list, me] = await Promise.all([authClient.listSessions(), authClient.getSession()]);
    setCurrent(me.data?.session.token ?? null);
    if (list.error || !list.data) { setMsg("The list of devices could not be loaded. Check your connection and reload."); return; }
    setRows(list.data.map((s) => ({ token: s.token, createdAt: new Date(s.createdAt).getTime(), updatedAt: new Date(s.updatedAt).getTime(), userAgent: s.userAgent ?? null })).sort((a, b) => b.updatedAt - a.updatedAt));
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function out(r: Row, name: string) {
    setBusy(true); setMsg("");
    const res = await authClient.revokeSession({ token: r.token });
    setBusy(false);
    setMsg(res.error ? "Could not sign that device out. Try again." : `${name} was signed out.`);
    await load();
  }
  async function outOthers() {
    setBusy(true); setMsg("");
    const res = await authClient.revokeOtherSessions();
    setBusy(false);
    setMsg(res.error ? "Could not sign the other devices out. Try again." : "All your other devices were signed out.");
    await load();
  }

  const others = (rows ?? []).filter((r) => r.token !== current).length;
  return (
    <div data-testid="devices-card" className="space-y-4">
      {rows === null ? <p className="text-sm text-text-light dark:text-darkmode-text-light">{msg || "Loading…"}</p> : (
        <ul className="divide-y divide-border border border-border dark:divide-darkmode-border dark:border-darkmode-border">
          {rows.map((r) => {
            const d = describeDevice(r.userAgent), here = r.token === current;
            return (
              <li key={r.token} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-text-dark dark:text-darkmode-text-dark">{d.label} <span className="font-normal text-text-light dark:text-darkmode-text-light">({d.kind})</span>{here && <span className="ml-2 text-xs font-semibold uppercase tracking-wide">This device</span>}</p>
                  <p className="text-sm text-text-light dark:text-darkmode-text-light">Last active {ago(r.updatedAt)}. Logged in {new Date(r.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}.</p>
                </div>
                {!here && <button type="button" className="btn btn-outline-primary btn-sm" disabled={busy} aria-label={`Sign out ${d.label}`} onClick={() => out(r, d.label)}>Sign out</button>}
              </li>
            );
          })}
        </ul>
      )}
      {others > 0 && <button type="button" className="btn btn-outline-primary btn-sm" disabled={busy} onClick={outOthers}>Sign out all other devices</button>}
      {msg && rows !== null && <p role="status" className="text-sm">{msg}</p>}
    </div>
  );
}
