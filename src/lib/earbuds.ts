"use client";

/**
 * Earbud remote (experimental, off by default, per device).
 *
 * A website cannot see which earbud was pressed. The earbuds themselves decide what each press sends (usually "next track",
 * "previous track" or "play/pause"; the earbuds' own app sets which bud sends which). The phone passes those to whichever app is the
 * current media player. So for Charge to receive them it has to be the media player: it plays a silent sound and registers handlers.
 * Side effect, told to the person in Settings: while this is on, the earbud buttons control Charge and not the music app.
 */
export type RemoteAction = "advance" | "done" | "skip" | "plus15" | "minus15" | "none";
export type RemoteButton = "next" | "prev" | "play";
export type RemoteSettings = { on: boolean; next: RemoteAction; prev: RemoteAction; play: RemoteAction };

export const REMOTE_ACTIONS: { id: RemoteAction; label: string }[] = [
  { id: "advance", label: "Next step: skip the rest, or mark the next set done" },
  { id: "done", label: "Mark the next set done" },
  { id: "skip", label: "Skip the rest timer" },
  { id: "plus15", label: "Add 15 seconds to the rest" },
  { id: "minus15", label: "Take 15 seconds off the rest" },
  { id: "none", label: "Do nothing" },
];
export const REMOTE_BUTTONS: { id: RemoteButton; label: string; hint: string }[] = [
  { id: "next", label: "Next track", hint: "usually a double press" },
  { id: "prev", label: "Previous track", hint: "usually a triple press" },
  { id: "play", label: "Play / pause", hint: "usually a single press" },
];
export const REMOTE_DEFAULTS: RemoteSettings = { on: false, next: "advance", prev: "plus15", play: "none" };
export const REMOTE_KEY = "charge-earbuds";

const isAction = (v: unknown): v is RemoteAction => REMOTE_ACTIONS.some((a) => a.id === v);
export function loadRemote(): RemoteSettings {
  try {
    const o = JSON.parse(localStorage.getItem(REMOTE_KEY) || "{}") as Partial<RemoteSettings>;
    return { on: o.on === true, next: isAction(o.next) ? o.next : REMOTE_DEFAULTS.next, prev: isAction(o.prev) ? o.prev : REMOTE_DEFAULTS.prev, play: isAction(o.play) ? o.play : REMOTE_DEFAULTS.play };
  } catch { return REMOTE_DEFAULTS; }
}
export function saveRemote(s: RemoteSettings) { try { localStorage.setItem(REMOTE_KEY, JSON.stringify(s)); } catch { /* blocked: the choice lasts until the page closes */ } }
export const remoteSupported = () => typeof navigator !== "undefined" && "mediaSession" in navigator && typeof Audio !== "undefined";

/** ten seconds of silence as a WAV file (long enough for phones to treat it as real media) */
function silence(): string {
  const rate = 8000, n = rate * 10, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
  new Uint8Array(buf, 44).fill(128);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

export type Remote = {
  /** call from a tap or key press: phones only let a page play sound after one */
  ensurePlaying: () => void;
  /** what the lock screen shows */
  info: (title: string, artist?: string) => void;
  stop: () => void;
};

/** Become the media player and report every button press as (button, the action the person chose for it). */
export function startRemote(settings: () => RemoteSettings, onPress: (button: RemoteButton, action: RemoteAction) => void): Remote {
  const audio = new Audio(); audio.loop = true; audio.src = silence();
  let last = 0, stopped = false;
  const fire = (b: RemoteButton) => {
    const t = Date.now(); if (t - last < 350) return; last = t; // some phones send one press twice
    const s = settings(); onPress(b, s[b]);
  };
  const ms = navigator.mediaSession;
  const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => { try { ms.setActionHandler(a, h); } catch { /* this action is not supported here */ } };
  const ensurePlaying = () => { if (stopped) return; audio.play().then(() => { try { ms.playbackState = "playing"; } catch { /* ignore */ } }).catch(() => { /* waits for the next tap */ }); };
  set("nexttrack", () => fire("next"));
  set("previoustrack", () => fire("prev"));
  // pause and play both mean "the play/pause button": the silent sound keeps running so Charge stays the player
  set("pause", () => { fire("play"); ensurePlaying(); });
  set("play", () => { fire("play"); ensurePlaying(); });
  ensurePlaying();
  return {
    ensurePlaying,
    info: (title, artist = "Charge") => { try { ms.metadata = new MediaMetadata({ title, artist, album: "Workout" }); } catch { /* ignore */ } },
    stop: () => {
      stopped = true; audio.pause();
      set("nexttrack", null); set("previoustrack", null); set("pause", null); set("play", null);
      try { ms.playbackState = "none"; ms.metadata = null; } catch { /* ignore */ }
      URL.revokeObjectURL(audio.src); audio.removeAttribute("src"); audio.load();
    },
  };
}
