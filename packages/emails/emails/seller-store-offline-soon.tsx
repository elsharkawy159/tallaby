import { SellerStoreOfflineEmail } from "../src/index.js";

export default function SellerStoreOfflineSoon() {
  return SellerStoreOfflineEmail({
    stage: "soon",
    locale: "ar",
    storeName: "متجر النور",
    storeCount: 1,
    walletUrl: "https://dashboard.tallaby.com/wallet",
    orderFee: "$0.03",
    minTopUp: "$5",
    minTopUpEgp: "≈ 270 جنيه",
    feeOnDelivery: false,
  });
}
