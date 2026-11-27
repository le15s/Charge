"use client";

import { createDirectChat, listChats, sendShareToChat, type ChatSummary, type Person } from "@/lib/chat-client";
import { platformLinks, shareText, type ShareKind } from "@/lib/share-ui";
import { useEffect, useId, useRef, useState } from "react";
import { FiCheck, FiCopy, FiMessageCircle, FiShare2 } from "react-icons/fi";
import { Avatar, pingChats } from "./ChatBits";
import PeoplePicker from "./PeoplePicker";
import { copyText } from "./ShareBits";

/** Put the link in a message in Charge: pick one of your chats, or someone new. */
function SendInChat({ shareId }: { shareId: string }) {
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [state, setState] = useState<Record<string, "sending" | "sent">>({});
  const [error, setError] = useState("");
  const [find, setFind] = useState(false);

  async function load() { try { setChats(await listChats()); } catch { setError("Couldn't load your chats."); } }
  function toggle() { const next = !open; setOpen(next); if (next && !chats) void load(); }
  async function sendTo(chatId: string) {
    setError(""); setState((s) => ({ ...s, [chatId]: "sending" }));
    const r = await sendShareToChat(chatId, shareId).catch(() => null);
    if (!r || !r.ok) {
      setState((s) => { const n = { ...s }; delete n[chatId]; return n; });
      setError(r && !r.ok ? r.error : "Couldn't send it. Check your connection and try again.");
      return;
    }
    setState((s) => ({ ...s, [chatId]: "sent" })); pingChats();
  }
  async function toPerson(p: Person) {
    setError("");
    const c = await createDirectChat(p.id).catch(() => null);
    if (!c || !c.ok) { setError(c && !c.ok ? c.error : "Couldn't start the chat. Try again."); return; }
    setFind(false);
    await sendTo(c.id);
    void load();
  }

  return (
    <div className="mt-4">
      <button type="button" onClick={toggle} aria-expanded={open} className="btn btn-outline-primary w-full"><FiMessageCircle aria-hidden className="mr-2 inline" />Send in a Charge chat</button>
      {open && (
        <div className="mt-3 rounded-2xl border border-border p-3 dark:border-darkmode-border">
          {!chats ? <p className="py-3 text-center text-sm text-text-light dark:text-darkmode-text-light">Loading your chats…</p> : chats.length === 0 ? (
            <p className="py-2 text-sm text-text-light dark:text-darkmode-text-light">You have no chats yet. Message someone new to start one.</p>
          ) : (
            <ul className="max-h-56 space-y-1 overflow-y-auto" aria-label="Your chats">
              {chats.map((c) => {
                const st = state[c.id];
                return (
                  <li key={c.id}>
                    <button type="button" disabled={!!st} onClick={() => void sendTo(c.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-light disabled:opacity-80 dark:hover:bg-darkmode-light">
                      <Avatar name={c.title} group={c.kind === "group"} size={36} />
                      <span className="min-w-0 grow truncate font-semibold text-text-dark dark:text-darkmode-text-dark">{c.kind === "direct" ? "@" : ""}{c.title}</span>
                      <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary dark:text-darkmode-primary">{st === "sent" ? <><FiCheck aria-hidden />Sent</> : st === "sending" ? "Sending…" : "Send"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" onClick={() => setFind((f) => !f)} aria-expanded={find} className="mt-2 text-sm font-semibold underline">Message someone new</button>
          {find && <div className="mt-2"><PeoplePicker selected={[]} onToggle={(p) => void toPerson(p)} onlyOne /></div>}
          <p role="status" className="sr-only">{Object.values(state).includes("sent") ? "Sent." : ""}</p>
          {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700 dark:text-red-300">{error}</p>}
        </div>
      )}
    </div>
  );
}

/**
 * Everything for passing the link on: copy it, the phone's own share sheet (which reaches Instagram, Snapchat, TikTok, Discord and every other app installed),
 * buttons for the apps that have a "share this link" address, and a message inside Charge.
 */
export default function ShareLinks({ url, title, kind, shareId, canChat = true }: { url: string; title: string; kind: ShareKind; shareId: string; canChat?: boolean }) {
  const uid = useId();
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const [canShare, setCanShare] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function"); }, []);

  async function copy() {
    const ok = await copyText(url, field.current);
    setCopied(ok ? "yes" : "no"); setTimeout(() => setCopied(""), 2400);
  }
  async function nativeShare() {
    try { await navigator.share({ title, text: shareText(title, kind), url }); } catch { /* closed without choosing an app */ }
  }

  return (
    <div>
      <label htmlFor={`${uid}-link`} className="mb-1.5 block text-sm font-semibold text-text-dark dark:text-darkmode-text-dark">Link</label>
      <div className="flex gap-2">
        <input ref={field} id={`${uid}-link`} readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="form-input min-w-0 grow !py-2.5 text-sm" />
        <button type="button" onClick={() => void copy()} className="btn btn-primary btn-sm shrink-0 !px-4"><FiCopy aria-hidden className="mr-1.5 inline" />{copied === "yes" ? "Copied" : "Copy"}</button>
      </div>
      <p role="status" className="mt-1 min-h-5 text-sm text-text-light dark:text-darkmode-text-light">{copied === "yes" ? "Link copied." : copied === "no" ? "Couldn't copy. Select the link above and copy it." : ""}</p>

      {canShare && <button type="button" onClick={() => void nativeShare()} className="btn btn-primary mb-3 w-full"><FiShare2 aria-hidden className="mr-2 inline" />Share…</button>}

      <ul className="grid grid-cols-2 gap-2" aria-label="Share with">
        {platformLinks(url, title, kind).map((p) => (
          <li key={p.id}>
            <a href={p.href} target={p.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="chip-btn w-full justify-center !py-2.5 text-sm font-semibold">{p.label}</a>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-text-light dark:text-darkmode-text-light">Instagram, Snapchat, TikTok and Discord don&apos;t have a share button for websites. On a phone, tap <b>Share…</b> and pick the app. On a computer, copy the link and paste it in a message there.</p>

      {canChat && <SendInChat shareId={shareId} />}
    </div>
  );
}
