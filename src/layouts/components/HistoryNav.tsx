import Link from "next/link";

export type HistoryView = "log" | "calendar" | "records" | "trends" | "review";
const VIEWS: [HistoryView, string][] = [["log", "Log"], ["calendar", "Calendar"], ["records", "Records"], ["trends", "Weekly totals"], ["review", "Review"]];

/** The ways to look at your finished workouts. The open one is marked with aria-current and a filled chip. */
export default function HistoryNav({ view }: { view: HistoryView }) {
  return (
    <nav aria-label="History views" className="hist-nav">
      {VIEWS.map(([k, label]) => (
        <Link key={k} href={k === "log" ? "/history" : `/history?view=${k}`} className="atlas-chip" aria-current={view === k ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
