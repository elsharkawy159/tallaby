"use client";

import { useSyncExternalStore } from "react";

/**
 * What was saved or removed since the page was read. Next keeps visited pages
 * alive, so a list behind a service page must show the same heart.
 */
const changes = new Map<string, boolean>();
const listeners = new Set<() => void>();

function changed() {
  for (const listener of listeners) listener();
}

export function markSaved(id: string, saved: boolean) {
  changes.set(id, saved);
  changed();
}

/** On sign-out: the next person on this browser has their own list. */
export function forgetSavedChanges() {
  changes.clear();
  changed();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useSaved = (id: string, initial: boolean): boolean =>
  useSyncExternalStore(
    subscribe,
    () => changes.get(id) ?? initial,
    () => initial,
  );
