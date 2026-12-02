"use client";

import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};

/** False on the server and while hydrating: for what reads the viewport or the browser's storage. */
export const useHydrated = () =>
  useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
