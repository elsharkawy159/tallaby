"use client";

import { useState } from "react";
import { CalendarPlus, Pencil } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog";
import { INTERVIEW_KINDS, INTERVIEW_MINUTES, INTERVIEW_MODES, INTERVIEW_ZONES, say, TEAM_ZONE, wallTime, zoneCity, type InterviewInput, type InterviewMode } from "@workspace/lib/careers";
import type { InterviewView } from "@workspace/lib/careers/server";
import { changeInterview, scheduleInterview } from "@/actions/interviews";
import { Button, Field, FieldRow, SelectInput, TextArea, TextInput } from "@/components/ui";
import { CheckList } from "@/components/ui/inputs.client";
import type { Person } from "@/lib/team/people.server";
import { useChange } from "@/lib/team/use-change.client";
import { onSubmitFields } from "@/lib/use-server-action.client";

/** Arranges an interview, or changes `interview`. It stays open, as typed, until the server agrees. */
export function InterviewForm({ applicationId, interview, people }: { applicationId: string; interview?: InterviewView; people: Person[] }) {
  const t = useTranslations("team.interviews");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { pending, run } = useChange();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<InterviewMode>(interview?.mode ?? "online");
  const [chosen, setChosen] = useState(interview?.interviewers.map(({ userId }) => userId) ?? []);
  const minutes = [...new Set([...INTERVIEW_MINUTES, interview?.minutes ?? 45])].sort((a, b) => a - b);
  const submit = onSubmitFields((field) => {
    const input: InterviewInput = { kind: field("kind") as InterviewInput["kind"], mode, at: field("at"), minutes: Number(field("minutes")), timezone: field("timezone") as InterviewInput["timezone"], place: field("place"), instructions: field("instructions"), interviewers: chosen };
    run(() => (interview ? changeInterview(interview.id, interview.sequence, input) : scheduleInterview(applicationId, input)), t(interview ? "changed" : "scheduled"), () => setOpen(false));
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {interview ? <Pencil aria-hidden /> : <CalendarPlus aria-hidden />}
          {t(interview ? "change" : "new")}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon("close")} className="max-h-[92dvh] overflow-y-auto rounded-(--s-r-dialog) border-(--s-line) bg-(--s-surface) sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle className="text-(--s-ink)">{t(interview ? "edit" : "new")}</DialogTitle>
          <DialogDescription>{t(interview ? "editBody" : "newBody")}</DialogDescription>
        </DialogHeader>
        <form method="post" onSubmit={submit} className="flex flex-col gap-4">
          <FieldRow>
            <Field label={t("kind")} htmlFor="interview-kind">
              <SelectInput id="interview-kind" name="kind" defaultValue={interview?.kind}>
                {INTERVIEW_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {t(`kinds.${kind}`)}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label={t("mode")} htmlFor="interview-mode">
              <SelectInput id="interview-mode" value={mode} onChange={(event) => setMode(event.target.value as InterviewMode)}>
                {INTERVIEW_MODES.map((option) => (
                  <option key={option} value={option}>
                    {t(`modes.${option}`)}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label={t("at")} htmlFor="interview-at">
              <TextInput id="interview-at" name="at" type="datetime-local" required defaultValue={interview && wallTime(interview.startsAt, interview.timezone)} />
            </Field>
            <Field label={t("minutes")} htmlFor="interview-minutes">
              <SelectInput id="interview-minutes" name="minutes" defaultValue={interview?.minutes ?? 45}>
                {minutes.map((count) => (
                  <option key={count} value={count}>
                    {t("count", { count })}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </FieldRow>
          <Field label={t("timezone")} htmlFor="interview-timezone" note={t("timezoneNote")}>
            <SelectInput id="interview-timezone" name="timezone" defaultValue={interview?.timezone ?? TEAM_ZONE}>
              {INTERVIEW_ZONES.map((zone) => (
                <option key={zone} value={zone}>
                  {say(zoneCity(zone), locale)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t(`place.${mode}`)} htmlFor="interview-place" hint={mode === "phone" && tCommon("optional")} note={mode === "online" ? t("linkNote") : undefined}>
            <TextInput key={mode === "online" ? "link" : "text"} id="interview-place" name="place" type={mode === "online" ? "url" : "text"} dir={mode === "online" ? "ltr" : "auto"} placeholder={mode === "online" ? "https://" : undefined} required={mode !== "phone"} maxLength={500} defaultValue={interview?.mode === mode ? interview.place : ""} />
          </Field>
          <Field label={t("instructions")} htmlFor="interview-instructions" hint={tCommon("optional")} note={t("instructionsNote")}>
            <TextArea id="interview-instructions" name="instructions" dir="auto" maxLength={2000} defaultValue={interview?.instructions} className="min-h-20" />
          </Field>
          <CheckList label={t("interviewers")} options={people} value={chosen} onChange={setChosen} />
          <p className="text-xs text-(--s-subtle)">{t("sendNote")}</p>
          <Button type="submit" disabled={pending || chosen.length === 0}>
            {t(interview ? "save" : "send")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
