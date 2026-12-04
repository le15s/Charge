"use client";

import { applyAppearance, themeOf, THEME_IDS } from "@/lib/appearance";
import { useEffect } from "react";

/**
 * Puts the account's saved look on the page. The inline script runs while the page is being read, before anything is painted,
 * so a new device shows the right theme straight away; the effect keeps it right after the page is live and after a change.
 */
export default function AppearanceSync({ theme, photosMono }: { theme: string; photosMono: boolean }) {
  const t = themeOf(theme);
  useEffect(() => { applyAppearance(t, photosMono); }, [t, photosMono]);
  const boot = `(function(){var e=document.documentElement,l=${JSON.stringify(THEME_IDS)};e.dataset.theme=l.indexOf(${JSON.stringify(t)})>-1?${JSON.stringify(t)}:"minimal";e.dataset.photos=${JSON.stringify(photosMono ? "mono" : "color")}})()`;
  return <script dangerouslySetInnerHTML={{ __html: boot }} />;
}
