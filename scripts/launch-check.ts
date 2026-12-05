// What is still missing before real people (and Google Play) see the site. Run: npm run check:launch
// Not part of `npm test`: it is a to-do list for the owner, and it is expected to complain until the settings are real.
import { existsSync, readFileSync } from "node:fs";
import config from "../src/config/config.json";

const problems: string[] = [], notes: string[] = [];
const email = String((config as { params: { contact_email?: string } }).params.contact_email ?? "");
if (!email || /example\.(com|org)$/i.test(email)) problems.push(`src/config/config.json: "contact_email" is "${email}". Put an address you read (the Privacy Policy, the Contact page and Google Play all use it).`);
const base = String((config as { site: { base_url?: string } }).site.base_url ?? "");
const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
if (appUrl && !/^https:\/\//.test(appUrl)) problems.push(`NEXT_PUBLIC_APP_URL is "${appUrl}": it must be your real https address.`);
if (!appUrl && !/^https:\/\//.test(base)) notes.push(`Site address: config.json says "${base}" and NEXT_PUBLIC_APP_URL is not set in this shell. On the live site it must be set to your https address in Vercel (open /api/health there: it warns if not).`);
for (const f of ["src/content/pages/privacy-policy.md", "src/content/pages/terms.md", "src/content/pages/delete-account.md"]) if (!existsSync(f)) problems.push(`${f} is missing.`);
for (const f of ["public/icons/icon-192.png", "public/icons/icon-512.png", "public/icons/icon-maskable-512.png"]) if (!existsSync(f)) problems.push(`${f} is missing.`);
if (existsSync("src/content/pages/privacy-policy.md") && /Draft, to be replaced/i.test(readFileSync("src/content/pages/privacy-policy.md", "utf8"))) problems.push("The Privacy Policy is still the draft text.");
if (!process.env.ANDROID_PACKAGE_NAME || !process.env.ANDROID_SHA256_FINGERPRINTS) notes.push("ANDROID_PACKAGE_NAME / ANDROID_SHA256_FINGERPRINTS are not set in this shell: that is normal until the Android app is packaged (PLAY.md step 3). Check them in Vercel.");
if (process.env.MAIL_OUTBOX_DIR) problems.push("MAIL_OUTBOX_DIR is set: it writes every email to a file instead of sending it, and is for tests only. Remove it from the live settings.");
if (!process.env.ADMIN_EMAILS) notes.push("ADMIN_EMAILS is not set: nobody can delete other people's posts or shared items. If you set it, create and confirm your own account first (an unconfirmed address is not an admin once mail is set up).");
if (!process.env.RESEND_API_KEY && !process.env.SMTP_HOST) notes.push("No mail settings in this shell: set them in Vercel (DEPLOY.md section 6) so password reset and email confirmation work.");

for (const n of notes) console.log("note     " + n);
for (const p of problems) console.log("TO DO    " + p);
console.log(problems.length ? `\n${problems.length} thing(s) to do before launch.` : "\nNothing missing in the files. (Check the notes above against Vercel.)");
process.exit(problems.length ? 1 : 0);
