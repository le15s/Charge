/* Dates for the meal planner and for adding a shared week of meals: weeks start on Monday, and a day is written YYYY-MM-DD in the person's own time zone. */
export const isoDay = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const mondayOf = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
export const addDaysTo = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
/** "9 Nov – 15 Nov" */
export const weekLabel = (monday: Date) => `${monday.toLocaleDateString(undefined, { day: "numeric", month: "short" })} – ${addDaysTo(monday, 6).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
