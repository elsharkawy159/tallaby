"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Runs `check` when the server says something changed for this person. The
 * stream only makes it fast: a page that hears no beat (a proxy holds it back,
 * the network dropped) checks by itself every `everyMs`, and once a minute even
 * when all is well. Nothing runs while the page is hidden.
 */

const STEP_MS = 5_000;
const SAFETY_MS = 60_000;
/** The server beats every 25 seconds. */
const QUIET_MS = 40_000;

type Listener = { check: () => void; everyMs: number; last: number };
const listeners = new Set<Listener>();
let source: EventSource | null = null;
let heardAt = 0;
let timer: ReturnType<typeof setInterval> | null = null;

const run = (listener: Listener) => {
  listener.last = Date.now();
  listener.check();
};
export const checkNow = () => listeners.forEach(run);

function connect() {
  if (source && source.readyState !== EventSource.CLOSED) return;
  source = new EventSource("/api/stream");
  source.onmessage = () => {
    heardAt = Date.now();
    checkNow();
  };
  source.addEventListener("beat", () => {
    // The first beat of a connection: what happened while there was none?
    if (Date.now() - heardAt > QUIET_MS) checkNow();
    heardAt = Date.now();
  });
}

function disconnect() {
  source?.close();
  source = null;
  heardAt = 0;
}

function onVisible() {
  if (document.hidden) return disconnect();
  connect();
  checkNow();
}

function start() {
  if (timer) return;
  timer = setInterval(() => {
    if (document.hidden) return;
    const now = Date.now();
    const hears = now - heardAt < QUIET_MS;
    for (const listener of listeners) if (now - listener.last >= (hears ? SAFETY_MS : listener.everyMs)) run(listener);
  }, STEP_MS);
  document.addEventListener("visibilitychange", onVisible);
  if (!document.hidden) connect();
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  document.removeEventListener("visibilitychange", onVisible);
  disconnect();
}

export function useLive(check: () => void, everyMs: number) {
  const onCheck = useEffectEvent(check);
  useEffect(() => {
    const listener: Listener = { check: () => onCheck(), everyMs, last: 0 };
    listeners.add(listener);
    start();
    run(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) stop();
    };
  }, [everyMs]);
}

/** Data of an open page, or null when it can't be read now. */
export async function readPrivate<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(path, { cache: "no-store" });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}
