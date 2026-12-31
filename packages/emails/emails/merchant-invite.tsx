import { MerchantInviteEmail } from "../src/index.js";

export default function MerchantInvite() {
  return MerchantInviteEmail({
    locale: "ar",
    from: "partner",
    senderName: "كريم عادل",
    merchantName: "هدى علي",
    until: "28 فبراير 2027",
    url: "https://www.tallaby.com/invite/token",
    stopUrl: "https://www.tallaby.com/invite/stop/token",
    reminder: false,
  });
}
