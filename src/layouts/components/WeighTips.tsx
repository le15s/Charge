"use client";

/** How to weigh in, in a few lines (Cleveland Clinic's advice). Folded away so it does not get in the way. */
export function WeighTips({ id }: { id: string }) {
  return (
    <details className="mt-3 text-sm" data-testid="weigh-tips">
      <summary className="cursor-pointer font-medium underline">How to weigh in so the number means something</summary>
      <ul id={id} className="mt-2 list-disc space-y-1 pl-5 text-text-light dark:text-darkmode-text-light">
        <li><b>First thing in the morning</b>, after the toilet and before you eat or drink. Weight is lowest then, and it is the same moment every day.</li>
        <li>Same scale, on a hard flat floor (not carpet), in the same light clothes or none.</li>
        <li>One reading moves a kilo or more from day to day with water, salt and food, so ignore single days. Charge shows the 7-day average and the weekly pace.</li>
        <li>Weighed later in the day? Log it, but untick &ldquo;First thing in the morning&rdquo;: it is kept but left out of the trend.</li>
      </ul>
      <p className="mt-2 text-xs text-text-light dark:text-darkmode-text-light">Source: Cleveland Clinic, &ldquo;When is the best time to weigh yourself?&rdquo;</p>
    </details>
  );
}

export function MorningCheck({ id, checked, onChange }: { id: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="mt-3 flex items-start gap-2 text-sm">
      <input id={id} type="checkbox" className="mt-1 h-4 w-4" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span><b>First thing in the morning</b>, before eating or drinking<span className="block text-xs text-text-light dark:text-darkmode-text-light">Only these weigh-ins count in your trend.</span></span>
    </label>
  );
}
