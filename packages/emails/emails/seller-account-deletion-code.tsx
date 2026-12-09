import { SellerAccountDeletionCodeEmail } from "../src/index.js";

export default function SellerAccountDeletionCode() {
  return SellerAccountDeletionCodeEmail({ locale: "ar", code: "048213", minutes: 10 });
}
