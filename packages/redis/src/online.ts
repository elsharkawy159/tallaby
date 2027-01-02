import { redisKey } from "./keys";
import { withRedis } from "./safe";
import { createSignals } from "./signals";

/**
 * Who has an app open now, shared by every app and instance that uses the same
 * `name`. An open page calls `touch` every ONLINE_BEAT_MS; somebody not heard
 * from for ONLINE_KEEP_MS is gone. Each person counts once, whatever the number
 * of tabs. Without Redis there is no number (null), never a wrong one.
 */

export const ONLINE_BEAT_MS = 30_000;
/** Two missed beats and a little slack. */
export const ONLINE_KEEP_MS = 75_000;

export type OnlineList = {
  touch: (id: string) => Promise<void>;
  count: () => Promise<number | null>;
  /** Called when somebody came or was found gone. Somebody leaving may be noticed late: also count now and then. */
  listen: (onChange: () => void) => () => void;
};

/** Takes out who is gone, puts this one in; returns how many entries came or went. */
const TOUCH = `
local gone = redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1] - ARGV[3])
local came = redis.call('ZADD', KEYS[1], ARGV[1], ARGV[2])
redis.call('PEXPIRE', KEYS[1], ARGV[3])
return gone + came`;

const EVERYONE = "all";

export function createOnlineList(name: string): OnlineList {
  const key = () => redisKey("online", name);
  const signals = createSignals(`online-${name}`);
  return {
    touch: async (id) => {
      const changed = await withRedis(
        async (redis) => Number(await redis.eval(TOUCH, 1, key(), Date.now(), id, ONLINE_KEEP_MS)),
        () => 0,
      );
      if (changed > 0) await signals.send(EVERYONE);
    },
    count: () => withRedis<number | null>((redis) => redis.zcount(key(), `(${Date.now() - ONLINE_KEEP_MS}`, "+inf"), () => null),
    listen: (onChange) => signals.listen(EVERYONE, onChange),
  };
}

/** People with dashboard.tallaby.com open: written by the dashboard, read by the admin. */
export const dashboardOnline = createOnlineList("dashboard");
