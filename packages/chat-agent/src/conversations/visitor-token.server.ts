import { createHmac, timingSafeEqual } from "node:crypto";
import { visitorId } from "./visitor.server";

/**
 * The shopper's id on another website, where our cookie would be a third party's.
 * Signed for one site, so a page can't make one up or use it on another store.
 */
const sign = (secret: string, siteId: string, id: string) => createHmac("sha256", secret).update(`chat-visitor:${siteId}:${id}`).digest("base64url");

export function makeVisitorToken(secret: string, siteId: string): { id: string; token: string } {
  const id = visitorId(undefined);
  return { id, token: `${id}.${sign(secret, siteId, id)}` };
}

/** The id inside a token we signed for this site, or null. */
export function readVisitorToken(secret: string, siteId: string, token: string | null): string | null {
  const [id, signature, ...rest] = (token ?? "").split(".");
  if (!id || !signature || rest.length || visitorId(id) !== id) return null;
  const [given, right] = [Buffer.from(signature), Buffer.from(sign(secret, siteId, id))];
  return given.length === right.length && timingSafeEqual(given, right) ? id : null;
}
