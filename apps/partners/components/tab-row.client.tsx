"use client";

import { useEffect, useRef } from "react";

/** A row of tabs that scrolls sideways on a phone, with the current one (`current`) brought into view. */
export function TabRow({ current, ...props }: React.ComponentProps<"nav"> & { current: string }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const tab = row.current?.querySelector('[aria-current="true"]')?.getBoundingClientRect();
    if (!tab) return;
    const { left, width } = row.current!.getBoundingClientRect();
    // Not `scrollIntoView`: it moves the page too.
    row.current!.scrollBy({ left: tab.left + tab.width / 2 - (left + width / 2) });
  }, [current]);
  return <nav ref={row} {...props} />;
}
