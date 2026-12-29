import { FreelancerServiceReviewedEmail } from "../src/index.js";

export default function FreelancerServiceReviewed() {
  return FreelancerServiceReviewedEmail({
    outcome: "rejected",
    title: "إدارة إعلانات Meta للمتاجر",
    reason: "أضف ما يشمله السعر، وصورة واحدة على الأقل من أعمالك.",
    servicesUrl: "https://talent.tallaby.com/dashboard/services",
  });
}
