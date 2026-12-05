// The text pages (privacy policy, terms, delete account...) must be found EVERY time. Run: npm run check:content
import assert from "node:assert/strict";
import { getSinglePage } from "../src/lib/contentParser";

const want = ["privacy-policy", "terms", "delete-account"];
for (let i = 0; i < 3000; i++) {
  const slugs = getSinglePage("pages").map((p: { slug: string }) => p.slug);
  for (const w of want) assert.ok(slugs.includes(w), `load ${i}: page "${w}" was not found (pages found: ${slugs.join(", ")})`);
}
console.log("ok   text pages found on 3000 loads");
