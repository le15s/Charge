"use client";

import { useEffect, useState } from "react";

const fmt = (ms: number, timeZone?: string) => new Date(ms).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone });

/** A date that reads right in the viewer's own time zone. The first paint uses UTC (the same on the server and in the browser, so nothing mismatches), then it switches to the viewer's own day. */
export default function LocalDate({ ms }: { ms: number }) {
  const [text, setText] = useState(() => fmt(ms, "UTC"));
  useEffect(() => { setText(fmt(ms)); }, [ms]);
  return <time dateTime={new Date(ms).toISOString()} suppressHydrationWarning>{text}</time>;
}
