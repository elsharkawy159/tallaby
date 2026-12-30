"use client";

import { useState } from "react";
import { showsNew } from "../_lib/held-page.lib";

/**
 * The page a form works on. A newer one from the server waits while somebody types, and
 * `newer` says so. Give the form `key={revision}`, so it starts again with the new page.
 */
export function useHeldPage<P>(page: P, revision: string, dirty: boolean) {
  const [held, setHeld] = useState({ page, revision });
  const [acceptedFrom, setAcceptedFrom] = useState<string | null>(null);
  const shows = showsNew({ shown: held.revision, sent: revision, dirty, accepted: acceptedFrom === held.revision });
  if (shows && held.page !== page) setHeld({ page, revision });
  const shown = shows ? { page, revision } : held;
  /** After their own save, or when they choose to reload: the next page replaces what is typed. */
  const accept = () => setAcceptedFrom(held.revision);
  return { ...shown, newer: !shows, accept };
}
