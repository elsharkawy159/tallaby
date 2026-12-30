import { CalendarPlus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { interviewTime, say, zoneCity } from "@workspace/lib/careers";
import type { OwnInterview } from "@workspace/lib/careers/server";
import { Button, Card, StatusBadge } from "@/components/ui";
import { currentTime } from "@/lib/team/interview.lib";
import { AnswerInterview } from "./answer-interview.client";

/** Their interviews: when, where, and the answer they gave. */
export async function OwnInterviews({ interviews }: { interviews: OwnInterview[] }) {
  if (interviews.length === 0) return null;
  const [t, locale] = await Promise.all([getTranslations("own.interview"), getLocale()]);
  const now = currentTime();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold text-(--s-ink)">{t("title")}</h2>
      {interviews.map((interview) => {
        const { day, time } = interviewTime(interview.startsAt, interview.timezone, locale);
        const state = interview.status === "cancelled" ? "cancelled" : Date.parse(interview.startsAt) <= now ? "past" : (interview.reply ?? "waiting");
        const open = state !== "cancelled" && state !== "past";
        return (
          <Card key={interview.id} className="flex flex-col gap-3 p-5 text-sm max-[600px]:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-bold text-(--s-ink)">
                <time dateTime={interview.startsAt}>
                  {day}
                  <br />
                  {t("clock", { time, city: say(zoneCity(interview.timezone), locale) })}
                </time>
              </p>
              <StatusBadge tone={state === "confirmed" ? "success" : open ? "warning" : "muted"}>{t(`state.${state}`)}</StatusBadge>
            </div>
            <p className="text-(--s-muted)">
              {t(`modes.${interview.mode}`)} · {t("count", { count: interview.minutes })}
            </p>
            {open && interview.place && (
              <p className="[overflow-wrap:anywhere]">
                {interview.mode === "online" ? (
                  <a href={interview.place} target="_blank" rel="noreferrer" dir="ltr" className="font-semibold text-(--s-link) hover:underline">
                    {interview.place}
                  </a>
                ) : (
                  <bdi>{interview.place}</bdi>
                )}
              </p>
            )}
            {open && interview.instructions && (
              <p dir="auto" className="leading-[1.8] [overflow-wrap:anywhere] whitespace-pre-wrap text-(--s-muted)">
                {interview.instructions}
              </p>
            )}
            {open && (
              <>
                <AnswerInterview key={`${interview.sequence}${interview.reply}`} id={interview.id} sequence={interview.sequence} reply={interview.reply} />
                <Button asChild variant="outline" size="sm" className="self-start">
                  <a href={`/api/calendar/${interview.id}?own=1`}>
                    <CalendarPlus aria-hidden />
                    {t("calendar")}
                  </a>
                </Button>
              </>
            )}
          </Card>
        );
      })}
    </section>
  );
}
