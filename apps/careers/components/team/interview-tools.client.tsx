"use client";

import { CalendarPlus, Check, UserX, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { InterviewView } from "@workspace/lib/careers/server";
import { cancelInterview, finishInterview } from "@/actions/interviews";
import { Button } from "@/components/ui";
import { Confirm } from "@/components/ui/confirm.client";
import type { Person } from "@/lib/team/people.server";
import { useChange } from "@/lib/team/use-change.client";
import { InterviewForm } from "./interview-form.client";

/** What this person can still do with an interview. */
export function InterviewTools({ interview, began, people }: { interview: InterviewView; began: boolean; people: Person[] }) {
  const t = useTranslations("team.interviews");
  const { pending, run } = useChange();
  const { id, sequence, status, manage, mine } = interview;
  if (status === "cancelled" || (began && !manage && !mine)) return null;
  if (began)
    return (
      <div className="flex flex-wrap gap-2">
        {status !== "done" && (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => finishInterview(id, "done"), t("saved"))}>
            <Check aria-hidden />
            {t("done")}
          </Button>
        )}
        {status !== "no_show" && (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => finishInterview(id, "no_show"), t("saved"))}>
            <UserX aria-hidden />
            {t("noShow")}
          </Button>
        )}
      </div>
    );
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" size="sm">
        <a href={`/api/calendar/${id}`}>
          <CalendarPlus aria-hidden />
          {t("calendar")}
        </a>
      </Button>
      {manage && (
        <>
          <InterviewForm key={sequence} applicationId={interview.applicationId} interview={interview} people={people} />
          <Confirm
            trigger={
              <Button variant="outline" size="sm">
                <X aria-hidden />
                {t("cancel")}
              </Button>
            }
            title={t("cancelAsk")}
            body={t("cancelBody")}
            action={t("cancel")}
            pending={pending}
            onConfirm={(close) => run(() => cancelInterview(id, sequence), t("cancelled"), close)}
          />
        </>
      )}
    </div>
  );
}
