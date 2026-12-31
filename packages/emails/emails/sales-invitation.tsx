import { SalesInvitationEmail } from "../src/index.js";

export default function SalesInvitation() {
  return SalesInvitationEmail({ locale: "ar", hasLogin: false, url: "https://partners.tallaby.com/set-password#token" });
}
