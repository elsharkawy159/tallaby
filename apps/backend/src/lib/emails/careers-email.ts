import { createElement } from "react";
import { and, db, eq, gt, hrCandidates, hrSignInCodes, isNull, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { CareersEmail, careersEmailSubject, emailPathPrefix, resolveEmailLocale } from "@workspace/emails";
import { calendarFile, interviewEvent, interviewTime, say, TEAM_ZONE, zoneCity } from "@workspace/lib/careers";
import { CAREERS_CODE_MINUTES, finishCareersMail, takeCareersMail, type CareersMail } from "@workspace/lib/careers/server";
import { careersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { EMAIL_TYPES } from "../email-delivery";
import { defaultSender } from "../resend";
import { sendOnce, type SendOnceResult } from "./send-once";

const INTERVIEW_TYPES = {
  interview_scheduled: EMAIL_TYPES.careersInterviewScheduled,
  interview_changed: EMAIL_TYPES.careersInterviewChanged,
  interview_cancelled: EMAIL_TYPES.careersInterviewCancelled,
  interview_reminder: EMAIL_TYPES.careersInterviewReminder,
  interview_change_asked: EMAIL_TYPES.careersInterviewChangeAsked,
} as const;

/** About an interview, with its calendar file when the time is news. Neither names the applicant: a calendar can't be erased from here. */
function sendInterview({ id, email, kind, toTeam, job, applicationId, interview, ...mail }: Extract<CareersMail, { interview: unknown }>): Promise<SendOnceResult> {
  const locale = resolveEmailLocale(mail.locale);
  const title = say(job, locale);
  const zone = toTeam ? TEAM_ZONE : interview.timezone;
  const url = `${careersOrigin()}${emailPathPrefix(locale)}/${toTeam ? "team/applications" : "my-applications"}/${applicationId}`;
  const about = { kind, job: title, toTeam };
  return sendOnce({
    emailType: INTERVIEW_TYPES[kind],
    referenceId: id,
    recipient: email,
    subject: careersEmailSubject(about, locale),
    content: createElement(CareersEmail, { ...about, locale, url, ...interviewTime(interview.startsAt, zone, locale), city: say(zoneCity(zone), locale), minutes: interview.minutes, mode: interview.mode, place: interview.place, instructions: interview.instructions }),
    ...(kind !== "interview_reminder" && kind !== "interview_change_asked" && {
      attachments: [
        {
          filename: "interview.ics",
          contentType: `text/calendar; charset=utf-8; method=${kind === "interview_cancelled" ? "CANCEL" : "REQUEST"}`,
          content: calendarFile(interviewEvent(interview, title, url, locale, { cancelled: kind === "interview_cancelled", invite: { organizer: defaultSender(), attendee: email } }), Date.now()),
        },
      ],
    }),
  });
}

/** True once the email is with the provider, now or from an earlier try. */
async function sendOne(mail: CareersMail): Promise<boolean> {
  const result = "interview" in mail ? await sendInterview(mail) : mail.kind === "message" ? await sendWritten(mail) : await sendReceived(mail);
  return result.status === "sent" || (result.status === "duplicate" && !result.inProgress);
}

/** What someone of the team wrote. Answers go to them, not to the shared inbox. */
function sendWritten({ id, email, locale, applicationId, message: { subject, body, replyTo } }: Extract<CareersMail, { kind: "message" }>): Promise<SendOnceResult> {
  return sendOnce({
    emailType: EMAIL_TYPES.careersMessage,
    referenceId: id,
    recipient: email,
    subject,
    ...(replyTo && { replyTo }),
    content: createElement(CareersEmail, { kind: "message", locale, subject, body, url: `${careersOrigin()}${emailPathPrefix(locale)}/my-applications/${applicationId}` }),
  });
}

function sendReceived({ id, email, locale, job, applicationId }: Extract<CareersMail, { kind: "application_received" }>): Promise<SendOnceResult> {
  const title = say(job, locale);
  return sendOnce({
    emailType: EMAIL_TYPES.careersApplicationReceived,
    // Also the provider's idempotency key: a try after a crash can't mail twice.
    referenceId: id,
    recipient: email,
    subject: careersEmailSubject({ kind: "application_received", job: title }, locale),
    content: createElement(CareersEmail, { kind: "application_received", locale, job: title, url: `${careersOrigin()}${emailPathPrefix(locale)}/my-applications/${applicationId}` }),
  });
}

/** The emails of careers.tallaby.com (ROADMAP.md F-203, 0244 to 0246). Never throws; one that fails doesn't stop the others. */
export async function sendCareersEmails(): Promise<void> {
  try {
    for (const mail of await takeCareersMail()) {
      try {
        if (await sendOne(mail)) await finishCareersMail(mail.id);
      } catch (error) {
        logServerError("careers", "email failed", { emailId: mail.id }, error);
      }
    }
  } catch (error) {
    logServerError("careers", "emails failed", {}, error);
  }
}

/**
 * The code that opens an applicant's own page (0244). The site makes the code,
 * stores only its HMAC and posts the plain code here once. The address is the
 * candidate's own, never one from the request. One email per code.
 */
export async function sendCareersSignInCode(input: { codeId: string; code: string; locale?: string | undefined }): Promise<SendOnceResult> {
  const [row] = await db
    .select({ email: hrCandidates.email })
    .from(hrSignInCodes)
    .innerJoin(hrCandidates, eq(hrCandidates.id, hrSignInCodes.candidateId))
    .where(and(eq(hrSignInCodes.id, input.codeId), isNull(hrSignInCodes.usedAt), gt(hrSignInCodes.expiresAt, sql`now()`)))
    .limit(1);
  if (!row?.email) return { status: "skipped", reason: "not_found" };
  const locale = resolveEmailLocale(input.locale);
  return sendOnce({
    emailType: EMAIL_TYPES.careersSignInCode,
    referenceId: input.codeId,
    recipient: row.email,
    subject: careersEmailSubject({ kind: "sign_in_code" }, locale),
    content: createElement(CareersEmail, { kind: "sign_in_code", locale, code: input.code, minutes: CAREERS_CODE_MINUTES }),
  });
}
