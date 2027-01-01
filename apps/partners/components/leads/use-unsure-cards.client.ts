"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { findCard, type LeadError } from "@/actions/leads";
import type { LeadCard } from "./board.lib";

/** How long until a card whose answer never came is looked up again. */
const LOOK_AGAIN_MS = 5_000;

/**
 * Cards that were moved without an answer: nobody knows yet where they are saved. Each is asked
 * for until the server answers; `online` comes sooner when the browser noticed.
 */
export function useUnsureCards({ onFound, onRefused }: { /** As it is saved now, or null when they don't reach it any more. */ onFound: (id: string, card: LeadCard | null) => void; onRefused: (error: LeadError) => void }) {
  const [unsure, setUnsure] = useState<string[]>([]);
  const [, start] = useTransition();
  const forget = (id: string) => setUnsure((ids) => ids.filter((one) => one !== id));
  const look = useRef<() => void>(() => {});
  useEffect(() => {
    look.current = () => {
      for (const leadId of unsure) {
        start(async () => {
          const answer = await findCard({ leadId }).catch(() => null);
          if (!answer || answer.error === "generic") return;
          forget(leadId);
          if (answer.error !== null) onRefused(answer.error);
          else onFound(leadId, answer.card);
        });
      }
    };
  });
  const isUnsure = unsure.length > 0;
  useEffect(() => {
    if (!isUnsure) return;
    const again = () => look.current();
    const timer = setInterval(again, LOOK_AGAIN_MS);
    window.addEventListener("online", again);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", again);
    };
  }, [isUnsure]);
  return { add: (id: string) => setUnsure((ids) => [...ids, id]), forget };
}
