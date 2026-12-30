import { CareersEmail } from "../src/index.js";

export default function CareersInterviewPreview() {
  return CareersEmail({
    kind: "interview_scheduled", locale: "ar", toTeam: false, job: "أخصائي مبيعات", url: "https://careers.tallaby.com/my-applications", day: "الثلاثاء، 5 يناير 2027", time: "2:30 م", city: "القاهرة", minutes: 45, mode: "online",
    place: "https://meet.example/abc", instructions: "جهّز أمثلة من عملك السابق.",
  });
}
