import Link from "next/link";

/** Charge wordmark: a small barbell and the name in plain capitals. One colour, whatever the theme. */
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2.5 text-text-dark dark:text-darkmode-text-dark ${className}`} aria-label="Charge home">
      <svg width="28" height="18" viewBox="0 0 28 18" aria-hidden="true" className="shrink-0" fill="currentColor">
        <rect x="0" y="8" width="28" height="2" />
        <rect x="5" y="1" width="3" height="16" />
        <rect x="20" y="1" width="3" height="16" />
      </svg>
      <span className="text-[1.05rem] font-bold uppercase leading-none tracking-[0.18em]">Charge</span>
    </Link>
  );
}
