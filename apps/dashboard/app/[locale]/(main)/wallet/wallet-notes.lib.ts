/**
 * What a wallet entry says under its type, in the seller's language. The ledger
 * keeps the English text it was written with; a text our code writes maps to
 * `storeWallet.notes.<key>`, and anything else (an admin's own words) returns
 * null and is shown as it was written.
 */
export type WalletNote = { key: string; values?: Record<string, string> };

const FIXED: Readonly<Record<string, string>> = {
  "Tallaby platform fee": "orderFee",
  "Tallaby adjustment": "adjustment",
  "Tallaby launch credit": "launchCredit",
  "Tallaby Plus": "planBasic",
  // The plan's name until 2026-12-30: older entries keep the text they were written with.
  "Tallaby Basic": "planBasic",
  "Tallaby Pro": "planPro",
  "Wallet moved to EGP": "movedToEgp",
  "Wallet moved to USD": "movedToUsd",
  "Balance rounded to whole EGP": "rounded",
  "Opening balance at store-wallet switch-over": "openingBalance",
  "Sale from delivered order": "deliveredSale",
  "Wallet top-up (InstaPay)": "topUpInstapay",
  "Wallet top-up (Vodafone Cash)": "topUpVodafoneCash",
  "Wallet top-up (Kashier)": "topUpKashier",
  "Wallet top-up (Paymob)": "topUpPaymob",
  "Welcome gift": "welcomeGift",
  "Welcome gift expired": "welcomeGiftExpired",
  "Refund of a rejected product ad": "adRefund",
  "Order status emails": "orderStatusEmails",
  "Order notifications": "orderNotifications",
  "WhatsApp order status messages": "whatsappMessages",
  "Remove Tallaby badge": "removeBadge",
};

/** Texts with a value in them: the pattern's one group is that value. */
const WITH_VALUE: readonly (readonly [pattern: RegExp, key: string, value: string])[] = [
  [/^AI credits: (\d+)$/, "aiCredits", "count"],
  [/^Campaign emails: (\d+)$/, "campaignEmails", "count"],
  [/^Domain (\S+) \(1 year\)$/, "domain", "domain"],
  [/^Domain (\S+) renewal \(1 year\)$/, "domainRenewal", "domain"],
  [/^Refund: domain (\S+) was not registered$/, "domainRefund", "domain"],
  [/^Refund: domain (\S+) was not renewed$/, "domainRenewalRefund", "domain"],
];

export function walletNote(description: string | null): WalletNote | null {
  if (!description) return null;
  if (Object.hasOwn(FIXED, description)) return { key: FIXED[description]! };
  for (const [pattern, key, value] of WITH_VALUE) {
    const match = pattern.exec(description);
    if (match) return { key, values: { [value]: match[1]! } };
  }
  return null;
}
