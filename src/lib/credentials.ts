/**
 * Rules for the three things a person types when they create an account: username, email and password.
 * Client-safe. The sign-up form uses them for instant messages; the server (src/lib/auth.ts) applies the same rules again,
 * because a form can be bypassed. Each function returns an empty string when the value is fine, otherwise a plain sentence.
 */

export const USERNAME_RE = /^[a-zA-Z0-9_.]{3,20}$/;

/** Names that would let someone pretend to be the site or its staff, or that are plainly not a person's name. */
const RESERVED = new Set([
  "admin", "administrator", "root", "support", "help", "staff", "moderator", "mod", "owner", "system", "charge", "chargeapp", "official", "team",
  "null", "undefined", "anonymous", "everyone", "nobody", "test", "user", "username", "assistant", "bot", "api", "login", "signup", "settings",
]);

export function usernameProblem(raw: string): string {
  const name = raw.trim();
  if (!USERNAME_RE.test(name)) return "Use 3 to 20 letters, numbers, _ or .";
  if (!/[a-zA-Z0-9]/.test(name.replace(/[_.]/g, "")) || name.replace(/[_.]/g, "").length < 2) return "Use at least 2 letters or numbers in your username.";
  if (/^[._]|[._]$/.test(name)) return "A username cannot start or end with _ or .";
  if (/[_.]{2,}/.test(name)) return "A username cannot have _ or . twice in a row.";
  if (RESERVED.has(name.toLowerCase())) return "That username is reserved. Pick another one.";
  if (/^\d+$/.test(name)) return "A username cannot be only numbers.";
  return "";
}

export function emailProblem(raw: string): string {
  const email = raw.trim();
  const bad = "Enter an email like name@example.com.";
  if (!email || email.length > 254 || /\s/.test(email)) return bad;
  const at = email.indexOf("@");
  if (at < 1 || at !== email.lastIndexOf("@")) return bad;
  const local = email.slice(0, at), domain = email.slice(at + 1);
  if (local.length > 64 || /^\.|\.$|\.\./.test(local) || !/^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+$/.test(local)) return bad;
  const parts = domain.split(".");
  if (parts.length < 2 || parts.some((p) => !/^[A-Za-z0-9-]{1,63}$/.test(p) || p.startsWith("-") || p.endsWith("-"))) return bad;
  if (!/^[A-Za-z]{2,24}$/.test(parts[parts.length - 1]) && !/^xn--[A-Za-z0-9-]+$/.test(parts[parts.length - 1])) return bad;
  return "";
}

/** The passwords people choose most. A long list is not needed: it only has to stop the obvious ones. */
const COMMON = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "p@ssword", "123456789", "12345678", "1234567890", "qwertyuiop",
  "qwerty123", "qwertyui", "iloveyou", "letmein1", "welcome1", "welcome123", "admin123", "abc12345", "abcd1234", "11111111", "00000000",
  "987654321", "monkey123", "dragon123", "football1", "baseball1", "superman1", "trustno1", "changeme", "changeme1", "azertyuiop", "azerty123",
  "motdepasse", "motdepasse1", "123123123", "1q2w3e4r", "1qaz2wsx", "zaq12wsx", "asdfghjk", "asdf1234", "gym12345", "workout1", "fitness1",
]);

/** `with` lets the rule compare against what else the person typed (the password must not just be their email or username). */
export function passwordProblem(pw: string, w: { email?: string; username?: string } = {}): string {
  if (pw.length < 8) return `At least 8 characters (${8 - pw.length} more).`;
  if (pw.length > 128) return "Use at most 128 characters.";
  if (!pw.trim()) return "A password cannot be only spaces.";
  const low = pw.toLowerCase();
  if (/^(.)\1+$/.test(pw)) return "Do not repeat one character. Use a phrase you can remember.";
  if (COMMON.has(low) || isSequence(low)) return "That password is too common. Use a longer phrase.";
  const local = (w.email ?? "").trim().toLowerCase().split("@")[0];
  if (local.length >= 4 && (low === local || low === (w.email ?? "").trim().toLowerCase())) return "Your password cannot be your email.";
  const name = (w.username ?? "").trim().toLowerCase();
  if (name.length >= 3 && low === name) return "Your password cannot be your username.";
  return "";
}

/** 12345678, abcdefgh, 87654321 and the like. */
function isSequence(s: string): boolean {
  if (s.length < 8) return false;
  let up = true, down = true;
  for (let i = 1; i < s.length; i++) {
    const d = s.charCodeAt(i) - s.charCodeAt(i - 1);
    if (d !== 1) up = false;
    if (d !== -1) down = false;
  }
  return up || down;
}
