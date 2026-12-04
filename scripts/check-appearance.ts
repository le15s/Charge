/** Checks the themes: every id has its CSS, the preview swatches match the CSS, and the text colours are readable (WCAG AA, 4.5:1). Run: npm run check:appearance */
import { readFileSync } from "node:fs";
import { DEFAULT_THEME, isTheme, THEME_IDS, THEMES, themeOf } from "../src/lib/appearance";

let bad = 0;
const ok = (name: string, cond: boolean, extra = "") => { if (!cond) bad++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? "  [" + extra + "]" : ""}`); };

const css = readFileSync("src/styles/themes.css", "utf8");
const classic = readFileSync("src/styles/classic.css", "utf8");

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const tokens = (sel: string) => {
  const m = css.match(new RegExp(sel.replace(/[.[\]"]/g, "\\$&") + " \\{([^}]*)\\}"));
  if (!m) return null;
  const out: Record<string, string> = {};
  for (const d of m[1].matchAll(/--sk-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) out[d[1]] = d[2];
  return out;
};

ok("the default theme is in the list", isTheme(DEFAULT_THEME) && THEME_IDS.includes(DEFAULT_THEME));
ok("an unknown theme falls back to the default", themeOf("nope") === DEFAULT_THEME && themeOf(null) === DEFAULT_THEME && themeOf("classic") === "classic");
ok("every theme has a card in the picker", THEMES.length === THEME_IDS.length && THEME_IDS.every((id) => THEMES.some((t) => t.id === id)));
ok("Classic has CSS", classic.includes(':root[data-theme="classic"]'));

for (const t of THEMES.filter((x) => x.flat && x.id !== "minimal")) {
  for (const mode of ["light", "dark"] as const) {
    const tk = tokens(`:root[data-theme="${t.id}"]${mode === "dark" ? ".dark" : ""}`);
    ok(`${t.name} ${mode}: tokens exist`, !!tk && ["accent", "accent-text", "ink", "bg", "card", "light", "line", "mute", "text", "text-dark"].every((k) => tk[k]));
    if (!tk) continue;
    const surfaces = [tk.bg, tk.card, tk.light];
    const worst = (fg: string) => Math.min(...surfaces.map((s) => ratio(fg, s)));
    ok(`${t.name} ${mode}: body text reads on page, card and tinted areas`, worst(tk.text) >= 4.5, worst(tk.text).toFixed(2));
    ok(`${t.name} ${mode}: headings read`, worst(tk["text-dark"]) >= 4.5, worst(tk["text-dark"]).toFixed(2));
    ok(`${t.name} ${mode}: grey helper text reads`, worst(tk.mute) >= 4.5, worst(tk.mute).toFixed(2));
    ok(`${t.name} ${mode}: accent used as text reads`, worst(tk["accent-text"]) >= 4.5, worst(tk["accent-text"]).toFixed(2));
    ok(`${t.name} ${mode}: text on an accent button reads`, ratio(tk.ink, tk.accent) >= 4.5, ratio(tk.ink, tk.accent).toFixed(2));
    const sw = mode === "light" ? [t.swatch.lightBg, t.swatch.lightAccent] : [t.swatch.darkBg, t.swatch.darkAccent];
    ok(`${t.name} ${mode}: preview chip matches the CSS`, sw[0].toLowerCase() === tk.bg.toLowerCase() && sw[1].toLowerCase() === tk.accent.toLowerCase(), sw.join(" vs ") + " / " + tk.bg + " " + tk.accent);
  }
}
console.log(bad ? `\n${bad} problem(s)` : "\nall good");
process.exit(bad ? 1 : 0);
