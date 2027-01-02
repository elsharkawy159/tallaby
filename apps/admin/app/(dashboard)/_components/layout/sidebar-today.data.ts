import { adminTags, createCachedQuery } from "@workspace/cache";
import { countAdminToday } from "@workspace/lib/notifications/server";

/** New sellers, orders and partners today: three numbers, nobody's data, so they may be cached. */
export const getCachedAdminToday = createCachedQuery({
  name: "admin:today",
  ttl: 60,
  tags: () => [adminTags.today()],
  query: () => countAdminToday(),
});
