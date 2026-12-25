/**
 * Tallaby's own seller accounts: the team uses them to help sellers and to try
 * things on live (test top-ups included). The dashboard gives them small helper
 * tools (the sidebar's "copy page link"; it only copies public URLs, so this is
 * a convenience, not a security boundary), and Admin leaves their test top-ups
 * out of the platform numbers. Read it on the server only: send a client the
 * boolean, never the list.
 */
export const SUPPORT_ACCOUNT_EMAILS: readonly string[] = ["seller@tallaby.com"];

/** Whether this email (any case, surrounding spaces ignored) is a support account. */
export function isSupportAccount(email: string | null | undefined): boolean {
  if (!email) return false;
  return SUPPORT_ACCOUNT_EMAILS.includes(email.trim().toLowerCase());
}
