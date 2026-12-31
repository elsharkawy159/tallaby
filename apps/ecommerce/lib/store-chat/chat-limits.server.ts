import { createSharedRateLimiter } from "@workspace/redis";

/**
 * How many messages one shopper and one network may send to one store's chat.
 * The IP limits are loose: many shoppers share a mobile network's address, and a
 * shopper who drops the cookie is still counted by them.
 */
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const visitorMinute = createSharedRateLimiter({ name: "store-chat-visitor-minute", limit: 8, windowMs: MINUTE });
const ipMinute = createSharedRateLimiter({ name: "store-chat-ip-minute", limit: 20, windowMs: MINUTE });
const ipDay = createSharedRateLimiter({ name: "store-chat-ip-day", limit: 300, windowMs: DAY });

/** One limiter per limit a seller can choose (10 to 100), as each keeps its own counts in memory. */
const visitorDay = new Map<number, ReturnType<typeof createSharedRateLimiter>>();
function visitorDayLimiter(limit: number) {
  const known = visitorDay.get(limit);
  if (known) return known;
  const made = createSharedRateLimiter({ name: "store-chat-visitor-day", limit, windowMs: DAY });
  visitorDay.set(limit, made);
  return made;
}

/** Counts the message. False: over a limit. A message refused for the minute doesn't use the day. */
export async function allowsMessage(input: { storeId: string; visitorHash: string; ip: string; perVisitorDaily: number }): Promise<boolean> {
  const visitor = `${input.storeId}:${input.visitorHash}`;
  const ip = `${input.storeId}:${input.ip}`;
  const minute = await Promise.all([visitorMinute.consume(visitor), ipMinute.consume(ip)]);
  if (minute.some(({ ok }) => !ok)) return false;
  const day = await Promise.all([visitorDayLimiter(input.perVisitorDaily).consume(visitor), ipDay.consume(ip)]);
  return day.every(({ ok }) => ok);
}
