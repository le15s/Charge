"use client";

import type { SectionId } from "@/lib/sections";

/** The scenery behind each section is gone: every page sits on the plain page colour. Kept so older imports still work. */
export function AmbientDecor(_props: { section: SectionId }) {
  return null;
}
