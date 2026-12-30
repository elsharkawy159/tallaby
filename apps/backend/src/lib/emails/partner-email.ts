import { createElement } from "react";
import { and, db, eq, gt, isNotNull, isNull, partnerCloseCodes, partners, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { emailPathPrefix, PartnerEmail, partnerEmailSubject, resolveEmailLocale } from "@workspace/emails";
import { finishPartnerMail, PARTNER_CLOSE_CODE_MINUTES, takePartnerMail, type PartnerMail, type PartnerMailType } from "@workspace/lib/partners/server";
import { toPiastres } from "@workspace/lib/referrals";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { EMAIL_TYPES } from "../email-delivery";
import { egpAmountText } from "./format";
import { sendOnce, type SendOnceResult } from "./send-once";

const PAGES: Record<PartnerMailType, string> = {
  merchant_signed_up: "/merchants",
  first_payment: "/commissions",
  identity_verified: "/payouts",
  identity_rejected: "/payouts",
  payout_paid: "/payouts",
  payout_rejected: "/payouts",
};

const textOrNull = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

/** True once the email is with the provider, now or from an earlier try. */
async function sendOne({ id, type, data, locale, email }: PartnerMail): Promise<boolean> {
  const amount = textOrNull(data.amount);
  const site = `${partnersOrigin()}${emailPathPrefix(locale)}`;
  const result = await sendOnce({
    emailType: `partner_${type}`,
    // Also the provider's idempotency key: a try after a crash can't mail twice.
    referenceId: id,
    recipient: email.trim(),
    subject: partnerEmailSubject(type, locale),
    // Only these three: `data` also holds the transfer's reference, which stays on the site.
    content: createElement(PartnerEmail, {
      kind: type,
      locale,
      merchantName: textOrNull(data.merchantName),
      amount: amount && egpAmountText(toPiastres(amount), locale),
      reason: textOrNull(data.reason),
      url: `${site}${PAGES[type]}`,
      settingsUrl: `${site}/settings`,
    }),
  });
  return result.status === "sent" || (result.status === "duplicate" && !result.inProgress);
}

/**
 * The emails of partners.tallaby.com (ROADMAP.md F-202a, 0242). Never throws; one
 * that fails doesn't stop the others and is tried again after 15 minutes, 3 tries
 * in all (`takePartnerMail`). Two backends can run it at once.
 */
export async function sendPartnerEmails(): Promise<void> {
  try {
    for (const mail of await takePartnerMail()) {
      try {
        await finishPartnerMail(mail.id, await sendOne(mail));
      } catch (error) {
        logServerError("referrals", "partner email failed", { notificationId: mail.id, type: mail.type }, error);
      }
    }
  } catch (error) {
    logServerError("referrals", "partner emails failed", {}, error);
  }
}

/**
 * The code that closes a partner account (0242). The site makes the code, stores
 * only its HMAC and posts the plain code here once. The address is the login's
 * own, never one from the request. One email per code.
 */
export async function sendPartnerCloseCode(input: { codeId: string; code: string; locale?: string | undefined }): Promise<SendOnceResult> {
  const [row] = await db
    .select({
      locale: partners.locale,
      email: sql<string | null>`(SELECT nullif(trim(au.email), '') FROM auth.users au WHERE au.id = ${partners.id})`,
    })
    .from(partnerCloseCodes)
    .innerJoin(partners, eq(partners.id, partnerCloseCodes.partnerId))
    .where(
      and(
        eq(partnerCloseCodes.id, input.codeId),
        isNull(partnerCloseCodes.usedAt),
        gt(partnerCloseCodes.expiresAt, sql`now()`),
        isNotNull(partners.termsAcceptedAt),
      ),
    )
    .limit(1);
  if (!row?.email) return { status: "skipped", reason: "not_found" };
  const locale = resolveEmailLocale(input.locale ?? row.locale);
  return sendOnce({
    emailType: EMAIL_TYPES.partnerCloseCode,
    referenceId: input.codeId,
    recipient: row.email,
    subject: partnerEmailSubject("close_code", locale),
    content: createElement(PartnerEmail, { kind: "close_code", locale, code: input.code, minutes: PARTNER_CLOSE_CODE_MINUTES }),
  });
}
