"use client";

import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ActionResult } from "@/lib/own-action.types";
import { Note } from "@/components/ui";

/** Why a save didn't happen, beside the button that asked. */
export function ActionErrorNote({ result, client = false, title }: { result: ActionResult | null; /** Instead of "Not saved", when the check refuses a text. */ title?: string; /** Someone who hires: the reason about contact buttons isn't theirs. */ client?: boolean }) {
  const t = useTranslations("errors");
  const tBlocked = useTranslations("blocked");
  if (!result?.error) return null;
  const { error, problem } = result;
  return (
    <Note role="alert" tone="danger" icon={AlertCircle}>
      {problem ? (
        <>
          <b className="block font-bold">{title ?? tBlocked("title", { field: tBlocked(`fields.${problem.field as "title"}`) })}</b>
          {tBlocked(`kinds.${problem.kind}`)} <bdi className="font-semibold [overflow-wrap:anywhere]">{problem.match}</bdi>
          {problem.kind !== "word" && !client && <span className="block">{tBlocked("why")}</span>}
        </>
      ) : (
        t(error)
      )}
    </Note>
  );
}
