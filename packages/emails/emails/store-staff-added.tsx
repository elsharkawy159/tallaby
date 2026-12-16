import { StoreStaffAddedEmail } from "../src/index.js";

export default function StoreStaffAdded() {
  return StoreStaffAddedEmail({ locale: "ar", storeName: "متجر نور", role: "orders", dashboardUrl: "https://dashboard.tallaby.com/" });
}
