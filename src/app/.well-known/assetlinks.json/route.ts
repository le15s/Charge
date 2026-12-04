/**
 * Digital Asset Links: the file that lets the Android app from Google Play ("Trusted Web Activity") open this site full screen, without the browser bar.
 * Android checks it at https://<site>/.well-known/assetlinks.json. It is built from two settings, so nothing is hard-coded and nothing secret is in it
 * (a certificate fingerprint is public):
 *   ANDROID_PACKAGE_NAME          the app's package name, e.g. com.example.charge (the one chosen when the app was packaged)
 *   ANDROID_SHA256_FINGERPRINTS   one or more SHA-256 certificate fingerprints, separated by commas (see PLAY.md)
 * Without them it answers an empty list, which is valid and means "no app is linked".
 */
export const dynamic = "force-dynamic";

const FP = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

export function GET() {
  const pkg = (process.env.ANDROID_PACKAGE_NAME ?? "").trim();
  const prints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => FP.test(s));
  const body = pkg && prints.length ? [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: prints } }] : [];
  return new Response(JSON.stringify(body, null, 2), { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } });
}
