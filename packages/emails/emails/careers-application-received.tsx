import { CareersEmail } from "../src/index.js";

export default function CareersApplicationReceivedPreview() {
  return CareersEmail({ kind: "application_received", locale: "ar", job: "أخصائي مبيعات", url: "https://careers.tallaby.com/my-applications" });
}
