import type { PartnerTerms } from "@workspace/lib/partners";
import { commissionPiastres, fromPiastres } from "@workspace/lib/referrals";

/** One merchant who pays `price` every month, over the whole earning time. Piastres. */
export function merchantYear(price: number, terms: PartnerTerms) {
  const share = commissionPiastres(fromPiastres(price), terms.percent);
  return { share, total: share * terms.months };
}

/** Paying merchants in each of the example dashboard's months, oldest first. */
const ACTIVE = [1, 2, 4, 5, 7, 8];
const SIGN_UPS = 12;
/** The months the example partner hasn't withdrawn yet. */
const NOT_WITHDRAWN = 2;

/** The example dashboard: its numbers follow from merchants who each pay `price` a month, so they always agree. */
export function exampleDashboard(price: number, terms: PartnerTerms) {
  const { share } = merchantYear(price, terms);
  const months = ACTIVE.map((merchants) => merchants * share);
  const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);
  return { signUps: SIGN_UPS, active: ACTIVE.at(-1)!, months, earned: sum(months), available: sum(months.slice(-NOT_WITHDRAWN)) };
}
