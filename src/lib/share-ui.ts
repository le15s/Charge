/* Sharing: the parts that are safe to ship to the browser (no exercise or recipe data in here; that stays in share.ts on the server). */

export type ShareKind = "workout" | "plan" | "meals";

export const KIND_LABEL: Record<ShareKind, string> = { workout: "Workout", plan: "Plan", meals: "Meals" };
/** Used inside sentences: "a workout", "a training plan", "a week of meals". */
export const KIND_NOUN: Record<ShareKind, string> = { workout: "workout", plan: "training plan", meals: "week of meals" };

export const MAX_TITLE = 80;
export const MAX_NOTE = 300;
/** An item that this many different people reported is hidden from everyone but its author and the admins. */
export const HIDE_AT = 3;
/** "Top rated" uses a Bayesian average so one 5-star vote does not beat fifty 4.8s: (sum + PRIOR * WEIGHT) / (count + WEIGHT). */
export const RANK_PRIOR = 3.5;
export const RANK_WEIGHT = 3;
export const rankScore = (sum: number, count: number) => (sum + RANK_PRIOR * RANK_WEIGHT) / (count + RANK_WEIGHT);
/** The plain average, or null when nobody has rated yet. */
export const avgOf = (sum: number, count: number) => (count > 0 ? sum / count : null);

export const sharePath = (id: string) => "/s/" + id;
export const SHARE_ID_RE = /^[A-Za-z0-9_-]{8,40}$/;

/**
 * Where to go after signing in or signing up when someone arrived from a link: only a /s/<id> path of this site, nothing else.
 * Anything else (another site, another path, a protocol-relative "//evil.com") gives null, so a crafted link cannot send people elsewhere.
 */
export function safeNext(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 60) return null;
  const m = /^\/s\/([A-Za-z0-9_-]{8,40})$/.exec(v);
  return m ? sharePath(m[1]) : null;
}

/** The sentence that goes along with a link in other apps. */
export const shareText = (title: string, kind: ShareKind) => `${title}: a ${KIND_NOUN[kind]} on Charge`;
/** The line a share leaves in a chat (the card above it is drawn from the item itself). */
export const chatLine = (title: string, kind: ShareKind) => `Shared a ${KIND_NOUN[kind]}: ${title}`.slice(0, 200);

/** What the share panel needs to know about one item. */
export type ShareInfo = { id: string; kind: ShareKind; title: string; note: string; published: boolean; line: string; hidden: boolean };

/**
 * Links that open another app's own "share" screen with the link already filled in.
 * Checked against the apps' official documentation: Telegram (t.me/share/url), WhatsApp (wa.me/?text=) and X (x.com/intent/tweet).
 * NOT checked against official documentation, because I could not reach their pages: Facebook (sharer.php?u=), Reddit (submit?url=&title=) and LinkedIn (share-offsite/?url=).
 * mailto: and sms:?&body= are standard but behave differently from phone to phone.
 * Instagram, Snapchat, TikTok and Discord have no web link like this: people reach them through the phone's own share sheet ("Share…") or by copying the link.
 */
export function platformLinks(url: string, title: string, kind: ShareKind): { id: string; label: string; href: string }[] {
  const text = shareText(title, kind);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  const both = encodeURIComponent(`${text} ${url}`);
  return [
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${both}` },
    { id: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}` },
    { id: "email", label: "Email", href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text}\n\n${url}`)}` },
    { id: "sms", label: "Text message", href: `sms:?&body=${both}` },
    { id: "x", label: "X", href: `https://x.com/intent/tweet?text=${t}&url=${u}` },
    { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { id: "reddit", label: "Reddit", href: `https://www.reddit.com/submit?url=${u}&title=${t}` },
    { id: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
  ];
}
