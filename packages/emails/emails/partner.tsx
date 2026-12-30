import { PartnerEmail } from "../src/index.js";

export default function Partner() {
  return PartnerEmail({
    kind: "payout_rejected",
    locale: "ar",
    merchantName: null,
    amount: "1,250 جنيه",
    reason: "اسم صاحب الحساب مختلف عن الاسم في بطاقتك.",
    url: "https://partners.tallaby.com/payouts",
    settingsUrl: "https://partners.tallaby.com/settings",
  });
}
