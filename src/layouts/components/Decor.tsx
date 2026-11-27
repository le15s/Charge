import type { ReactNode } from "react";

export type Tone = "red" | "blue" | "yellow" | "green" | "steel" | "accent";

/** The old tone names still exist because other code passes them; they are all plain ink now. */
export const BG: Record<Tone, string> = {
  accent: "bg-primary dark:bg-darkmode-primary",
  red: "bg-primary dark:bg-darkmode-primary",
  blue: "bg-primary dark:bg-darkmode-primary",
  yellow: "bg-primary dark:bg-darkmode-primary",
  green: "bg-primary dark:bg-darkmode-primary",
  steel: "bg-text-light dark:bg-darkmode-text-light",
};

/* The weight-plate drawings, the ambient background plates and the plate stack used to decorate every page.
   The look is plain now, so these render nothing. Their props are kept so older call sites still compile. */
export function PlateMark(_props: { tone?: Tone; className?: string; spin?: "slow" | "slow-rev"; color?: number }) {
  return null;
}
export function AmbientPlates() {
  return null;
}
export function PlateStack(_props: { tone?: Tone; className?: string }) {
  return null;
}

/** A section title with a thin rule after it. */
export function SectionTitle({ children, id }: { children: ReactNode; id?: string; tone?: Tone }) {
  return (
    <div className="mb-4 flex items-center gap-4">
      <h2 id={id} className="h5 shrink-0">{children}</h2>
      <span aria-hidden className="h-px grow bg-border dark:bg-darkmode-border" />
    </div>
  );
}
