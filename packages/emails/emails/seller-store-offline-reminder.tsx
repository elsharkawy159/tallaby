import { SellerStoreOfflineEmail } from "../src/index.js";

export default function SellerStoreOfflineReminder() {
  return SellerStoreOfflineEmail({
    stage: "reminder",
    locale: "ar",
    storeName: "متجر النور",
    storeCount: 1,
    walletUrl: "https://dashboard.tallaby.com/wallet",
    orderFee: "2 جنيه",
    minTopUp: "200 جنيه",
    feeOnDelivery: false,
  });
}
