import { DEFAULT_PARTNER_TERMS, type PartnerTerms } from "@workspace/lib/partners";
import { REFERRAL_COOKIE_MAX_AGE, REFERRAL_MIN_PAYOUT_PIASTRES } from "@workspace/lib/referrals";
import { formatEgp, formatRate } from "./i18n/format.lib";

/** The program's numbers for the message files, which never type one. `terms`: the signed-in partner's own; public pages show the program's. */
export const programNumbers = (locale: string, terms: PartnerTerms = DEFAULT_PARTNER_TERMS) => ({
  rate: formatRate(terms.percent),
  months: terms.months,
  minimum: formatEgp(REFERRAL_MIN_PAYOUT_PIASTRES, locale),
  days: REFERRAL_COOKIE_MAX_AGE / 86_400,
});
