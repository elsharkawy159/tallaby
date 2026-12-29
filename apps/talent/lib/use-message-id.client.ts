"use client";

import { useRef } from "react";

/** The same content keeps its id, so sending again after a lost answer delivers it once. */
export function useMessageId() {
  const attempt = useRef({ id: "", what: "" });
  return (content: unknown): string => {
    const what = JSON.stringify(content);
    if (attempt.current.what !== what) attempt.current = { id: crypto.randomUUID(), what };
    return attempt.current.id;
  };
}
