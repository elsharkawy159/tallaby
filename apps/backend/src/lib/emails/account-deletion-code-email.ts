import { createElement } from "react";
import { db, sql } from "@workspace/db";
import { resolveEmailLocale, SellerAccountDeletionCodeEmail, sellerAccountDeletionCodeSubject } from "@workspace/emails";
import { EMAIL_TYPES } from "../email-delivery";
import { sendOnce, type SendOnceResult } from "./send-once";

/** How long a code works; the dashboard sets the row's expires_at with the same number. */
const CODE_MINUTES = 10;

/**
 * The code that confirms Settings › Delete account (0207). The dashboard
 * makes the code, stores only its HMAC and posts the plain code here once.
 * The row is re-read: it must be this seller's, unused and not expired, so this
 * route can't mail a code that isn't waiting. The address is the seller's own
 * login email (auth.users), never one from the request. One email per row.
 */
export async function sendSellerAccountDeletionCode(input: {
  sellerId: string;
  codeId: string;
  code: string;
  locale?: string | undefined;
}): Promise<SendOnceResult> {
  const rows = [
    ...((await db.execute(sql`
      SELECT trim(au.email) AS email
        FROM seller_account_deletion_codes c
        JOIN auth.users au ON au.id = c.seller_id
       WHERE c.id = ${input.codeId}::uuid
         AND c.seller_id = ${input.sellerId}::uuid
         AND c.used_at IS NULL
         AND c.expires_at > now()
    `)) as Iterable<{ email: string | null }>),
  ];
  const email = rows[0]?.email;
  if (!email) return { status: "skipped", reason: "not_found" };

  const locale = resolveEmailLocale(input.locale);
  return sendOnce({
    emailType: EMAIL_TYPES.sellerAccountDeletionCode,
    referenceId: input.codeId,
    recipient: email,
    subject: sellerAccountDeletionCodeSubject(locale),
    content: createElement(SellerAccountDeletionCodeEmail, { locale, code: input.code, minutes: CODE_MINUTES }),
  });
}
