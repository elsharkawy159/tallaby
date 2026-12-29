import { randomUUID } from "node:crypto";
import type { Redis } from "ioredis";
import { cacheRedisConfigured, logRedisProblem } from "./client";
import { redisKey } from "./keys";
import { withRedis } from "./safe";

/**
 * "Something changed for this key", told to whoever listens in any instance of
 * the app. A signal carries the key and nothing else, so what changed is always
 * read again through the normal checks. Best effort: without Redis it reaches
 * this process only, and a listener must also look by itself now and then.
 */

export type Signals = {
  send: (key: string) => Promise<void>;
  /** Returns the function that stops listening. */
  listen: (key: string, onSignal: () => void) => () => void;
};

type State = { id: string; listeners: Map<string, Set<() => void>>; subscriber: Promise<Redis | null> | null };

const MAX_RECONNECT_DELAY_MS = 5_000;

// On globalThis: Next loads this module once per bundle, and an action must reach a listener of a route.
const globalStore = globalThis as typeof globalThis & { __tallabySignals?: Map<string, State> };

function stateOf(name: string): State {
  const all = (globalStore.__tallabySignals ??= new Map());
  let state = all.get(name);
  if (!state) all.set(name, (state = { id: randomUUID(), listeners: new Map(), subscriber: null }));
  return state;
}

export function createSignals(name: string): Signals {
  const channel = () => redisKey("signal", name);
  const deliver = (state: State, key: string) => state.listeners.get(key)?.forEach((onSignal) => onSignal());
  return {
    send: async (key) => {
      const state = stateOf(name);
      deliver(state, key);
      await withRedis<unknown>((redis) => redis.publish(channel(), `${state.id} ${key}`), () => undefined);
    },
    listen: (key, onSignal) => {
      const state = stateOf(name);
      const mine = state.listeners.get(key) ?? new Set();
      state.listeners.set(key, mine.add(onSignal));
      state.subscriber ??= subscribe(channel(), (message) => {
        const [sender, target] = message.split(" ");
        // Its own came straight through `deliver`.
        if (sender !== state.id && target) deliver(state, target);
      });
      return () => {
        mine.delete(onSignal);
        if (mine.size === 0 && state.listeners.get(key) === mine) state.listeners.delete(key);
      };
    },
  };
}

/** A connection of its own: one that listens can't send commands, and it is silent for hours, which the shared one treats as broken. */
async function subscribe(channel: string, onMessage: (message: string) => void): Promise<Redis | null> {
  const url = process.env.REDIS_CACHE_URL;
  if (!url || !cacheRedisConfigured()) return null;
  try {
    const { Redis: RedisClient } = await import("ioredis");
    const client = new RedisClient(url, {
      keepAlive: 30_000,
      maxRetriesPerRequest: null,
      retryStrategy: (attempt) => Math.min(attempt * 200, MAX_RECONNECT_DELAY_MS),
    });
    client.on("error", logRedisProblem);
    client.on("message", (_channel, message) => onMessage(message));
    // Subscribes again by itself after a reconnect.
    client.subscribe(channel).catch(logRedisProblem);
    return client;
  } catch (error) {
    logRedisProblem(error);
    return null;
  }
}

/** Test seam: forgets every listener and closes the connections. */
export async function resetSignals(): Promise<void> {
  const all = globalStore.__tallabySignals;
  delete globalStore.__tallabySignals;
  for (const { subscriber } of all?.values() ?? []) (await subscriber)?.disconnect();
}
