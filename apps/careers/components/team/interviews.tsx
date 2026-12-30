import { CalendarClock } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { interviewTime, say, TEAM_ZONE, zoneCity } from "@workspace/lib/careers";
import type { InterviewView } from "@workspace/lib/careers/server";
import { SectionCard, StatusBadge } from "@/components/ui";
import { currentTime, interviewState, stateTone } from "@/lib/team/interview.lib";
import type { Person } from "@/lib/team/people.server";
import { InterviewForm } from "./interview-form.client";
import { InterviewTools } from "./interview-tools.client";

/** The interviews of one application. Hidden from someone who can't arrange one while there is none. */
export async function Interviews({ applicationId, interviews, mayAdd, people }: { applicationId: string; interviews: InterviewView[]; mayAdd: boolean; people: Person[] }) {
  if (interviews.length === 0 && !mayAdd) return null;
  const t = await getTranslations("team.interviews");
  return (
    <SectionCard
      icon={CalendarClock}
      title={t("title")}
      action={mayAdd && <InterviewForm key={interviews.length} applicationId={applicationId} people={people} />}
    >
      {interviews.length === 0 && <p className="text-[13px] text-(--s-subtle)">{t("none")}</p>}
      {interviews.map((interview) => (
        <Interview key={interview.id} interview={interview} people={people} />
      ))}
    </SectionCard>
  );
}

async function Interview({ interview, people }: { interview: InterviewView; people: Person[] }) {
  const [t, locale] = await Promise.all([getTranslations("team.interviews"), getLocale()]);
  const now = currentTime();
  const state = interviewState(interview, now);
  const { day, time } = interviewTime(interview.startsAt, TEAM_ZONE, locale);
  const theirs = interview.timezone === TEAM_ZONE ? null : interviewTime(interview.startsAt, interview.timezone, locale);
  const isLink = interview.mode === "online";
  return (
    <article className="flex flex-col gap-2 rounded-(--s-r-field) border border-(--s-line) p-3.5 text-[13px]">
      <h3 className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-(--s-ink)">
        {t(`kinds.${interview.kind}`)}
        <StatusBadge tone={stateTone[state]}>{t(`state.${state}`)}</StatusBadge>
      </h3>
      <p className="font-semibold text-(--s-text)">
        <time dateTime={interview.startsAt}>
          {day} · {time}
        </time>
      </p>
      {theirs && <p className="text-(--s-subtle)">{t("theirTime", { day: theirs.day, time: theirs.time, city: say(zoneCity(interview.timezone), locale) })}</p>}
      <p className="text-(--s-subtle)">
        {t(`modes.${interview.mode}`)} · {t("count", { count: interview.minutes })}
        {interview.interviewers.length > 0 && (
          <>
            {" · "}
            <bdi>{interview.interviewers.map(({ name }) => name).join(locale === "ar" ? "، " : ", ")}</bdi>
          </>
        )}
      </p>
      {interview.place && state !== "cancelled" && (
        <p className="[overflow-wrap:anywhere]">
          {isLink ? (
            <a href={interview.place} target="_blank" rel="noreferrer" dir="ltr" className="font-semibold text-(--s-link) hover:underline">
              {interview.place}
            </a>
          ) : (
            <bdi>{interview.place}</bdi>
          )}
        </p>
      )}
      {interview.instructions && (
        <p dir="auto" className="leading-[1.8] [overflow-wrap:anywhere] whitespace-pre-wrap text-(--s-subtle)">
          {interview.instructions}
        </p>
      )}
      {state === "change" && interview.replyNote && (
        <p className="rounded-(--s-r-field) bg-(--s-fill) p-3">
          <b>{t("theyWrote")}</b> <bdi className="[overflow-wrap:anywhere] whitespace-pre-wrap">{interview.replyNote}</bdi>
        </p>
      )}
      <InterviewTools interview={interview} began={Date.parse(interview.startsAt) <= now} people={people} />
    </article>
  );
}
