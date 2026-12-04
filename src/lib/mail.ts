import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Sends the few emails the site needs (the password reset link, and the link that confirms an email address). One of these is chosen from the environment variables:
 *   MAIL_OUTBOX_DIR   write each email to a file in that folder instead of sending it (tests and local trials)
 *   RESEND_API_KEY    send with Resend (https://resend.com)   + EMAIL_FROM
 *   SMTP_HOST/SMTP_USER/SMTP_PASS (+ SMTP_PORT, default 587; 465 uses TLS)   + EMAIL_FROM   (Gmail, Brevo, Outlook, any mail account)
 * Nothing is sent unless one of them is set, and the sign-in pages say so instead of pretending.
 */
export type Mail = { to: string; subject: string; text: string; html?: string };
export type MailResult = { ok: true } | { ok: false; why: string };

const from = () => process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER?.trim() || "";

export type Transport = "outbox" | "resend" | "smtp" | null;
export function mailTransport(): Transport {
  if (process.env.MAIL_OUTBOX_DIR?.trim()) return "outbox";
  if (process.env.RESEND_API_KEY?.trim() && from()) return "resend";
  if (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS && from()) return "smtp";
  return null;
}
export const mailConfigured = () => mailTransport() !== null;

export async function sendMail(m: Mail): Promise<MailResult> {
  const t = mailTransport();
  try {
    if (t === "outbox") {
      const dir = path.resolve(process.env.MAIL_OUTBOX_DIR!.trim());
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`), JSON.stringify({ ...m, from: from() || "outbox@charge.local" }, null, 2));
      return { ok: true };
    }
    if (t === "resend") {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ from: from(), to: [m.to], subject: m.subject, text: m.text, html: m.html }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return { ok: false, why: `Resend answered ${res.status}: ${(await res.text()).slice(0, 200)}` };
      return { ok: true };
    }
    if (t === "smtp") {
      const nodemailer = (await import("nodemailer")).default;
      const port = Number(process.env.SMTP_PORT) || 587;
      const tx = nodemailer.createTransport({
        host: process.env.SMTP_HOST, port, secure: port === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
      });
      await tx.sendMail({ from: from(), to: m.to, subject: m.subject, text: m.text, html: m.html });
      return { ok: true };
    }
    return { ok: false, why: "No email service is set up (see DEPLOY.md, 'Password reset by email')." };
  } catch (e) {
    return { ok: false, why: e instanceof Error ? e.message : "The email could not be sent." };
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The password reset email: plain words, one button-like link, what to do if it was not you. */
export function resetEmail(name: string, url: string): Omit<Mail, "to"> {
  const who = name.trim() ? `Hi ${name.trim()},` : "Hi,";
  const text = `${who}\n\nSomeone asked to reset the password of your Charge account. To choose a new one, open this link (it works for 1 hour, once):\n\n${url}\n\nIf it was not you, ignore this email: your password stays the same.\n\nCharge`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#111"><p>${esc(who)}</p><p>Someone asked to reset the password of your Charge account. To choose a new one, use this link. It works for 1 hour, once.</p><p><a href="${esc(url)}" style="display:inline-block;background:#111;color:#fff;padding:12px 18px;text-decoration:none">Choose a new password</a></p><p style="font-size:14px;color:#555">Or copy this address into your browser:<br>${esc(url)}</p><p style="font-size:14px;color:#555">If it was not you, ignore this email: your password stays the same.</p></div>`;
  return { subject: "Reset your Charge password", text, html };
}

/** The "confirm your email" email, sent after sign-up (and to the new address when someone changes their email). */
export function verifyEmailMail(name: string, url: string, changing = false): Omit<Mail, "to"> {
  const who = name.trim() ? `Hi ${name.trim()},` : "Hi,";
  const what = changing ? "Someone asked to use this email address for a Charge account. To confirm that it is yours and make the change, open this link" : "Welcome to Charge. To confirm that this email address is yours, open this link";
  const text = `${who}\n\n${what} (it works for 24 hours):\n\n${url}\n\nWe use this address only if you forget your password. If it was not you, ignore this email.\n\nCharge`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#111"><p>${esc(who)}</p><p>${esc(what)}. It works for 24 hours.</p><p><a href="${esc(url)}" style="display:inline-block;background:#111;color:#fff;padding:12px 18px;text-decoration:none">Confirm my email</a></p><p style="font-size:14px;color:#555">Or copy this address into your browser:<br>${esc(url)}</p><p style="font-size:14px;color:#555">We use this address only if you forget your password. If it was not you, ignore this email.</p></div>`;
  return { subject: changing ? "Confirm your new Charge email" : "Confirm your Charge email", text, html };
}
