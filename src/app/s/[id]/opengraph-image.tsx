import { KIND_LABEL } from "@/lib/share-ui";
import { loadShared } from "@/lib/shared-items";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/* The picture that other apps draw when a share link is pasted into them (WhatsApp, Discord, X, Slack...). Made on request, because it reads the database. */
export const alt = "A workout, training plan or week of meals shared on Charge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

const INK = "#0a0a0a";
const TEXT = "#fafafa";
const MUTED = "#a3a3a3";

/** Satori (the drawing engine) reads TTF, OTF and WOFF files, not WOFF2. Each file is named in full so the host copies it with the site. */
async function fonts() {
  const [bold, regular] = await Promise.all([
    readFile(join(process.cwd(), "assets/og/instrument-sans-latin-700-normal.woff")).catch(() => null),
    readFile(join(process.cwd(), "assets/og/instrument-sans-latin-400-normal.woff")).catch(() => null),
  ]);
  const list: { name: string; data: Buffer; weight: 400 | 700; style: "normal" }[] = [];
  if (bold) list.push({ name: "Sans", data: bold, weight: 700, style: "normal" });
  if (regular) list.push({ name: "Sans", data: regular, weight: 400, style: "normal" });
  return list;
}

const titleSize = (n: number) => (n <= 12 ? 120 : n <= 20 ? 96 : n <= 34 ? 78 : n <= 50 ? 64 : 54);

function Mark() {
  return (
    <svg width="84" height="54" viewBox="0 0 28 18">
      <rect x="0" y="8" width="28" height="2" fill={TEXT} />
      <rect x="5" y="1" width="3" height="16" fill={TEXT} />
      <rect x="20" y="1" width="3" height="16" fill={TEXT} />
    </svg>
  );
}

function Star({ on }: { on: boolean }) {
  return (
    <svg width="38" height="38" viewBox="0 0 24 24" style={{ marginRight: 4 }}>
      <polygon points="12,2 15.1,8.6 22.3,9.3 16.9,14.1 18.5,21.2 12,17.5 5.5,21.2 7.1,14.1 1.7,9.3 8.9,8.6" fill={on ? "#fafafa" : "#3a3a3a"} />
    </svg>
  );
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = await loadShared(id).catch(() => null);
  // a link that is wrong, deleted or taken down after reports gets the plain picture: never any details
  const shown = rec && !rec.hidden ? rec : null;
  const title = shown ? shown.title : "Shared on Charge";
  const line = shown ? shown.line : "Workouts, training plans and meals from people who train.";
  const rounded = shown?.avg != null ? Math.round(shown.avg) : 0;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "52px 72px 56px", background: INK, color: TEXT, fontFamily: "Sans" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <Mark />
            <div style={{ display: "flex", marginLeft: 22, fontWeight: 700, fontSize: 44, letterSpacing: 9, textTransform: "uppercase" }}>Charge</div>
          </div>
          {shown && <div style={{ display: "flex", border: "2px solid #fafafa", color: TEXT, fontWeight: 700, fontSize: 26, letterSpacing: 3, textTransform: "uppercase", padding: "10px 26px" }}>{KIND_LABEL[shown.kind]}</div>}
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontWeight: 700, fontSize: titleSize(title.length), lineHeight: 1.05, letterSpacing: -2 }}>{title}</div>
          <div style={{ display: "flex", marginTop: 22, fontSize: 34, color: MUTED }}>{line}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 700 }}>{shown ? `by @${shown.author}` : "charge · workouts, food and stock"}</div>
          {shown && (
            <div style={{ display: "flex", alignItems: "center", fontSize: 32, color: MUTED }}>
              {shown.avg != null ? (
                <div style={{ display: "flex", alignItems: "center" }}>
                  <div style={{ display: "flex", marginRight: 14 }}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} on={n <= rounded} />)}</div>
                  <div style={{ display: "flex", color: TEXT, fontWeight: 700 }}>{shown.avg.toFixed(1)}</div>
                  <div style={{ display: "flex", marginLeft: 12 }}>{`· ${shown.count} ${shown.count === 1 ? "rating" : "ratings"}`}</div>
                </div>
              ) : (
                <div style={{ display: "flex" }}>No ratings yet</div>
              )}
            </div>
          )}
        </div>
      </div>
    ),
    { ...size, fonts: await fonts() },
  );
}
