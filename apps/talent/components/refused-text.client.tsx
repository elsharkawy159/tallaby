"use client";

import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import type { TalentFieldProblem } from "@workspace/lib/freelancers";
import { ActionButton } from "@/components/action-button.client";
import { Note } from "@/components/ui";
import type { ActionResult } from "@/lib/own-action.types";

type Props = {
  problem: TalentFieldProblem | null;
  /** What our team wrote when it refused the text too. It needs a change then, not another review. */
  reason: string | null;
  ask: () => Promise<ActionResult>;
};

/** The automatic check kept a job or a proposal back: what to change, or ask a person to look. */
export function RefusedText({ problem, reason, ask }: Props) {
  const t = useTranslations("refused");
  const tBlocked = useTranslations("blocked");
  return (
    <Note role="alert" tone="danger" icon={ShieldAlert}>
      <b className="block font-bold">{t(reason ? "refusedTitle" : "title")}</b>
      {reason && <span className="block [overflow-wrap:anywhere] whitespace-pre-line">{reason}</span>}
      {!reason && problem && (
        <span className="block">
          {tBlocked(`fields.${problem.field as "title"}`)}: {tBlocked(`kinds.${problem.kind}`)} <bdi className="font-semibold [overflow-wrap:anywhere]">{problem.match}</bdi>
        </span>
      )}
      {!reason && problem?.kind !== "word" && <span className="block">{t("why")}</span>}
      {!reason && (
        <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <ActionButton variant="mini" size="sm" action={ask} done={t("asked")}>
            {t("ask")}
          </ActionButton>
          {t("askNote")}
        </span>
      )}
    </Note>
  );
}
