"use client";

import { useSyncExternalStore } from "react";

const onHash = (changed: () => void) => {
  const listen = () => {
    // Next's router doesn't see a link pasted in the same tab, and would put the old address back after a sign-in.
    window.history.replaceState(null, "", window.location.href);
    changed();
  };
  window.addEventListener("hashchange", listen);
  return () => window.removeEventListener("hashchange", listen);
};

/** The part of the address after the #, where the emails of an invitation keep their token. Null on the server, which never gets it. */
export const useHash = () => useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => null);
