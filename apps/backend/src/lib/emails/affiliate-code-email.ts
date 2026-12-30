import { createElement } from "react";
import { affiliateSignInCodes, and, db, eq, gt, isNull, sql } from "@workspace/db";
import { AffiliateSignInCodeEmail, affiliateSignInCodeSubject, resolveEmailLocale } from "@workspace/emails";
import { AFFILIATE_CODE_MINUTES } from "@workspace/lib/store-affiliates";
import { EMAIL_TYPES } from "../email-delivery";
import { sendOnce, type SendOnceResult } from "./send-once";

/**
 * The code that signs an affiliate in to affiliate.tallaby.com (0237). The site makes the code,
 * stores only its HMAC and posts the plain code here once. The address is the open row's own,
 * never one from the request, so this route can't mail anyone else. One email per row.
 */
export async function sendAffiliateSignInCode(input: { codeId: string; code: string; locale?: string | undefined }): Promise<SendOnceResult> {
  const [row] = await db
    .select({ email: affiliateSignInCodes.email })
    .from(affiliateSignInCodes)
    .where(and(eq(affiliateSignInCodes.id, input.codeId), isNull(affiliateSignInCodes.usedAt), gt(affiliateSignInCodes.expiresAt, sql`now()`)))
    .limit(1);
  if (!row) return { status: "skipped", reason: "not_found" };
  const locale = resolveEmailLocale(input.locale);
  return sendOnce({
    emailType: EMAIL_TYPES.affiliateSignInCode,
    referenceId: input.codeId,
    recipient: row.email,
    subject: affiliateSignInCodeSubject(locale),
    content: createElement(AffiliateSignInCodeEmail, { locale, code: input.code, minutes: AFFILIATE_CODE_MINUTES }),
  });
}
