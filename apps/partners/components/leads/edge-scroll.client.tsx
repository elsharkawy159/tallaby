"use client";

import { useEffect } from "react";

/** So near to an edge the board scrolls while a card is held over it. */
const EDGE = 72;

/** Scrolls the board sideways while a card is held near one of its edges, in both directions of writing. */
export function EdgeScroll({ scroller, active }: { scroller: React.RefObject<HTMLDivElement | null>; active: boolean }) {
  useEffect(() => {
    if (!active) return;
    let x: number | null = null;
    let frame = 0;
    const follow = (event: MouseEvent | TouchEvent) => void (x = ("touches" in event ? event.touches[0]?.clientX : event.clientX) ?? null);
    const step = () => {
      const box = scroller.current?.getBoundingClientRect();
      if (box && x !== null) {
        const [left, right] = [x - box.left, box.right - x];
        if (left < EDGE || right < EDGE) scroller.current!.scrollBy({ left: left < right ? -12 : 12 });
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    window.addEventListener("mousemove", follow);
    window.addEventListener("touchmove", follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("mousemove", follow);
      window.removeEventListener("touchmove", follow);
    };
  }, [scroller, active]);
  return null;
}
