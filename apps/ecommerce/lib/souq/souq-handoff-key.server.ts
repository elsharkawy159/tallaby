import { souqHandoffKey } from "@workspace/lib/souq/handoff";

let warned = false;

/**
 * The cart handoff's HMAC key from the server-only `SOUQ_HANDOFF_SECRET`
 * (F-118e; never `NEXT_PUBLIC_`, never logged). Null when it is missing or
 * shorter than 32 characters: Souq's buy buttons then open the store's
 * product page as before, and the store route adds nothing. Logged once.
 */
export function souqHandoffSecretKey(): Buffer | null {
  const key = souqHandoffKey(process.env.SOUQ_HANDOFF_SECRET);
  if (!key && !warned) {
    warned = true;
    console.warn("[souq-handoff] SOUQ_HANDOFF_SECRET is missing or shorter than 32 characters: Souq buy buttons open the store's product page.");
  }
  return key;
}
