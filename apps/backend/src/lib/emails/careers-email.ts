import { createElement } from "react";
import { and, db, eq, gt, hrCandidates, hrSignInCodes, isNull, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { CareersEmail, careersEmailSubject, emailPathPrefix, resolveEmailLocale } from "@workspace/emails";
import { say } from "@workspace/lib/careers";
import { CAREERS_CODE_MINUTES, finishCareersMail, takeCareersMail, type CareersMail } from "@workspace/lib/careers/server";
import { careersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { EMAIL_TYPES } from "../email-delivery";
import { sendOnce, type SendOnceResult } from "./send-once";

/** True once the email is with the provider, now or from an earlier try. */
async function sendOne({ id, email, locale, job, applicationId }: CareersMail): Promise<boolean> {
  const title = say(job, locale);
  const result = await sendOnce({
    emailType: EMAIL_TYPES.careersApplicationReceived,
    // Also the provider's idempotency key: a try after a crash can't mail twice.
    referenceId: id,
    recipient: email,
    subject: careersEmailSubject({ kind: "application_received", job: title }, locale),
    content: createElement(CareersEmail, { kind: "application_received", locale, job: title, url: `${careersOrigin()}${emailPathPrefix(locale)}/my-applications/${applicationId}` }),
  });
  return result.status === "sent" || (result.status === "duplicate" && !result.inProgress);
}

/** The emails of careers.tallaby.com (ROADMAP.md F-203, 0244). Never throws; one that fails doesn't stop the others. */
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
