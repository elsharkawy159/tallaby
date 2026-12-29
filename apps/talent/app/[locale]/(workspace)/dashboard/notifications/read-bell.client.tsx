"use client";

import { useEffect } from "react";
import { readBell } from "@/actions/chat";
import { checkNow } from "@/lib/live.client";

/** Marks the list as read once it is really on the screen: Next also prepares pages nobody opened. */
export function ReadBell({ newest }: { newest: string }) {
  useEffect(() => {
    void readBell().then(checkNow, () => {});
  }, [newest]);
  return null;
}
