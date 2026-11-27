/** Admins are the emails listed in ADMIN_EMAILS (comma separated). They can delete any community post or shared item. */
export const isAdmin = (email: string | null | undefined) => !!email && (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
