"use client";

import { AREA_LABEL, areasMentioned, type Limits } from "@/lib/limits";

/**
 * Under the free-text injury note: when the note names a body area that is still set to Fine, offer to mark it Careful.
 * The note itself is only kept for the person; this is the part of it the site can act on, and it never changes anything by itself.
 */
export default function NoteHints({ text, limits, onChange }: { text: string; limits: Limits; onChange: (v: Limits) => void }) {
  const hints = areasMentioned(text).filter((a) => !limits[a]);
  return (
    <>
      {hints.length > 0 && (
        <ul className="mt-2 space-y-1.5 text-sm" data-testid="note-hints" aria-live="polite">
          {hints.map((a) => (
            <li key={a}>Your note mentions {AREA_LABEL[a].toLowerCase()}, which is set to Fine. <button type="button" className="font-bold underline decoration-2 underline-offset-4" onClick={() => onChange({ ...limits, [a]: "careful" })}>Mark {AREA_LABEL[a].toLowerCase()} as Careful</button></li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm text-text-light dark:text-darkmode-text-light">This note is only kept with your profile: the site cannot read free text. What changes your workouts is the list of body areas above.</p>
    </>
  );
}
