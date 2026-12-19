import { MediaBuyerReviewedEmail } from "../src/index.js";

export default function MediaBuyerReviewed() {
  return MediaBuyerReviewedEmail({
    outcome: "rejected",
    reason: "أضف رابط واحد على الأقل لأعمال سابقة.",
    directoryUrl: "https://tallaby.com/media-buyers",
  });
}
