// The Content-Security-Policy in next.config.mjs must allow every server the browser itself contacts, or that feature breaks silently.
// Run: npm run check:csp
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { OVERPASS_MIRRORS } from "../src/lib/gym-osm";

const cfg = readFileSync(new URL("../next.config.mjs", import.meta.url), "utf8");
for (const m of OVERPASS_MIRRORS) {
  const origin = new URL(m).origin;
  assert.ok(cfg.includes(origin), `${origin} is used by the gym finder in the browser but is not in the policy (connect-src)`);
  console.log("ok  ", origin, "is allowed");
}
for (const must of ["default-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) {
  assert.ok(cfg.includes(must), `policy lost "${must}"`);
  console.log("ok  ", must);
}
assert.ok(/poweredByHeader:\s*false/.test(cfg), "poweredByHeader must stay off");
console.log("ok   poweredByHeader is off");
assert.ok(/source:\s*"\/sw\.js"[\s\S]*connect-src 'self' https:/.test(cfg), "sw.js needs its own policy so it can fetch the exercise photos");
console.log("ok   the service worker file has its own policy (photos)");
