"use client";

import { exerciseImage, hasPhotos } from "@/lib/labels";
import { useReducedMotion } from "motion/react";
import { useState } from "react";

type View = "loop" | "one" | "two";

/**
 * The two photos of an exercise shown one after the other, like a tiny animation. There is a pause button, and you can look at each
 * position on its own. The swap is a CSS fade (opacity only). People who ask for less motion get still photos and the two position buttons.
 * Use key={id} so a new exercise starts from the beginning.
 */
export default function ExerciseDemo({ id, name }: { id: string; name: string }) {
  const reduce = useReducedMotion();
  const [view, setView] = useState<View>("loop");
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const shown: View = reduce && view === "loop" ? "one" : view;
  const playing = shown === "loop" && !paused;

  if (failed || !hasPhotos(id)) {
    return (
      <div className="demo-frame grid place-items-center p-6 text-center text-sm" data-testid="ex-demo-empty">
        <p>{failed ? "The photos could not be loaded. Check your connection, or use the video search below." : "There are no photos for this exercise. Use the video search below to see how it is done."}</p>
      </div>
    );
  }

  const btn = (on: boolean) => `rounded-full px-3.5 py-1.5 text-sm font-semibold transition duration-200 active:scale-95 ${on ? "bg-primary text-white dark:bg-darkmode-primary dark:text-text-dark" : "bg-light text-text-dark hover:bg-border dark:bg-darkmode-light dark:text-darkmode-text-dark dark:hover:bg-darkmode-border"}`;
  return (
    <figure className="demo m-0" data-view={shown} data-paused={paused ? "true" : undefined} data-testid="ex-demo">
      <div className="demo-frame">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="demo-a" src={exerciseImage(id, 0)} alt={`${name}: position 1`} width={850} height={567} decoding="async" onError={() => setFailed(true)} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="demo-b" src={exerciseImage(id, 1)} alt={`${name}: position 2`} width={850} height={567} decoding="async" onError={() => setFailed(true)} />
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-2">
        {!reduce && (
          <button type="button" className={btn(false)} onClick={() => { if (playing) setPaused(true); else { setView("loop"); setPaused(false); } }} data-testid="demo-toggle">
            {playing ? "Pause" : "Play"}
          </button>
        )}
        <button type="button" className={btn(shown === "one")} aria-pressed={shown === "one"} onClick={() => setView("one")}>Position 1</button>
        <button type="button" className={btn(shown === "two")} aria-pressed={shown === "two"} onClick={() => setView("two")}>Position 2</button>
        <span className="text-xs text-text-light dark:text-darkmode-text-light">Two photos of the same move.</span>
      </figcaption>
    </figure>
  );
}
