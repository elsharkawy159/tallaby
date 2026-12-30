import { REFERRAL_COOKIE_MAX_AGE, REFERRAL_EARN_MONTHS, REFERRAL_MIN_PAYOUT_PIASTRES, REFERRAL_RATE_PERCENT } from "@workspace/lib/referrals";
import { formatEgp } from "./i18n/format.lib";

/** The program's numbers for the message files, which never type one. */
export const programNumbers = (locale: string) => ({
  rate: `${REFERRAL_RATE_PERCENT}%`,
  months: REFERRAL_EARN_MONTHS,
  minimum: formatEgp(REFERRAL_MIN_PAYOUT_PIASTRES, locale),
  days: REFERRAL_COOKIE_MAX_AGE / 86_400,
});
