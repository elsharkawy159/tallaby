import { AffiliateSignInCodeEmail } from "../src/index.js";

export default function AffiliateSignInCode() {
  return AffiliateSignInCodeEmail({ locale: "ar", code: "048213", minutes: 10 });
}
