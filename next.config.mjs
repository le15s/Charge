import config from "./src/config/config.json" with { type: "json" };

/** @type {import('next').NextConfig} */
// The Content-Security-Policy says where the page may load things from; with it, an injected script has nowhere to run or to send data.
// Next.js writes small inline scripts into every page, so scripts must allow 'unsafe-inline' (a nonce per request would make every page dynamic and slower);
// that is why the policy's value is in everything else: no other site's scripts, no plug-ins, no framing, forms and links to this site only.
// Images may come from any https site (exercise pictures, product photos, map tiles can be set in the environment); data and requests go to this site only.
const isDev = process.env.NODE_ENV !== "production";
const OVERPASS_ORIGINS = "https://overpass-api.de https://overpass.private.coffee https://overpass.kumi.systems";
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // 'self' plus the free OpenStreetMap servers the gym finder asks directly from the phone when our own server could not reach them (src/lib/gym-osm.ts)
  `connect-src 'self' ${OVERPASS_ORIGINS}${isDev ? " ws: wss:" : ""}`,
  "media-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig = {
  reactStrictMode: true,
  basePath: config.base_path !== "/" ? config.base_path : "",
  trailingSlash: config.site.trailing_slash,
  output: "standalone",
  // Do not tell every visitor which framework (and so which known weaknesses) the site has.
  poweredByHeader: false,
  // Browser protections that do not slow pages down or need a per-request nonce.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: CSP },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Location (gyms map) and camera (barcode scan) stay allowed for this site only; microphone and payment are off.
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(self), microphone=(), payment=(), usb=()" },
        ],
      },
      // The offline helper fetches pictures from other https sites (exercise photos) on the pages' behalf, and a worker is held to its own file's policy,
      // so that one file may connect to any https site (it runs only our own code; nothing else may be loaded into it). Without this the photos vanish
      // after the second page load. Later rules win over earlier ones for the same header.
      {
        source: "/sw.js",
        headers: [{ key: "Content-Security-Policy", value: "default-src 'self'; connect-src 'self' https:; object-src 'none'; base-uri 'none'" }],
      },
    ];
  },
};

export default nextConfig;
