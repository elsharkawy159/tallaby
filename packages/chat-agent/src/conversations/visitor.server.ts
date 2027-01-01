import { createHash, randomUUID } from "node:crypto";

const VISITOR_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The random id in the shopper's cookie: a new one when it is missing or isn't one of ours. */
export const visitorId = (cookie: string | undefined): string => (cookie && VISITOR_ID.test(cookie) ? cookie : randomUUID());

/** What the database keeps instead of the id, so a leaked row opens no conversation. */
export const visitorHash = (id: string): string => createHash("sha256").update(id).digest("hex");
