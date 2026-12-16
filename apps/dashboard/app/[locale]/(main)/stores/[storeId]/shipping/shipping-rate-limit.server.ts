import { createRateLimiter } from "@/lib/rate-limit.lib";

/**
 * One limiter for every Delivery page write (settings, zones, rules), keyed
 * `shipping:<sellerId>`, so zone and rule actions share one budget. Not a
 * "use server" file: it exports an object, not actions.
 */
export const shippingLimiter = createRateLimiter({ limit: 60, windowMs: 10 * 60_000 });
