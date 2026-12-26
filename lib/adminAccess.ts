/** The operator account. Change this when the domain email is ready. */
export const DEFAULT_ADMIN_EMAIL = "fozzienz@hotmail.com";

export function parseAdminAllowlist(raw: string | undefined): Set<string> {
  const entries = new Set<string>([DEFAULT_ADMIN_EMAIL.toLowerCase()]);
  const source = raw?.trim();
  if (!source) return entries;
  for (const part of source.split(",")) {
    const email = part.trim().toLowerCase();
    if (email) entries.add(email);
  }
  return entries;
}

export function isAdminEmail(email: string | null | undefined, allowlistRaw = process.env.DEDUCTAROO_ADMIN_EMAILS): boolean {
  if (!email) return false;
  return parseAdminAllowlist(allowlistRaw).has(email.trim().toLowerCase());
}
