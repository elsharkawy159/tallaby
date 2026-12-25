/** The one in-memory limiter lives in packages/lib. Abuse-critical limits use `createSharedRateLimiter` (@workspace/redis). */
export { createRateLimiter, type RateLimiter } from "@workspace/lib/http/rate-limit";
