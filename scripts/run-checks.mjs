// `npm test`: runs every scripts/check-*.ts one after the other and reports which passed. Stops with a non-zero exit code if any failed.
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const only = process.argv[2];
const files = readdirSync(new URL(".", import.meta.url)).filter((f) => /^check-.*\.ts$/.test(f) && (!only || f.includes(only))).sort();
const failed = [];
const t0 = Date.now();
for (const f of files) {
  const t = Date.now();
  const r = spawnSync("npx", ["tsx", `scripts/${f}`], { encoding: "utf8", shell: process.platform === "win32" });
  const ok = r.status === 0;
  console.log(`${ok ? "PASS" : "FAIL"}  ${f}  (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  if (!ok) { failed.push(f); console.log((r.stdout || "").split("\n").slice(-12).join("\n")); console.log(r.stderr || ""); }
}
console.log(`\n${files.length - failed.length} of ${files.length} check files passed in ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
if (failed.length) { console.log("Failed: " + failed.join(", ")); process.exit(1); }
