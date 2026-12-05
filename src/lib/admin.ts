import { mailConfigured } from "@/lib/mail";

/**
 * Admins are the emails listed in ADMIN_EMAILS (comma separated). They can delete any community post or shared item.
 * Anyone can type any email when signing up, so when the site can send mail the address must also be CONFIRMED (the link in the email):
 * otherwise someone could register your admin address before you do. Without a mail service nothing can be confirmed, so the list alone decides;
 * in that case create your own account first, before you share the site address.
 */
export const isAdmin = (user: { email?: string | null; emailVerified?: boolean | null } | null | undefined) =>
  !!user?.email && (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).includes(user.email.toLowerCase()) && (!mailConfigured() || user.emailVerified === true);
