/** What a login `u` of `auth.users` can do, for the queries that open an invitation or an invite (F-202d). */
import { sql } from "@workspace/db";

export const hasPassword = sql<boolean>`coalesce(u.encrypted_password, '') <> ''`;
export const hasGoogle = sql<boolean>`EXISTS (SELECT 1 FROM auth.identities o WHERE o.user_id = u.id AND o.provider = 'google')`;
/**
 * A change to another email can still be confirmed. A new password ends that at Supabase, which
 * empties the two tokens and leaves `email_change` as it was.
 */
export const changingEmail = sql<boolean>`(lower(coalesce(u.email_change, '')) NOT IN ('', lower(u.email)) AND concat(u.email_change_token_current, u.email_change_token_new) <> '')`;
