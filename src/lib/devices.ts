/** Turns a browser's user-agent text into words a person recognises ("Chrome on Android"). Rough on purpose: it only has to tell devices apart. */
export type DeviceInfo = { label: string; kind: "phone" | "tablet" | "computer" };

export function describeDevice(ua: string | null | undefined): DeviceInfo {
  const s = ua ?? "";
  if (!s) return { label: "Unknown device", kind: "computer" };
  const os = /iPad/i.test(s) ? "iPad" : /iPhone|iPod/i.test(s) ? "iPhone" : /Android/i.test(s) ? "Android" : /Windows/i.test(s) ? "Windows" : /Mac OS X|Macintosh/i.test(s) ? "Mac" : /CrOS/i.test(s) ? "ChromeOS" : /Linux|X11/i.test(s) ? "Linux" : "";
  const browser = /Edg(e|A|iOS)?\//i.test(s) ? "Edge" : /OPR\/|Opera/i.test(s) ? "Opera" : /Firefox|FxiOS/i.test(s) ? "Firefox" : /SamsungBrowser/i.test(s) ? "Samsung Internet" : /Chrome|CriOS/i.test(s) ? "Chrome" : /Safari/i.test(s) ? "Safari" : "";
  const tablet = /iPad/i.test(s) || (/Android/i.test(s) && !/Mobile/i.test(s));
  const phone = !tablet && /iPhone|iPod|Android.*Mobile|Mobile/i.test(s);
  const kind = tablet ? "tablet" : phone ? "phone" : "computer";
  const label = browser && os ? `${browser} on ${os}` : browser || os || "Unknown device";
  return { label, kind };
}

/** "just now", "5 min ago", "3 h ago", "2 days ago" */
export function ago(ms: number, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - ms) / 60000));
  if (m < 2) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}
