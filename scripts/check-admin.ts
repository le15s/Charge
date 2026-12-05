// Admin rights: the email must be in ADMIN_EMAILS, and when the site can send mail it must also be confirmed. Run: npm run check:admin
import assert from "node:assert/strict";
import { isAdmin } from "../src/lib/admin";

const keep = { ...process.env };
const set = (o: Record<string, string | undefined>) => { for (const k of ["ADMIN_EMAILS", "RESEND_API_KEY", "EMAIL_FROM", "SMTP_HOST", "MAIL_OUTBOX_DIR"]) delete process.env[k]; Object.assign(process.env, o); };

set({ ADMIN_EMAILS: " Boss@Example.com , other@example.com" });
assert.equal(isAdmin({ email: "boss@example.com", emailVerified: false }), true, "without a mail service the list alone decides");
assert.equal(isAdmin({ email: "OTHER@example.com" }), true, "case does not matter");
assert.equal(isAdmin({ email: "nobody@example.com", emailVerified: true }), false, "not in the list");
assert.equal(isAdmin(null), false); assert.equal(isAdmin({ email: null }), false); assert.equal(isAdmin(undefined), false);

set({ ADMIN_EMAILS: "boss@example.com", MAIL_OUTBOX_DIR: "/tmp/x" });
assert.equal(isAdmin({ email: "boss@example.com", emailVerified: false }), false, "with mail, an unconfirmed address is not admin");
assert.equal(isAdmin({ email: "boss@example.com" }), false, "with mail, no confirmation flag is not admin");
assert.equal(isAdmin({ email: "boss@example.com", emailVerified: true }), true, "with mail, a confirmed address is admin");

set({}); assert.equal(isAdmin({ email: "boss@example.com", emailVerified: true }), false, "no list, no admin");
Object.assign(process.env, keep);
console.log("ok   admin rights");
