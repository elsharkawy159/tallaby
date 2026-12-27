import { getLocale, getTranslations } from "next-intl/server";
import { getSellerReviews } from "@/actions/reviews";
import { getSellerQuestions } from "@/actions/products";
import { VendorReviewsTabs, VendorQASection } from "./reviews.chunks";
import { reviewRows } from "./reviews.lib";

/** Reviews and questions of the store in the address (`/stores/<id>/reviews`, F-145d), checked by the page. */
export async function VendorReviewsData({ storeId, showEmails }: { storeId: string; showEmails: boolean }) {
  // The actions check the store belongs to the session's seller again.
  const questionStoreId = storeId;
  const [productRes, storeRes, qres, t, locale] = await Promise.all([
    getSellerReviews({ storeId: questionStoreId, limit: 100, offset: 0, reviewType: "product" }),
    getSellerReviews({ storeId: questionStoreId, limit: 100, offset: 0, reviewType: "store" }),
    getSellerQuestions({ storeId: questionStoreId, limit: 100, offset: 0 }),
    getTranslations("reviews"),
    getLocale(),
  ]);

  // A failed read is the error page with its Try again, never "no reviews yet".
  if (![productRes, storeRes, qres].every((result) => result.success)) throw new Error("reviews_not_loaded");

  const productReviews: any[] = Array.isArray((productRes as any)?.data)
    ? ((productRes as any).data as any[])
    : [];
  const storeReviews: any[] = Array.isArray((storeRes as any)?.data)
    ? ((storeRes as any).data as any[])
    : [];
  const questionsRaw: any[] = Array.isArray((qres as any)?.data)
    ? ((qres as any).data as any[])
    : [];

  return (
    <>
      <VendorReviewsTabs
        productRows={reviewRows(productReviews, { t, locale, showEmails })}
        storeRows={reviewRows(storeReviews, { t, locale, showEmails })}
      />
      <VendorQASection
        storeId={questionStoreId}
        questions={questionsRaw.map((q: any) => ({
          id: q.id,
          question: q.question,
          isAnswered: Boolean(q.isAnswered),
          createdAt: q.createdAt,
          productId: q.productId,
          productTitle: q.productTitle,
          productImage: Array.isArray(q.productImages)
            ? q.productImages[0]
            : null,
          answers: Array.isArray(q.answers) ? q.answers : [],
        }))}
      />
    </>
  );
}
