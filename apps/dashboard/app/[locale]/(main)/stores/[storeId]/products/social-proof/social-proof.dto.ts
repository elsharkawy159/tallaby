import { z } from "zod";
import { MIN_ORDER_QUANTITY_MAX } from "@workspace/lib/orders/min-order-quantity";
import { LOW_STOCK_THRESHOLD_MAX, LOW_STOCK_THRESHOLD_MIN } from "@workspace/store-sections/low-stock";
import { PREORDER_DAYS_MAX, isAllowedPreorderDay } from "@workspace/lib/products/preorder";
import { productPageOptionsSchema } from "@workspace/lib/products/page-options";
import { PRODUCT_VIDEOS_MAX } from "@workspace/lib/products/product-videos";

/**
 * The product form's "Reviews and live views" part (0111): reviews the seller
 * really received elsewhere and types in, the live views counter switch, and
 * the low-stock alert (0122, ROADMAP.md F-34), and the stock tracking switch
 * of the inventory section (0138, F-51), its minimum order (0151), "hide when
 * out of stock", the product's videos and its page's advanced settings (0203,
 * F-128).
 * Saved by saveProductSocialProof after createProduct / updateProduct, so
 * actions/products.ts stays untouched.
 */

export const SELLER_REVIEWS_MAX = 50;
export const REVIEWER_NAME_MAX = 80;
export const REVIEW_COMMENT_MAX = 1000;

export const sellerReviewSchema = z.object({
  /** The saved review's id (edit); missing on a review added in this session. */
  id: z.string().uuid().optional(),
  reviewerName: z.string().trim().min(1, "product.reviewerNameRequired").max(REVIEWER_NAME_MAX),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(REVIEW_COMMENT_MAX).optional().default(""),
});

export type SellerReviewInput = z.infer<typeof sellerReviewSchema>;

/** The low-stock threshold; empty (null) means the default, 5. */
export const lowStockThresholdSchema = z.number().int().min(LOW_STOCK_THRESHOLD_MIN).max(LOW_STOCK_THRESHOLD_MAX).nullable();

/** Fewest units per order. Left out, the saved value stays as it is. */
export const minOrderQuantitySchema = z.number().int().min(1).max(MIN_ORDER_QUANTITY_MAX).optional();

/** Pre-order delivery as days after the order (0203); null = not set. */
export const preorderDaysSchema = z.number().int().min(1).max(PREORDER_DAYS_MAX).nullable();

export const productSocialProofSchema = z
  .object({
    showLiveViews: z.boolean(),
    trackStock: z.boolean().default(true),
    showLowStockBadge: z.boolean().default(false),
    lowStockThreshold: lowStockThresholdSchema.default(null),
    minOrderQuantity: minOrderQuantitySchema,
    /** A tracked product at zero stock is hidden until stock comes back (0203). Left out, it stays as it is. */
    hideWhenOutOfStock: z.boolean().optional(),
    /**
     * Pre-order (0179, F-23b). Left out, the saved values stay as they are (the
     * AI and link importers don't send them). On, the stock is never counted,
     * and the delivery may be a date from today (Cairo), days after the order
     * (0203) or neither; a date wins over days.
     */
    preorderEnabled: z.boolean().optional(),
    preorderShipsAt: z.string().nullable().optional(),
    preorderShipsInDays: preorderDaysSchema.optional(),
    /** Storage paths of the product's videos (0203); left out, they stay as they are. */
    videos: z.array(z.string().max(500)).max(PRODUCT_VIDEOS_MAX).optional(),
    /** Advanced settings (0203); each left out stays as it is. */
    pageOptions: productPageOptionsSchema.optional(),
    directCheckout: z.boolean().optional(),
    hideFromListings: z.boolean().optional(),
    reviews: z.array(sellerReviewSchema).max(SELLER_REVIEWS_MAX),
  })
  .superRefine((data, ctx) => {
    if (data.preorderEnabled === true && data.preorderShipsAt && !isAllowedPreorderDay(data.preorderShipsAt)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "product.preorderDateRequired", path: ["preorderShipsAt"] });
    }
  });

export type ProductSocialProofInput = z.infer<typeof productSocialProofSchema>;

export type SocialProofResult = { success: true } | { success: false; error: "invalidInput" | "notFound" | "readOnly" | "generic" };
