/**
 * How the app looks: a theme (the colours and the shape of things) and a choice about exercise photos.
 * Light or dark is separate and still handled by next-themes, so every theme has a light and a dark version.
 * Client-safe: no server imports. The ids are what gets saved on the profile and put on <html data-theme="…">.
 */
export const THEME_IDS = ["minimal", "classic", "ocean", "forest", "ember", "violet"] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const DEFAULT_THEME: ThemeId = "minimal";

export type ThemeInfo = {
  id: ThemeId;
  name: string;
  blurb: string;
  /** a few colours for the preview chip: page, card, accent (light), page, accent (dark) */
  swatch: { lightBg: string; lightAccent: string; darkBg: string; darkAccent: string };
  /** true for themes that keep the flat, square look and only change colours */
  flat: boolean;
};

export const THEMES: ThemeInfo[] = [
  { id: "minimal", name: "Minimal", blurb: "Black and white, square edges, thin lines.", flat: true, swatch: { lightBg: "#ffffff", lightAccent: "#0a0a0a", darkBg: "#0a0a0a", darkAccent: "#fafafa" } },
  { id: "classic", name: "Classic", blurb: "The earlier look: a colour for each section, rounded cards, soft shadows, bolder headings.", flat: false, swatch: { lightBg: "#e6e9ed", lightAccent: "#d7262e", darkBg: "#0c0e11", darkAccent: "#ff5a5f" } },
  { id: "ocean", name: "Ocean", blurb: "Minimal shapes with a blue accent.", flat: true, swatch: { lightBg: "#f3f7fc", lightAccent: "#1d4ed8", darkBg: "#0a1020", darkAccent: "#7aa2ff" } },
  { id: "forest", name: "Forest", blurb: "Minimal shapes with a green accent.", flat: true, swatch: { lightBg: "#f3f8f4", lightAccent: "#166534", darkBg: "#09120c", darkAccent: "#4ade80" } },
  { id: "ember", name: "Ember", blurb: "Minimal shapes with a warm orange accent.", flat: true, swatch: { lightBg: "#fcf6f1", lightAccent: "#b03a0a", darkBg: "#140d08", darkAccent: "#fb923c" } },
  { id: "violet", name: "Violet", blurb: "Minimal shapes with a purple accent.", flat: true, swatch: { lightBg: "#f7f5fd", lightAccent: "#6d28d9", darkBg: "#0e0b18", darkAccent: "#a78bfa" } },
];

export const isTheme = (v: unknown): v is ThemeId => typeof v === "string" && (THEME_IDS as readonly string[]).includes(v);
export const themeOf = (v: unknown): ThemeId => (isTheme(v) ? v : DEFAULT_THEME);

/** the two browser-side keys that let the page show the right look before the account has loaded */
export const THEME_KEY = "charge-theme";
export const PHOTOS_KEY = "charge-photos";

/** Put the look on <html> right now (and remember it in this browser so the next page load starts right). */
export function applyAppearance(theme: ThemeId, photosMono: boolean) {
  if (typeof document === "undefined") return;
  const el = document.documentElement;
  el.dataset.theme = theme;
  el.dataset.photos = photosMono ? "mono" : "color";
  try { localStorage.setItem(THEME_KEY, theme); localStorage.setItem(PHOTOS_KEY, photosMono ? "mono" : "color"); } catch { /* storage can be blocked: the look still applies for this visit */ }
}

/**
 * Runs in <head> before the page paints, so there is no flash of the wrong look.
 * Reads only the two keys above and only ever writes values from the fixed lists.
 */
export const BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}"),p=localStorage.getItem("${PHOTOS_KEY}"),e=document.documentElement;e.dataset.theme=${JSON.stringify(THEME_IDS)}.indexOf(t)>-1?t:"${DEFAULT_THEME}";e.dataset.photos=p==="mono"?"mono":"color"}catch(_){var d=document.documentElement;d.dataset.theme="${DEFAULT_THEME}";d.dataset.photos="color"}})()`;
