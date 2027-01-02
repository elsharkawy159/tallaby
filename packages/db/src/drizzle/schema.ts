import { pgTable, index, foreignKey, uuid, text, integer, jsonb, timestamp, numeric, varchar, smallint, unique, boolean, pgPolicy, uniqueIndex, real, bigint, date, check, pgView, pgEnum, primaryKey, type AnyPgColumn } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const addressType = pgEnum("address_type", ['shipping', 'billing', 'both'])
export const couponType = pgEnum("coupon_type", ['percentage', 'fixed_amount', 'buy_x_get_y', 'free_shipping'])
export const dealType = pgEnum("deal_type", ['daily_deal', 'lightning_deal', 'deal_of_the_day', 'best_deal', 'clearance'])
export const fulfillmentType = pgEnum("fulfillment_type", ['seller_fulfilled', 'platform_fulfilled', 'fba', 'digital'])
export const itemCondition = pgEnum("item_condition", ['new', 'renewed', 'refurbished', 'used_like_new', 'used_very_good', 'used_good', 'used_acceptable'])
export const notificationType = pgEnum("notification_type", ['order_update', 'shipment_update', 'price_drop', 'review_response', 'marketing'])
export const orderStatus = pgEnum("order_status", ['pending', 'payment_processing', 'confirmed', 'shipping_soon', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'refund_requested', 'refunded', 'returned'])
export const orderSource = pgEnum("order_source", ['website', 'external', 'storefront', 'manual'])
export const paymentStatus = pgEnum("payment_status", ['pending', 'authorized', 'paid', 'failed', 'refunded', 'partially_refunded', 'collected'])
export const promotionType = pgEnum("promotion_type", ['percentage', 'fixed_amount', 'buy_x_get_y', 'free_shipping'])
export const returnReason = pgEnum("return_reason", ['defective', 'damaged', 'wrong_item', 'not_as_described', 'better_price', 'no_longer_needed', 'unauthorized_purchase', 'other'])
export const sellerStatus = pgEnum("seller_status", ['pending', 'approved', 'suspended', 'restricted'])
export const shippingSpeed = pgEnum("shipping_speed", ['standard', 'expedited', 'priority', 'one_day', 'same_day'])
export const userRole = pgEnum("user_role", ['customer', 'seller', 'admin', 'support', 'driver', 'marketing'])
export const productType = pgEnum("product_type", ['physical', 'digital'])
export const productStatus = pgEnum("product_status", ['draft', 'pending', 'active', 'rejected'])
/** Seller ledger entry types; top_up, service_charge, adjustment and fee_reversal added for the store wallet (0060). */
export const transactionType = pgEnum("transaction_type", ['sale', 'refund', 'withdrawal', 'fee', 'top_up', 'service_charge', 'adjustment', 'fee_reversal'])
export const digitalProductType = pgEnum("digital_product_type", ['digital_download', 'ebook', 'template', 'design_asset', 'audio', 'video', 'course', 'ai_prompt', 'software', 'font', 'printable', 'game_asset', 'gift_card', 'license_key', 'external_access', 'bundle'])
export const digitalDeliveryMethod = pgEnum("digital_delivery_method", ['automatic', 'manual'])
export const digitalFulfillmentStatus = pgEnum("digital_fulfillment_status", ['pending', 'delivered', 'downloaded', 'expired', 'revoked', 'failed'])
export const digitalAccessAction = pgEnum("digital_access_action", ['grant', 'download', 'view', 'resend', 'revoke', 'reinstate'])
export const licenseKeyStatus = pgEnum("license_key_status", ['available', 'reserved', 'assigned', 'revoked'])
export const shipmentStatus = pgEnum("shipment_status", ['pending', 'assigned', 'out_for_delivery', 'delivered', 'failed', 'returned', 'cancelled'])

/**
 * User-wallet enums (migration 0025). Distinct from the seller-only
 * `transaction_type` above, which belongs to `wallet_transactions`/`seller_wallet`
 * and is deliberately left untouched.
 */
export const walletStatus = pgEnum("wallet_status", ['active', 'frozen', 'closed'])
export const walletTransactionType = pgEnum("wallet_transaction_type", ['top_up', 'payout', 'commission', 'order_payment', 'refund', 'adjustment', 'bonus', 'commission_reversal'])
export const walletTransactionStatus = pgEnum("wallet_transaction_status", ['pending', 'completed', 'failed', 'reversed'])
export const walletTopUpStatus = pgEnum("wallet_top_up_status", ['pending', 'processing', 'succeeded', 'failed', 'cancelled'])
export const walletPayoutStatus = pgEnum("wallet_payout_status", ['pending', 'approved', 'processing', 'completed', 'rejected', 'cancelled', 'failed'])

/**
 * Affiliate program (migration 0029). `commission` on `walletTransactionType`
 * above already covers the earn side (reserved for exactly this by 0025's
 * comment); `commission_reversal` is the one additive value this phase adds,
 * for the debit side of a reversed/returned order.
 */
export const affiliateStatus = pgEnum("affiliate_status", ['active', 'inactive'])
export const affiliateCommissionType = pgEnum("affiliate_commission_type", ['commission', 'reversal'])
export const affiliateCommissionStatus = pgEnum("affiliate_commission_status", ['pending', 'earned', 'reversed', 'cancelled'])

/**
 * Seller fulfillment (migration 0040). Service types are structural (code
 * branches on them); only plans are admin-managed data. Mirrored as plain
 * constants in `@workspace/lib/fulfillment` for client-safe use.
 */
export const fulfillmentServiceType = pgEnum("fulfillment_service_type", ['storage', 'packaging', 'delivery', 'customer_service', 'returns'])
export const fulfillmentProvider = pgEnum("fulfillment_provider", ['seller', 'tallaby'])
export const fulfillmentModel = pgEnum("fulfillment_model", ['seller_managed', 'tallaby_fulfillment'])
export const fulfillmentServiceStatus = pgEnum("fulfillment_service_status", ['requested', 'under_review', 'awaiting_agreement', 'active', 'paused', 'rejected'])
export const fulfillmentReviewStatus = pgEnum("fulfillment_review_status", ['pending_contact', 'contacted', 'configured'])
export const fulfillmentAgreementStatus = pgEnum("fulfillment_agreement_status", ['draft', 'proposed', 'accepted', 'active', 'superseded', 'terminated'])

/** Order-level discount line stored on orders.discounts (jsonb). */
export type OrderDiscountType =
	| 'coupon'
	| 'free_shipping_coupon'
	| 'threshold_free_shipping'
	| 'seller_free_shipping'
	/** Admin-entered discount (external-order pricing, or an order price edit). */
	| 'manual_adjustment'
	/** A seller's own discount on a manual order; lowers the seller's line totals. */
	| 'seller_discount'
	/** A cross-sell offer (F-32); lowers the offer line's total. */
	| 'cross_sell'
	/** A quantity tier (F-07); lowers the product's line totals. */
	| 'quantity_offer'
	/** An automatic store discount (F-13a); the label is the rule's own name. */
	| 'automatic_discount'

export type OrderCouponDiscountType =
	| 'percentage'
	| 'fixed_amount'
	| 'buy_x_get_y'
	| 'free_shipping'

export interface OrderDiscountLine {
	type: OrderDiscountType
	label: string
	amount: string
	code?: string
	couponId?: string
	couponDiscountType?: OrderCouponDiscountType
}

export const deliveries = pgTable("deliveries", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	shipmentId: uuid("shipment_id").notNull(),
	driverId: uuid("driver_id"),
	status: text().default('pending'),
	deliveryNotes: text("delivery_notes"),
	attemptCount: integer("attempt_count").default(0),
	recipientName: text("recipient_name"),
	proofOfDelivery: jsonb("proof_of_delivery"),
	receivedAt: timestamp("received_at", { withTimezone: true, mode: 'string' }),
	startedAt: timestamp("started_at", { withTimezone: true, mode: 'string' }),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("delivery_driver_id_idx").using("btree", table.driverId.asc().nullsLast().op("uuid_ops")),
	index("delivery_shipment_id_idx").using("btree", table.shipmentId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.driverId],
			foreignColumns: [users.id],
			name: "deliveries_driver_id_users_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.shipmentId],
			foreignColumns: [shipments.id],
			name: "deliveries_shipment_id_shipments_id_fk"
		}).onDelete("cascade"),
]);

export const payments = pgTable("payments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	method: text().notNull(),
	currency: text().default('EGP'),
	status: paymentStatus().default('pending'),
	transactionId: text("transaction_id"),
	paymentMethodId: uuid("payment_method_id"),
	paymentData: jsonb("payment_data"),
	errorMessage: text("error_message"),
	authorizedAt: timestamp("authorized_at", { withTimezone: true, mode: 'string' }),
	capturedAt: timestamp("captured_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("payment_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("payment_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "payments_order_id_orders_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.paymentMethodId],
			foreignColumns: [paymentMethods.id],
			name: "payments_payment_method_id_payment_methods_id_fk"
		}).onDelete("set null"),
]);

export const carts = pgTable("carts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	sessionId: text("session_id"),
	status: text().default('active'),
	currency: text().default('EGP'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	lastActivity: timestamp("last_activity", { withTimezone: true, mode: 'string' }).defaultNow(),
	reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true, mode: 'string' }),
	reminderSentBy: uuid("reminder_sent_by"),
	/** NULL = tallaby.com marketplace cart; set = that seller's storefront cart (0045). */
	storeSellerId: uuid("store_seller_id"),
	/** The storefront cart's store (0050). Filled from the primary store by trigger when omitted. */
	storeId: uuid("store_id"),
}, (table) => [
	index("cart_session_id_idx").using("btree", table.sessionId.asc().nullsLast().op("text_ops")),
	index("cart_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	index("carts_status_last_activity_idx").using("btree", table.status.asc().nullsLast().op("text_ops"), table.lastActivity.desc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "carts_user_id_users_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.reminderSentBy],
			foreignColumns: [users.id],
			name: "carts_reminder_sent_by_fkey"
		}).onDelete("set null"),
	index("carts_user_store_status_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops"), table.storeSellerId.asc().nullsLast().op("uuid_ops"), table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.storeSellerId],
			foreignColumns: [sellers.id],
			name: "carts_store_seller_id_fkey"
		}).onDelete("cascade"),
	index("carts_user_store_id_status_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops"), table.storeId.asc().nullsLast().op("uuid_ops"), table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "carts_store_id_fkey"
		}).onDelete("cascade"),
]);

export const categories = pgTable("categories", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: varchar(),
	slug: varchar(),
	level: smallint(),
	parentId: uuid("parent_id"),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	imageUrl: text("image_url"),
	nameAr: text("name_ar"),
	/** Denormalized count of storefront-visible (status = active) products. */
	productCount: integer("product_count").default(0).notNull(),
	/** F-108e (0191): which product type this category is for; a child always has its parent's kind (trigger). */
	productKind: text("product_kind").default('physical').notNull(),
}, (table) => [
	check("categories_product_kind_check", sql`product_kind IN ('physical', 'digital')`),
	// This table had no indexes at all.
	index("category_slug_idx").using("btree", table.slug.asc().nullsLast().op("text_ops")),
	index("category_parent_id_idx").using("btree", table.parentId.asc().nullsLast().op("uuid_ops")),
	index("category_product_count_idx").using("btree", table.productCount.desc().nullsLast().op("int4_ops")).where(sql`product_count > 0`),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "categories_parent_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const coupons = pgTable("coupons", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id"),
	code: text().notNull(),
	name: text().notNull(),
	description: text(),
	discountType: couponType("discount_type").notNull(),
	discountValue: numeric("discount_value", { precision: 10, scale:  2 }).notNull(),
	minimumPurchase: numeric("minimum_purchase", { precision: 10, scale:  2 }),
	maximumDiscount: numeric("maximum_discount", { precision: 10, scale:  2 }),
	isActive: boolean("is_active").default(true),
	isOneTimeUse: boolean("is_one_time_use").default(false),
	usageLimit: integer("usage_limit"),
	usageCount: integer("usage_count").default(0),
	perUserLimit: integer("per_user_limit"),
	applicableTo: jsonb("applicable_to"),
	excludeItems: jsonb("exclude_items"),
	// 0114: storefront pop-up ('enter' | 'exit' | 'random') and the visitor's minutes to use it.
	popupTrigger: text("popup_trigger"),
	popupDurationMinutes: integer("popup_duration_minutes"),
	// 0149: the seller chose to list this coupon in the store's cart.
	showInCart: boolean("show_in_cart").default(false).notNull(),
	/** The coupon's store (0160, F-87); NULL = every store of the seller (legacy). Not read yet. */
	storeId: uuid("store_id"),
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("coupon_code_idx").using("btree", table.code.asc().nullsLast().op("text_ops")),
	index("coupon_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	index("coupon_seller_popup_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")).where(sql`popup_trigger IS NOT NULL`),
	check("coupons_popup_check", sql`(popup_trigger IS NULL AND popup_duration_minutes IS NULL) OR (popup_trigger IN ('enter', 'exit', 'random') AND popup_duration_minutes BETWEEN 1 AND 43200)`),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "coupons_seller_id_sellers_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "coupons_store_id_fkey"
		}).onDelete("cascade"),
	unique("coupons_code_unique").on(table.code),
]);

export const notifications = pgTable("notifications", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	type: notificationType().notNull(),
	title: text().notNull(),
	message: text().notNull(),
	data: jsonb(),
	isRead: boolean("is_read").default(false),
	readAt: timestamp("read_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("notification_type_idx").using("btree", table.type.asc().nullsLast().op("enum_ops")),
	index("notification_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "notifications_user_id_users_id_fk"
		}).onDelete("cascade"),
]);

export const contacts = pgTable("contacts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id"),
	fullName: text("full_name").notNull(),
	email: text().notNull(),
	phone: text(),
	subject: text().notNull(),
	message: text().notNull(),
	requestCall: boolean("request_call").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	isReplied: boolean("is_replied").default(false).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "contacts_user_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	pgPolicy("Enable insert access for all users", { as: "permissive", for: "insert", to: ["public"], withCheck: sql`true`  }),
	// 0049: the authenticated read-all policy was dropped (exposed every submission).
]);

export const paymentMethods = pgTable("payment_methods", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	type: text().notNull(),
	provider: text(),
	isDefault: boolean("is_default").default(false),
	paymentData: jsonb("payment_data"),
	nickname: text(),
	expiryMonth: text("expiry_month"),
	expiryYear: text("expiry_year"),
	last4: text(),
	billingAddressId: uuid("billing_address_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("payment_methods_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.billingAddressId],
			foreignColumns: [userAddresses.id],
			name: "payment_methods_billing_address_id_user_addresses_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "payment_methods_user_id_users_id_fk"
		}).onDelete("cascade"),
]);

export const productVariants = pgTable("product_variants", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id"),
	title: varchar(),
	price: jsonb(),
	stock: integer().default(0),
	sku: varchar(),
	imageUrl: varchar("image_url"),
	images: jsonb(),
	isDefault: boolean("is_default").default(false),
	localized: jsonb(),
	position: integer().default(1),
	option1: varchar(),
	option2: varchar(),
	option3: varchar(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
	barCode: varchar("bar_code"),
	locale: text().default('en'),
/** Vendor-set discount expiry for this variant's own price; null = no expiry (toggle off in the dashboard). */
	discountEndsAt: timestamp("discount_ends_at", { withTimezone: true, mode: 'string' }),
	/** Weight of one variant in grams (0214, F-150); null = use the product's weight. */
	weightGrams: integer("weight_grams"),
}, (table) => [
	// No index existed on this FK — every variant lookup by product was a seq scan.
	index("product_variants_product_id_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_variants_product_id_fkey"
		}).onDelete("cascade"),
	check("product_variants_stock_non_negative", sql`stock >= 0`),
	check("product_variants_weight_grams_check", sql`weight_grams IS NULL OR (weight_grams > 0 AND weight_grams <= 1000000)`),
]);

export const refunds = pgTable("refunds", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	returnId: uuid("return_id"),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	reason: text().notNull(),
	refundMethod: text("refund_method").notNull(),
	status: text().default('pending'),
	transactionId: text("transaction_id"),
	notes: text(),
	refundedBy: uuid("refunded_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	processedAt: timestamp("processed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("refund_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("refund_return_id_idx").using("btree", table.returnId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "refunds_order_id_orders_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.refundedBy],
			foreignColumns: [users.id],
			name: "refunds_refunded_by_users_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.returnId],
			foreignColumns: [returns.id],
			name: "refunds_return_id_returns_id_fk"
		}).onDelete("set null"),
]);

export const sellers = pgTable("sellers", {
	id: uuid().primaryKey().notNull(),
	businessName: text("business_name").notNull(),
	displayName: text("display_name").notNull(),
	slug: text().notNull(),
	description: text(),
	logoUrl: text("logo_url"),
	bannerUrl: text("banner_url"),
	taxId: text("tax_id"),
	registrationNumber: text("registration_number"),
	status: sellerStatus().default('pending'),
	verificationDetails: jsonb("verification_details"),
	returnPolicy: text("return_policy"),
	shippingPolicy: text("shipping_policy"),
	privacyPolicy: text("privacy_policy"),
	isVerified: boolean("is_verified").default(false),
	approvedCategories: jsonb("approved_categories"),
	supportEmail: text("support_email").notNull(),
	supportPhone: text("support_phone"),
	commissionRate: real("commission_rate").default(sql`'5'`).notNull(),
	isCommissionExempt: boolean("is_commission_exempt").default(false).notNull(),
	freeDelivery: boolean("free_delivery").default(false).notNull(),
	feeStructure: jsonb("fee_structure"),
	taxInformation: jsonb("tax_information"),
	storeRating: real("store_rating"),
	positiveRatingPercent: real("positive_rating_percent"),
	totalRatings: integer("total_ratings").default(0),
	productCount: integer("product_count").default(0),
	/** @deprecated Never written. Superseded by seller_fulfillment_profiles / seller_fulfillment_services (0040). */
	fulfillmentOptions: jsonb("fulfillment_options"),
	payoutSchedule: text("payout_schedule").default('biweekly'),
	lastPayoutDate: timestamp("last_payout_date", { withTimezone: true, mode: 'string' }),
	lastPayoutAmount: numeric("last_payout_amount", { precision: 10, scale:  2 }),
	walletBalance: numeric("wallet_balance", { precision: 10, scale:  2 }).default('0'),
	stripeAccountId: text("stripe_account_id"),
	stripeOnboardingComplete: boolean("stripe_onboarding_complete").default(false),
	payoutEnabled: boolean("payout_enabled").default(false),
	identityVerified: boolean("identity_verified").default(false),
	identityDocsUrl: text("identity_docs_url"),
	onboardingStep: integer("onboarding_step").default(0),
	onboardingComplete: boolean("onboarding_complete").default(false),
	storeDescription: text("store_description"),
	externalIds: jsonb("external_ids"),
	sellerLevel: text("seller_level").default('standard'),
	joinDate: timestamp("join_date", { withTimezone: true, mode: 'string' }).defaultNow(),
	sellerMetrics: jsonb("seller_metrics"),
	/** Storefront at {subdomain}.tallaby.com. Leave unset on insert: a DB trigger replaces the '' default (0044). */
	subdomain: text().default('').notNull(),
	subdomainUpdatedAt: timestamp("subdomain_updated_at", { withTimezone: true, mode: 'string' }),
	/** What the store sells, shown on its storefront (0046). */
	storeCategory: text("store_category"),
	storeCategoryAr: text("store_category_ar"),
	/** Account plan id; limits live in @workspace/lib/plans (0050). */
	plan: text().default('free').notNull(),
	/** Pro: stops at plan_expires_at instead of renewing (0137). */
	planCancelAtPeriodEnd: boolean("plan_cancel_at_period_end").default(false).notNull(),
	/** A renewal the wallet couldn't pay keeps Pro until this time (0137). */
	planGraceUntil: timestamp("plan_grace_until", { withTimezone: true, mode: 'string' }),
	/** Pro given by an admin: never charged, not counted as income (0137). */
	planAdminGranted: boolean("plan_admin_granted").default(false).notNull(),
	planStartedAt: timestamp("plan_started_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	planExpiresAt: timestamp("plan_expires_at", { withTimezone: true, mode: 'string' }),
	/** Billing interval of the current plan period: monthly | quarterly | half_yearly | yearly (0216, 0233). */
	planInterval: text("plan_interval").default('monthly').notNull(),
	/** Plan taking over at period end (downgrade or cancel): free | basic | pro; NULL = none (0216). */
	planNext: text("plan_next"),
	planNextInterval: text("plan_next_interval"),
	/** Company name, address and tax number for the seller's invoices; NULL = none (0233). */
	billingDetails: jsonb("billing_details"),
	/** Audited admin override of the plan's store limit (D27). NULL = plan limit. */
	maxStoresOverride: integer("max_stores_override"),
	/** Platform fee plan (flat EGP 5 since 0067); amounts live in @workspace/lib/orders/platform-fee. */
	feePlan: text("fee_plan").default('flat_5').notNull(),
	/** 7-day no-fee trial from the first store's created_at; every seller was backfilled true (0067). Paused for new sellers: default false since 0119. */
	feeTrialEligible: boolean("fee_trial_eligible").default(false).notNull(),
	/** New sellers (created after 0119) get the EGP 100 welcome gift on finishing setup; existing sellers are false. */
	welcomeGiftEligible: boolean("welcome_gift_eligible").default(true).notNull(),
	/** Set once by startFeeTrialIfNeeded (stores insert trigger, 0067), with feeTrialEndsAt. */
	feeTrialStartedAt: timestamp("fee_trial_started_at", { withTimezone: true, mode: 'string' }),
	feeTrialEndsAt: timestamp("fee_trial_ends_at", { withTimezone: true, mode: 'string' }),
	/** 'store_created' (0067) | 'publish' | 'product_active' | 'admin' (0059). */
	feeTrialStartTrigger: text("fee_trial_start_trigger"),
	feePlanEffectiveAt: timestamp("fee_plan_effective_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	/** Where the seller heard about Tallaby, asked once on the dashboard (0099). Values: HEARD_ABOUT_US_SOURCES. */
	heardAboutUs: text("heard_about_us"),
	/** Free text for heard_about_us = 'other', max 120 chars (0099). */
	heardAboutUsOther: text("heard_about_us_other"),
	/** When the seller answered; NULL = not asked yet (0099). */
	heardAboutUsAt: timestamp("heard_about_us_at", { withTimezone: true, mode: 'string' }),
	/** Last time an admin opened WhatsApp for this seller from Admin › Sellers; NULL = never (0113). */
	adminContactedAt: timestamp("admin_contacted_at", { withTimezone: true, mode: 'string' }),
	adminContactedBy: uuid("admin_contacted_by"),
	/** Affiliate program (0117, F-37): this seller's share code, created on first visit to /earn. */
	referralCode: text("referral_code"),
	/** The partner whose link this account signed up through (`partners.id`, a login id, since 0242); set once at account creation. */
	referredBySellerId: uuid("referred_by_seller_id"),
	referredAt: timestamp("referred_at", { withTimezone: true, mode: 'string' }),
	/** Set once the seller reaches 10 successful referrals and 10 stores; only an admin re-lock clears it. */
	referralUnlockedAt: timestamp("referral_unlocked_at", { withTimezone: true, mode: 'string' }),
	/** An admin found this referred account fake: it stops counting toward its referrer's unlock. */
	referralExcludedAt: timestamp("referral_excluded_at", { withTimezone: true, mode: 'string' }),
	/** What the sign-up knew of where they came from: SignupOrigin (@workspace/lib/sales/origin), written once, never trusted (0248). */
	signupOrigin: jsonb("signup_origin"),
	/** The source name of the partner's link that brought them, for the partner's lists (0254). */
	referralSource: text("referral_source"),
	/** When they allowed the partner of `referredBySellerId` to see their phone number; NULL: not allowed (0254). */
	partnerContactConsentAt: timestamp("partner_contact_consent_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("sellers_heard_about_us_idx").using("btree", table.heardAboutUs.asc().nullsLast().op("text_ops")).where(sql`heard_about_us IS NOT NULL`),
	index("sellers_signup_email_idx").using("btree", sql`(signup_origin->>'emailHash')`).where(sql`signup_origin->>'emailHash' IS NOT NULL`),
	check("sellers_plan_interval_check", sql`plan_interval IN ('monthly', 'quarterly', 'half_yearly', 'yearly')`),
	check("sellers_plan_next_check", sql`plan_next IS NULL OR plan_next IN ('free', 'basic', 'pro')`),
	check("sellers_plan_next_interval_check", sql`plan_next_interval IS NULL OR plan_next_interval IN ('monthly', 'quarterly', 'half_yearly', 'yearly')`),
	check("sellers_heard_about_us_check", sql`heard_about_us IS NULL OR heard_about_us IN ('facebook', 'instagram', 'youtube', 'tiktok', 'google', 'friend', 'other')`),
	check("sellers_heard_about_us_other_check", sql`heard_about_us_other IS NULL OR char_length(heard_about_us_other) <= 120`),
	uniqueIndex("sellers_subdomain_key").using("btree", table.subdomain.asc().nullsLast().op("text_ops")),
	index("seller_business_name_idx").using("btree", table.businessName.asc().nullsLast().op("text_ops")),
	index("seller_display_name_idx").using("btree", table.displayName.asc().nullsLast().op("text_ops")),
	uniqueIndex("seller_slug_idx").using("btree", table.slug.asc().nullsLast().op("text_ops")),
	index("seller_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
			columns: [table.id],
			foreignColumns: [users.id],
			name: "sellers_id_users_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.adminContactedBy],
			foreignColumns: [users.id],
			name: "sellers_admin_contacted_by_fkey"
		}).onDelete("set null"),
	uniqueIndex("sellers_referral_code_key").using("btree", table.referralCode).where(sql`referral_code IS NOT NULL`),
	index("sellers_referred_by_idx").using("btree", table.referredBySellerId).where(sql`referred_by_seller_id IS NOT NULL`),
	foreignKey({
			columns: [table.referredBySellerId],
			foreignColumns: [partners.id],
			name: "sellers_referred_by_seller_id_partner_fkey"
		}).onDelete("restrict"),
	check("sellers_referral_code_format", sql`referral_code IS NULL OR referral_code ~ '^[A-HJ-NP-Z2-9]{7}$'`),
	check("sellers_not_self_referred", sql`referred_by_seller_id IS NULL OR referred_by_seller_id <> id`),
	unique("sellers_slug_unique").on(table.slug),
]);

/** Subdomains a seller used before; the storefront redirects them (0044). */
export const sellerSubdomainRedirects = pgTable("seller_subdomain_redirects", {
	subdomain: text().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** The store the old subdomain belonged to (0050). Filled from the primary store by trigger when omitted. */
	storeId: uuid("store_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("seller_subdomain_redirects_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	index("seller_subdomain_redirects_store_id_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "seller_subdomain_redirects_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "seller_subdomain_redirects_store_id_fkey"
		}).onDelete("cascade"),
]);

/** A seller's own domain for their storefront, e.g. faster-eg.com (0048). Apex only; www redirects in Vercel. */
export const sellerCustomDomains = pgTable("seller_custom_domains", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** The store this domain serves (0050). Filled from the primary store by trigger when omitted. */
	storeId: uuid("store_id"),
	domain: text().notNull(),
	/** pending | active | failed */
	status: text().default('pending').notNull(),
	/** DNS records Vercel asks for to prove ownership (TXT), when it asks. */
	verification: jsonb(),
	lastError: text("last_error"),
	verifiedAt: timestamp("verified_at", { withTimezone: true, mode: 'string' }),
	lastCheckedAt: timestamp("last_checked_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** vercel | cloudflare: who serves this domain (0177). New rows take CUSTOM_DOMAIN_PROVIDER. */
	provider: text().default('vercel').notNull(),
	/** What the provider returned on attach (0177), e.g. Cloudflare's `{ hostnames: { [host]: id } }`, or null. */
	providerMeta: jsonb("provider_meta"),
}, (table) => [
	check("seller_custom_domains_provider_check", sql`provider IN ('vercel', 'cloudflare')`),
	check("seller_custom_domains_provider_meta_check", sql`provider_meta IS NULL OR jsonb_typeof(provider_meta) = 'object'`),
	uniqueIndex("seller_custom_domains_seller_id_key").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("seller_custom_domains_domain_key").using("btree", table.domain.asc().nullsLast().op("text_ops")),
	index("seller_custom_domains_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	uniqueIndex("seller_custom_domains_store_id_key").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "seller_custom_domains_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "seller_custom_domains_store_id_fkey"
		}).onDelete("cascade"),
]);

/** Single-use codes carrying a session from tallaby.com to a custom domain (0048). */
export const authHandoffCodes = pgTable("auth_handoff_codes", {
	codeHash: text("code_hash").primaryKey().notNull(),
	targetOrigin: text("target_origin").notNull(),
	accessToken: text("access_token").notNull(),
	refreshToken: text("refresh_token").notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("auth_handoff_codes_expires_at_idx").using("btree", table.expiresAt.asc().nullsLast().op("timestamptz_ops")),
]);

export const shipmentItems = pgTable("shipment_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	shipmentId: uuid("shipment_id").notNull(),
	orderItemId: uuid("order_item_id").notNull(),
	quantity: integer().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("shipment_items_order_item_id_idx").using("btree", table.orderItemId.asc().nullsLast().op("uuid_ops")),
	index("shipment_items_shipment_id_idx").using("btree", table.shipmentId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderItemId],
			foreignColumns: [orderItems.id],
			name: "shipment_items_order_item_id_order_items_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.shipmentId],
			foreignColumns: [shipments.id],
			name: "shipment_items_shipment_id_shipments_id_fk"
		}).onDelete("cascade"),
]);

/**
 * One row per bulk "Assign" / "Assign all" action from the shipping app's
 * Confirmed tab. `seq` is a human-friendly display id (BATCH-00007);
 * `exportFormat` is null for providers with no sheet handoff (e.g. Tallaby),
 * so the batch detail page can hide the download button without a query.
 */
export const shipmentBatches = pgTable("shipment_batches", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	seq: integer().generatedAlwaysAsIdentity(),
	providerId: uuid("provider_id").notNull(),
	createdBy: uuid("created_by"),
	orderCount: integer("order_count").notNull(),
	exportFormat: text("export_format"),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("shipment_batches_created_at_idx").using("btree", table.createdAt.desc()),
	index("shipment_batches_provider_id_idx").using("btree", table.providerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.providerId],
			foreignColumns: [shippingProviders.id],
			name: "shipment_batches_provider_id_shipping_providers_id_fk"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "shipment_batches_created_by_users_id_fk"
		}).onDelete("set null"),
]);

/** One row per order in a batch. `riderId` is set only for Tallaby batches. */
export const shipmentBatchItems = pgTable("shipment_batch_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	batchId: uuid("batch_id").notNull(),
	orderId: uuid("order_id").notNull(),
	riderId: uuid("rider_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("shipment_batch_items_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	unique("shipment_batch_items_batch_id_order_id_unique").on(table.batchId, table.orderId),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [shipmentBatches.id],
			name: "shipment_batch_items_batch_id_shipment_batches_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "shipment_batch_items_order_id_orders_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.riderId],
			foreignColumns: [users.id],
			name: "shipment_batch_items_rider_id_users_id_fk"
		}).onDelete("set null"),
]);

/**
 * The Auto Confirm / Auto Assign toggles on the shipping app's Orders page.
 * Operation-wide, not per-admin — "auto assign is on" is a property of the
 * dispatch operation, so the boolean primary key with its CHECK makes a second
 * row impossible and no caller has to pick which settings row is authoritative.
 *
 * `autoAssignProviderId` null means our own fleet (the `tallaby` provider,
 * resolved by code at run time); the column exists so auto-assign can later be
 * pointed at a specific external provider without another migration.
 */
export const shippingAutomation = pgTable("shipping_automation", {
	id: boolean().default(true).primaryKey().notNull(),
	autoConfirm: boolean("auto_confirm").default(false).notNull(),
	autoAssign: boolean("auto_assign").default(false).notNull(),
	autoAssignProviderId: uuid("auto_assign_provider_id"),
	updatedBy: uuid("updated_by"),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.autoAssignProviderId],
			foreignColumns: [shippingProviders.id],
			name: "shipping_automation_auto_assign_provider_id_shipping_providers_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.updatedBy],
			foreignColumns: [users.id],
			name: "shipping_automation_updated_by_users_id_fk"
		}).onDelete("set null"),
	check("shipping_automation_singleton", sql`id`),
]);

export const productQuestions = pgTable("product_questions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	userId: uuid("user_id").notNull(),
	question: text().notNull(),
	isAnonymous: boolean("is_anonymous").default(false),
	status: text().default('pending'),
	voteCount: integer("vote_count").default(0),
	isAnswered: boolean("is_answered").default(false),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	locale: text(),
}, (table) => [
	index("question_product_id_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("question_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_questions_product_id_products_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "product_questions_user_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const shippingAddresses = pgTable("shipping_addresses", {
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity({ name: "shipping_addresses_id_seq", startWith: 1, increment: 1, minValue: 1, maxValue: 9223372036854775807, cache: 1 }),
	userId: uuid("user_id").notNull(),
	firstName: text("first_name").notNull(),
	lastName: text("last_name").notNull(),
	addressLine1: text("address_line1").notNull(),
	addressLine2: text("address_line2"),
	city: text().notNull(),
	state: text().notNull(),
	postalCode: text("postal_code").notNull(),
	country: text().default('USA').notNull(),
	phone: text(),
	isDefault: boolean("is_default").default(false),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
	index("idx_shipping_addresses_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "fk_user"
		}).onDelete("cascade"),
	pgPolicy("Users can delete their own shipping addresses", { as: "permissive", for: "delete", to: ["authenticated"] }),
	pgPolicy("Users can insert their own shipping addresses", { as: "permissive", for: "insert", to: ["authenticated"] }),
	pgPolicy("Users can update their own shipping addresses", { as: "permissive", for: "update", to: ["authenticated"] }),
	pgPolicy("Users can view their own shipping addresses", { as: "permissive", for: "select", to: ["authenticated"] }),
]);

export const couponUsage = pgTable("coupon_usage", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	couponId: uuid("coupon_id").notNull(),
	userId: uuid("user_id").notNull(),
	orderId: uuid("order_id").notNull(),
	discountAmount: numeric("discount_amount", { precision: 10, scale:  2 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("coupon_usage_coupon_id_idx").using("btree", table.couponId.asc().nullsLast().op("uuid_ops")),
	index("coupon_usage_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.couponId],
			foreignColumns: [coupons.id],
			name: "coupon_usage_coupon_id_coupons_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "coupon_usage_order_id_orders_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "coupon_usage_user_id_users_id_fk"
		}).onDelete("cascade"),
]);

export const cartItems = pgTable("cart_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	cartId: uuid("cart_id").notNull(),
	productId: uuid("product_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	quantity: integer().default(1).notNull(),
	price: numeric({ precision: 10, scale:  2 }).notNull(),
	savedForLater: boolean("saved_for_later").default(false),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	variant: jsonb(),
	/** The cross-sell offer the customer took (0145). The price stays full; checkout works out the discount. */
	crossSellId: uuid("cross_sell_id"),
	/** A free gift the customer picked (0149): price 0, rechecked at checkout, deleted with its rule. */
	giftRuleId: uuid("gift_rule_id"),
	/** Customer requirements the customer filled (0167, F-91): { key, extrasPiastres, lines }; `price` already includes the extras. */
	customerInputs: jsonb("customer_inputs"),
}, (table) => [
	index("cart_items_cart_id_idx").using("btree", table.cartId.asc().nullsLast().op("uuid_ops")),
	index("cart_items_product_id_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("cart_items_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.cartId],
			foreignColumns: [carts.id],
			name: "cart_items_cart_id_carts_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "cart_items_product_id_products_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "cart_items_seller_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

/**
 * Shipping providers available for last-mile delivery (Bosta, ShipBlu,
 * Egypt Post, ...). Deliberately minimal: real carrier API integrations live
 * behind the adapter layer in apps/shipping, keyed off `code`.
 */
export const shippingProviders = pgTable("shipping_providers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	code: text().notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	logoUrl: text("logo_url"),
	contactName: text("contact_name"),
	contactPhone: text("contact_phone"),
	contactEmail: text("contact_email"),
	website: text(),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("shipping_providers_active_idx").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	unique("shipping_providers_code_unique").on(table.code),
]);

/**
 * One shipping record per order. `sellerId` is nullable because a
 * platform-fulfilled last-mile delivery is not tied to a single seller — it
 * carries the whole order to the customer's door. The unique constraint on
 * `orderId` is what lets the shipping app upsert idempotently
 * (insert ... on conflict (order_id) do update).
 */
export const shipments = pgTable("shipments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	sellerId: uuid("seller_id"),
	providerId: uuid("provider_id"),
	riderId: uuid("rider_id"),
	trackingNumber: text("tracking_number"),
	carrier: text(),
	serviceLevel: text("service_level"),
	shippingLabelUrl: text("shipping_label_url"),
	packageWeight: numeric("package_weight", { precision: 10, scale:  2 }),
	weightUnit: text("weight_unit").default('kg'),
	dimensions: jsonb(),
	cost: numeric({ precision: 10, scale:  2 }).default('0'),
	status: shipmentStatus().default('pending').notNull(),
	failureReason: text("failure_reason"),
	estimatedDeliveryDate: date("estimated_delivery_date"),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	assignedAt: timestamp("assigned_at", { withTimezone: true, mode: 'string' }),
	shippedAt: timestamp("shipped_at", { withTimezone: true, mode: 'string' }),
	deliveredAt: timestamp("delivered_at", { withTimezone: true, mode: 'string' }),
	/** Carrier fields (0106): the carrier's delivery id and last state, for Bosta shipments. */
	externalId: text("external_id"),
	externalStateCode: smallint("external_state_code"),
	externalState: text("external_state"),
	/** The seller's carrier integration that created this shipment. */
	storeIntegrationId: uuid("store_integration_id"),
	lastSyncedAt: timestamp("last_synced_at", { withTimezone: true, mode: 'string' }),
	needsAttention: boolean("needs_attention").default(false).notNull(),
	lastError: text("last_error"),
	createAttempts: smallint("create_attempts").default(0).notNull(),
}, (table) => [
	uniqueIndex("shipments_carrier_external_id_key").using("btree", table.carrier, table.externalId).where(sql`external_id IS NOT NULL`),
	index("shipments_carrier_open_idx").using("btree", table.storeIntegrationId, table.lastSyncedAt).where(sql`store_integration_id IS NOT NULL AND status NOT IN ('delivered', 'returned', 'cancelled')`),
	index("shipments_needs_attention_idx").using("btree", table.sellerId).where(sql`needs_attention`),
	foreignKey({
			columns: [table.storeIntegrationId],
			foreignColumns: [storeIntegrations.id],
			name: "shipments_store_integration_id_fkey"
		}).onDelete("set null"),
	index("shipment_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("shipment_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	index("shipment_tracking_number_idx").using("btree", table.trackingNumber.asc().nullsLast().op("text_ops")),
	index("shipment_rider_id_idx").using("btree", table.riderId.asc().nullsLast().op("uuid_ops")),
	index("shipment_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	index("shipment_provider_id_idx").using("btree", table.providerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "shipments_order_id_orders_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "shipments_seller_id_sellers_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.providerId],
			foreignColumns: [shippingProviders.id],
			name: "shipments_provider_id_shipping_providers_id_fk"
		}),
	foreignKey({
			columns: [table.riderId],
			foreignColumns: [users.id],
			name: "shipments_rider_id_users_id_fk"
		}).onDelete("set null"),
	unique("shipments_order_id_unique").on(table.orderId),
]);

/**
 * Links a rider (`users.role = 'driver'`) to the seller who manages them from
 * the seller dashboard. `rider_id` is unique — a rider serves one seller.
 */
export const sellerRiders = pgTable("seller_riders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	riderId: uuid("rider_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("seller_riders_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "seller_riders_seller_id_sellers_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.riderId],
			foreignColumns: [users.id],
			name: "seller_riders_rider_id_users_id_fk"
		}).onDelete("cascade"),
	unique("seller_riders_rider_id_unique").on(table.riderId),
]);

export const returns = pgTable("returns", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	userId: uuid("user_id").notNull(),
	rmaNumber: text("rma_number"),
	status: text().default('requested'),
	returnReason: returnReason("return_reason").notNull(),
	returnType: text("return_type").default('refund'),
	additionalDetails: text("additional_details"),
	totalAmount: numeric("total_amount", { precision: 10, scale:  2 }).notNull(),
	returnShippingPaid: boolean("return_shipping_paid").default(false),
	returnShippingLabel: text("return_shipping_label"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	receivedAt: timestamp("received_at", { withTimezone: true, mode: 'string' }),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("return_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("return_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("return_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "returns_order_id_orders_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "returns_user_id_users_id_fk"
		}).onDelete("cascade"),
	unique("returns_rma_number_unique").on(table.rmaNumber),
]);

export const reviews = pgTable("reviews", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** Null only on seller-added reviews (0111, `source = 'seller'`). */
	userId: uuid("user_id"),
	productId: uuid("product_id"),
	sellerId: uuid("seller_id"),
	orderId: uuid("order_id"),
	orderItemId: uuid("order_item_id"),
	/** 'customer' (a buyer's review) or 'seller' (a real review the seller typed in from the product form, 0111). */
	source: text().default('customer').notNull(),
	/** The reviewer's name on seller-added reviews (they have no user). */
	reviewerName: text("reviewer_name"),
	rating: integer().notNull(),
	title: text(),
	comment: text(),
	images: jsonb(),
	isVerifiedPurchase: boolean("is_verified_purchase").default(false),
	isAnonymous: boolean("is_anonymous").default(false),
	status: text().default('pending'),
	helpfulCount: integer("helpful_count").default(0),
	unhelpfulCount: integer("unhelpful_count").default(0),
	reportCount: integer("report_count").default(0),
	reviewType: text("review_type").default('product'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("review_product_id_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("review_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	index("review_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	// Product detail page filters reviews by (productId, status='approved') — status was unindexed.
	index("review_product_status_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops"), table.status.asc().nullsLast().op("text_ops")),
	index("review_product_seller_source_idx").using("btree", table.productId).where(sql`source = 'seller'`),
	check("reviews_source_check", sql`(source = 'customer' AND user_id IS NOT NULL) OR (source = 'seller' AND user_id IS NULL AND char_length(btrim(coalesce(reviewer_name, ''))) BETWEEN 1 AND 80)`),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "reviews_order_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.orderItemId],
			foreignColumns: [orderItems.id],
			name: "reviews_order_item_id_order_items_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "reviews_product_id_products_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "reviews_seller_id_sellers_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "reviews_user_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const returnItems = pgTable("return_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	returnId: uuid("return_id").notNull(),
	orderItemId: uuid("order_item_id").notNull(),
	quantity: integer().notNull(),
	reason: returnReason().notNull(),
	condition: text().notNull(),
	details: text(),
	refundAmount: numeric("refund_amount", { precision: 10, scale:  2 }),
	status: text().default('pending'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("return_items_order_item_id_idx").using("btree", table.orderItemId.asc().nullsLast().op("uuid_ops")),
	index("return_items_return_id_idx").using("btree", table.returnId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderItemId],
			foreignColumns: [orderItems.id],
			name: "return_items_order_item_id_order_items_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.returnId],
			foreignColumns: [returns.id],
			name: "return_items_return_id_returns_id_fk"
		}).onDelete("cascade"),
]);

export const reviewVotes = pgTable("review_votes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	reviewId: uuid("review_id").notNull(),
	userId: uuid("user_id").notNull(),
	isHelpful: boolean("is_helpful").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	uniqueIndex("review_vote_user_idx").using("btree", table.reviewId.asc().nullsLast().op("uuid_ops"), table.userId.asc().nullsLast().op("uuid_ops")),
	index("review_votes_review_id_idx").using("btree", table.reviewId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.reviewId],
			foreignColumns: [reviews.id],
			name: "review_votes_review_id_reviews_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "review_votes_user_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const searchLogs = pgTable("search_logs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id"),
	sessionId: text("session_id"),
	query: text().notNull(),
	filters: jsonb(),
	sort: text(),
	resultCount: integer("result_count"),
	clickedProductId: uuid("clicked_product_id"),
	ip: text(),
	userAgent: text("user_agent"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("search_logs_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("search_logs_query_idx").using("btree", table.query.asc().nullsLast().op("text_ops")),
	index("search_logs_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.clickedProductId],
			foreignColumns: [products.id],
			name: "search_logs_clicked_product_id_products_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "search_logs_user_id_users_id_fk"
		}).onDelete("cascade"),
]);

export const sellerPayoutItems = pgTable("seller_payout_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	payoutId: uuid("payout_id").notNull(),
	orderId: uuid("order_id").notNull(),
	orderItemId: uuid("order_item_id").notNull(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	commission: numeric({ precision: 10, scale:  2 }).notNull(),
	refund: numeric({ precision: 10, scale:  2 }).default('0'),
	netAmount: numeric("net_amount", { precision: 10, scale:  2 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("payout_items_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("payout_items_payout_id_idx").using("btree", table.payoutId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "seller_payout_items_order_id_orders_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.orderItemId],
			foreignColumns: [orderItems.id],
			name: "seller_payout_items_order_item_id_order_items_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.payoutId],
			foreignColumns: [sellerPayouts.id],
			name: "seller_payout_items_payout_id_seller_payouts_id_fk"
		}).onDelete("cascade"),
]);

export const sellerPayouts = pgTable("seller_payouts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	fee: numeric({ precision: 10, scale:  2 }).default('0'),
	taxWithheld: numeric("tax_withheld", { precision: 10, scale:  2 }).default('0'),
	netAmount: numeric("net_amount", { precision: 10, scale:  2 }).notNull(),
	currency: text().default('EGP'),
	status: text().default('pending'),
	method: text().notNull(),
	reference: text(),
	destinationAccount: jsonb("destination_account"),
	scheduledFor: timestamp("scheduled_for", { withTimezone: true, mode: 'string' }).notNull(),
	processedAt: timestamp("processed_at", { withTimezone: true, mode: 'string' }),
	periodStart: timestamp("period_start", { withTimezone: true, mode: 'string' }).notNull(),
	periodEnd: timestamp("period_end", { withTimezone: true, mode: 'string' }).notNull(),
	orderCount: integer("order_count").notNull(),
	statementUrl: text("statement_url"),
	notes: text(),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("payouts_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	index("payouts_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "seller_payouts_seller_id_sellers_id_fk"
		}).onDelete("cascade"),
]);

export const reviewComments = pgTable("review_comments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	reviewId: uuid("review_id").notNull(),
	userId: uuid("user_id").notNull(),
	sellerId: uuid("seller_id"),
	comment: text().notNull(),
	isAnonymous: boolean("is_anonymous").default(false),
	status: text().default('pending'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("review_comments_review_id_idx").using("btree", table.reviewId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.reviewId],
			foreignColumns: [reviews.id],
			name: "review_comments_review_id_reviews_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "review_comments_seller_id_sellers_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "review_comments_user_id_users_id_fk"
		}).onDelete("cascade"),
]);

export const userAddresses = pgTable("user_addresses", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	addressType: addressType("address_type").default('both'),
	fullName: text("full_name").notNull(),
	phone: text().notNull(),
	company: text(),
	addressLine1: text("address_line1").notNull(),
	addressLine2: text("address_line2"),
	city: text().notNull(),
	state: text().notNull(),
	postalCode: text("postal_code").notNull(),
	country: text().default('\'Egypt').notNull(),
	isDefault: boolean("is_default").default(false),
	isBusinessAddress: boolean("is_business_address").default(false),
	deliveryInstructions: text("delivery_instructions"),
	accessCode: text("access_code"),
	latitude: real(),
	longitude: real(),
	/** A pickup order's own row (0232, F-194): the customer's name and phone with the shop's address. Never listed as a saved address. */
	isPickup: boolean("is_pickup").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("address_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_addresses_user_id_users_id_fk"
		}).onDelete("cascade"),
]);

export const userDevices = pgTable("user_devices", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	deviceId: text("device_id").notNull(),
	deviceName: text("device_name"),
	deviceType: text("device_type"),
	lastIp: text("last_ip"),
	lastUserAgent: text("last_user_agent"),
	lastLocation: jsonb("last_location"),
	isTrusted: boolean("is_trusted").default(false),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	lastUsedAt: timestamp("last_used_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("user_devices_device_id_idx").using("btree", table.deviceId.asc().nullsLast().op("text_ops")),
	index("user_devices_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_devices_user_id_users_id_fk"
		}).onDelete("cascade"),
]);

export const wishlistItems = pgTable("wishlist_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	wishlistId: uuid("wishlist_id").notNull(),
	productId: uuid("product_id").notNull(),
	variantId: uuid("variant_id"),
	addedAt: timestamp("added_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	notes: text(),
	quantity: integer().default(1),
	priority: integer().default(0),
}, (table) => [
	uniqueIndex("unique_wishlist_item_idx").using("btree", table.wishlistId.asc().nullsLast().op("uuid_ops"), table.productId.asc().nullsLast().op("uuid_ops"), table.variantId.asc().nullsLast().op("uuid_ops")),
	index("wishlist_items_product_id_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("wishlist_items_wishlist_id_idx").using("btree", table.wishlistId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "wishlist_items_product_id_products_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "wishlist_items_variant_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.wishlistId],
			foreignColumns: [wishlists.id],
			name: "wishlist_items_wishlist_id_wishlists_id_fk"
		}).onDelete("cascade"),
]);

export const wishlists = pgTable("wishlists", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	name: text().default('My Wishlist').notNull(),
	description: text(),
	isDefault: boolean("is_default").default(false),
	isPublic: boolean("is_public").default(false),
	shareUrl: text("share_url"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("wishlist_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "wishlists_user_id_users_id_fk"
		}).onDelete("cascade"),
]);

export const orderItems = pgTable("order_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	productId: uuid("product_id").notNull(),
	variantId: uuid("variant_id"),
	sellerId: uuid("seller_id").notNull(),
	sku: text().notNull(),
	productName: text("product_name").notNull(),
	variantName: text("variant_name"),
	quantity: integer().default(1).notNull(),
	price: numeric({ precision: 10, scale:  2 }).notNull(),
	subtotal: numeric({ precision: 10, scale:  2 }).notNull(),
	tax: numeric({ precision: 10, scale:  2 }).default('0'),
	shippingCost: numeric("shipping_cost", { precision: 10, scale:  2 }).default('0'),
	discountAmount: numeric("discount_amount", { precision: 10, scale:  2 }).default('0'),
	total: numeric({ precision: 10, scale:  2 }).notNull(),
	commissionAmount: numeric("commission_amount", { precision: 10, scale:  2 }).notNull(),
	commissionRate: real("commission_rate").notNull(),
	sellerEarning: numeric("seller_earning", { precision: 10, scale:  2 }).notNull(),
	currency: text().default('EGP'),
	condition: itemCondition().default('new'),
	fulfillmentType: fulfillmentType("fulfillment_type").default('seller_fulfilled'),
	status: orderStatus().default('pending'),
	isReviewed: boolean("is_reviewed").default(false),
	isReturned: boolean("is_returned").default(false),
	isRefunded: boolean("is_refunded").default(false),
	refundAmount: numeric("refund_amount", { precision: 10, scale:  2 }),
	refundReason: text("refund_reason"),
	refundedAt: timestamp("refunded_at", { withTimezone: true, mode: 'string' }),
	shippedAt: timestamp("shipped_at", { withTimezone: true, mode: 'string' }),
	deliveredAt: timestamp("delivered_at", { withTimezone: true, mode: 'string' }),
	cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: 'string' }),
	metadata: jsonb(),
	/** Snapshot of the customer requirements (0167, F-91): both labels, value, extra, image storage paths. */
	customerInputs: jsonb("customer_inputs"),
	/** Pre-order snapshot (0179, F-23b): the product's expected delivery date when the order was placed; null = no date (or not a pre-order line). */
	preorderShipsAt: date("preorder_ships_at", { mode: "string" }),
	/** The line was sold as a pre-order, with or without a date (0203). */
	isPreorder: boolean("is_preorder").default(false).notNull(),
	/** Bundle snapshot (0188, F-07f): `[{productId, variantId, sku, name, variantName, quantity}]` of the bundle's items when the order was placed; null = not a bundle line. */
	bundleItems: jsonb("bundle_items"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("order_items_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("order_items_product_id_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("order_items_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	index("order_items_seller_created_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("order_items_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "order_items_order_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "order_items_product_id_products_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "order_items_seller_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "order_items_variant_id_fkey"
		}).onDelete("set null"),
	check("order_items_bundle_items_check", sql`bundle_items IS NULL OR jsonb_typeof(bundle_items) = 'array'`),
]);

export const brands = pgTable("brands", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	slug: text().notNull(),
	logoUrl: text("logo_url"),
	description: text(),
	website: text(),
	isVerified: boolean("is_verified").default(false),
	isOfficial: boolean("is_official").default(false),
	averageRating: real("average_rating"),
	reviewCount: integer("review_count").default(0),
	productCount: integer("product_count").default(0),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	locale: text().default('en'),
}, (table) => [
	index("brand_name_idx").using("btree", table.name.asc().nullsLast().op("text_ops")),
	uniqueIndex("brand_slug_idx").using("btree", table.slug.asc().nullsLast().op("text_ops")),
	unique("brands_slug_unique").on(table.slug),
]);

// 0136 keeps guest users outside auth.users so guests can own carts and orders.
// auth.users deletion still removes its public.users profile through the
// delete_public_user_after_auth_delete trigger; auth.users is not modelled here.
export const users = pgTable("users", {
	id: uuid().primaryKey().notNull(),
	email: text(),
	fullName: text("full_name"),
	phone: text(),
	role: userRole().default('customer'),
	avatarUrl: text("avatar_url"),
	isVerified: boolean("is_verified").default(false),
	isSuspended: boolean("is_suspended").default(false),
	lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: 'string' }),
	timezone: text(),
	preferredLanguage: text("preferred_language").default('en'),
	referralCode: text("referral_code"),
	referredBy: uuid("referred_by"),
	defaultCurrency: text("default_currency").default('EGP'),
	receiveMarketingEmails: boolean("receive_marketing_emails").default(true),
	hasTwoFactorAuth: boolean("has_two_factor_auth").default(false),
	twoFactorMethod: text("two_factor_method"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	isGuest: boolean("is_guest").default(false).notNull(),
	/** Rider on/off-duty toggle. Distinct from `isSuspended` (admin-controlled access). */
	isAvailable: boolean("is_available").default(true),
}, (table) => [
	index("user_email_idx").using("btree", table.email.asc().nullsLast().op("text_ops")),
	index("user_name_idx").using("btree", table.fullName.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.referredBy],
			foreignColumns: [table.id],
			name: "users_referred_by_fkey"
		}).onDelete("set null").onUpdate("cascade").onDelete("cascade"),
	unique("users_email_unique").on(table.email),
	unique("users_referral_code_unique").on(table.referralCode),
	// 0049: public read-all, self insert and self update were dropped, and
	// INSERT/UPDATE/DELETE revoked from anon/authenticated (role self-escalation).
	pgPolicy("Users can read their own profile", { as: "permissive", for: "select", to: ["authenticated"], using: sql`(auth.uid() = id)` }),
]);

/**
 * The seller's own categories (0068): per seller, shared by their stores, never
 * shared with other sellers. `categories` is only the pack they pick from.
 */
export const sellerProductCategories = pgTable("seller_product_categories", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** The store that owns it after the catalog split (0160, F-87). Written on new rows since F-87d (the store it was added from); read only once `stores_catalog_split` is on (`taxonomyInStore`). Older rows NULL until 0163. */
	storeId: uuid("store_id"),
	name: text().notNull(),
	nameAr: text("name_ar"),
	/** The pack item it was picked from; null for the seller's own. */
	sourceCategoryId: uuid("source_category_id"),
	/** The category it sits directly in (0171, F-95); null = a main category. Up to five levels (0201, F-125; trigger `seller_product_categories_parent_guard`): same store and seller, never inside itself. Deleting the parent makes it a main category. */
	parentId: uuid("parent_id"),
	imageUrl: text("image_url"),
	position: integer().default(0).notNull(),
	/** Names in languages other than ar/en (0210, F-144a), e.g. `{ "fr": "Robes" }`; `name` / `name_ar` stay the ar/en source. */
	translations: jsonb().$type<Record<string, string>>().default({}).notNull(),
	/** Its page's description and search texts per language (0221, F-165), every key optional; read through `categoryTexts`. */
	pageText: jsonb("page_text").$type<{ ar?: { description?: string; seoTitle?: string; seoDescription?: string }; en?: { description?: string; seoTitle?: string; seoDescription?: string } }>().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	// One list per store since 0163 (were per seller: seller_product_categories_name_key / _source_key);
	// names unique among siblings since 0171 (was seller_product_categories_store_name_key).
	uniqueIndex("seller_product_categories_store_parent_name_key").using("btree", table.storeId, sql`coalesce(${table.parentId}, '00000000-0000-0000-0000-000000000000'::uuid)`, sql`lower(btrim(${table.name}))`),
	index("seller_product_categories_parent_idx").using("btree", table.parentId).where(sql`parent_id IS NOT NULL`),
	uniqueIndex("seller_product_categories_store_source_key").using("btree", table.storeId, table.sourceCategoryId).where(sql`source_category_id IS NOT NULL`),
	index("seller_product_categories_store_idx").using("btree", table.storeId, table.position),
	check("seller_product_categories_store_id_not_null", sql`store_id IS NOT NULL`),
	index("seller_product_categories_seller_idx").using("btree", table.sellerId, table.position),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "seller_product_categories_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "seller_product_categories_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sourceCategoryId],
			foreignColumns: [categories.id],
			name: "seller_product_categories_source_category_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "seller_product_categories_parent_id_fkey"
		}).onDelete("set null"),
	check("seller_product_categories_name_check", sql`length(btrim(name)) BETWEEN 1 AND 80`),
	check("seller_product_categories_translations_check", sql`jsonb_typeof(translations) = 'object'`),
	check("seller_product_categories_page_text_check", sql`jsonb_typeof(page_text) = 'object'`),
]);

/** The seller's own brands (0068); `brands` is only the pack they pick from. */
export const sellerProductBrands = pgTable("seller_product_brands", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** The store that owns it after the catalog split (0160, F-87). Written on new rows since F-87d (the store it was added from); read only once `stores_catalog_split` is on (`taxonomyInStore`). Older rows NULL until 0163. */
	storeId: uuid("store_id"),
	name: text().notNull(),
	nameAr: text("name_ar"),
	sourceBrandId: uuid("source_brand_id"),
	logoUrl: text("logo_url"),
	position: integer().default(0).notNull(),
	/** Names in languages other than ar/en (0210, F-144a); `name` / `name_ar` stay the ar/en source. */
	translations: jsonb().$type<Record<string, string>>().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	// One list per store since 0163 (were per seller: seller_product_brands_name_key / _source_key).
	uniqueIndex("seller_product_brands_store_name_key").using("btree", table.storeId, sql`lower(btrim(${table.name}))`),
	uniqueIndex("seller_product_brands_store_source_key").using("btree", table.storeId, table.sourceBrandId).where(sql`source_brand_id IS NOT NULL`),
	index("seller_product_brands_store_idx").using("btree", table.storeId, table.position),
	check("seller_product_brands_store_id_not_null", sql`store_id IS NOT NULL`),
	index("seller_product_brands_seller_idx").using("btree", table.sellerId, table.position),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "seller_product_brands_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "seller_product_brands_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sourceBrandId],
			foreignColumns: [brands.id],
			name: "seller_product_brands_source_brand_id_fkey"
		}).onDelete("set null"),
	check("seller_product_brands_name_check", sql`length(btrim(name)) BETWEEN 1 AND 80`),
	check("seller_product_brands_translations_check", sql`jsonb_typeof(translations) = 'object'`),
]);

export const products = pgTable("products", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	brandId: uuid("brand_id"),
	categoryId: uuid("category_id").notNull(),
	/** The seller's own category / brand (0068, optional); the trigger keeps them to this seller's lists. */
	sellerCategoryId: uuid("seller_category_id"),
	sellerBrandId: uuid("seller_brand_id"),
	averageRating: real("average_rating"),
	reviewCount: integer("review_count").default(0),
	totalQuestions: integer("total_questions").default(0),
	isPlatformChoice: boolean("is_platform_choice").default(false),
	isMostSelling: boolean("is_most_selling").default(false),
	/** Only status = 'active' products are visible on the storefront. */
	status: productStatus("status").default('pending').notNull(),
	taxClass: text("tax_class").default('standard'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	images: jsonb(),
	/** Product videos (0203): storage paths in the `products` bucket, shown after the photos; `images` holds photos only. */
	videos: jsonb(),
	sellerId: uuid("seller_id").notNull(),
	/** The store that owns the product (0160; set on every row by 0163, F-87m; a CHECK until 0165 makes it NOT NULL). Read once `stores_catalog_split` is on. */
	storeId: uuid("store_id"),
	sku: text(),
	condition: itemCondition().default('new'),
	conditionDescription: text("condition_description"),
	quantity: numeric().notNull(),
	fulfillmentType: fulfillmentType("fulfillment_type").default('seller_fulfilled'),
	handlingTime: numeric("handling_time").default('1'),
	maxOrderQuantity: integer("max_order_quantity"),
	/** Fewest units of this product in one order, across its variants (0151; 1 = no minimum). */
	minOrderQuantity: integer("min_order_quantity").default(1).notNull(),
	isFeatured: boolean("is_featured").default(false),
	isTrending: boolean("is_trending").default(false).notNull(),
	isSeasonal: boolean("is_seasonal").default(false).notNull(),
	sponsored: boolean("sponsored").default(false).notNull(),
	freeDelivery: boolean("free_delivery").default(false).notNull(),
	/** Ad landing pages: product page shows "Buy Now" and goes straight to checkout. */
	directCheckout: boolean("direct_checkout").default(false).notNull(),
	/** Product page shows a live "N people viewing now" line (0111; off by default). */
	showLiveViews: boolean("show_live_views").default(false).notNull(),
	/** Unlimited stock (0138, F-51): false = never counted, never sold out; variants inherit it. `quantity` stays as stored. */
	trackStock: boolean("track_stock").default(true).notNull(),
	/** Pre-order (0179, F-23b): orders are taken without stock; a trigger forces `track_stock` false while it is on. */
	preorderEnabled: boolean("preorder_enabled").default(false).notNull(),
	/** Pre-order expected delivery date (0179), YYYY-MM-DD; optional since 0203. */
	preorderShipsAt: date("preorder_ships_at", { mode: "string" }),
	/** Pre-order delivery as days after each order (0203), 1-365; never set together with the date. */
	preorderShipsInDays: integer("preorder_ships_in_days"),
	/** A tracked product becomes a draft at zero stock and active again when stock comes back (0203, trigger `products_stock_visibility`). */
	hideWhenOutOfStock: boolean("hide_when_out_of_stock").default(false).notNull(),
	/** Set by that trigger while the product is hidden (0203); a status the seller sets clears it. */
	outOfStockHiddenAt: timestamp("out_of_stock_hidden_at", { withTimezone: true, mode: 'string' }),
	/** The product page's advanced settings (0203), validated by @workspace/lib/products/page-options; null = none. */
	pageOptions: jsonb("page_options"),
	/** Left out of the store's lists, search, sitemap and Tallaby Souq (0203); its own link still sells it. */
	hideFromListings: boolean("hide_from_listings").default(false).notNull(),
	/** Bundle (0188, F-07f): sold as one product, stock from `product_bundle_items`; a trigger forces `track_stock` false while it is on. */
	isBundle: boolean("is_bundle").default(false).notNull(),
	/** Store product page urgency badge and card tag at low real stock (0122, F-34; off by default). */
	showLowStockBadge: boolean("show_low_stock_badge").default(false).notNull(),
	/** Badge threshold, 1-99; null = 5 (0122). */
	lowStockThreshold: integer("low_stock_threshold"),
	/** Product Trash (0123, F-35): when it was trashed (null = not in Trash), by whom, and the status Restore puts back. A trashed product is 'draft'. */
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
	deletedBy: uuid("deleted_by"),
	trashedStatus: productStatus("trashed_status"),
	/** Deleted for good while orders still point to it (0123): kept for order history, out of Trash. */
	purgedAt: timestamp("purged_at", { withTimezone: true, mode: 'string' }),
	/** How the AI helped fill this product (0112): 'autofill_add' | 'autofill_edit'; null = not AI. */
	aiSource: text("ai_source"),
	/** The last save with AI changes (0112). */
	aiAssistedAt: timestamp("ai_assisted_at", { withTimezone: true, mode: 'string' }),
	/** How the product was added (0199), set once on create: @workspace/lib/products/added-via; null = before 0199. */
	addedVia: text("added_via"),
	dimensions: jsonb(),
	price: jsonb(),
	productType: productType("product_type").default('physical'),
	/** Customer requirements (0167, F-91): up to 10 field definitions, validated by @workspace/lib/products/customer-fields; null = none. */
	customerFields: jsonb("customer_fields"),
}, (table) => [
	index("product_brand_id_idx").using("btree", table.brandId.asc().nullsLast().op("uuid_ops")),
	index("product_main_category_id_idx").using("btree", table.categoryId.asc().nullsLast().op("uuid_ops")),
	index("product_seller_category_id_idx").using("btree", table.sellerCategoryId).where(sql`seller_category_id IS NOT NULL`),
	index("product_seller_brand_id_idx").using("btree", table.sellerBrandId).where(sql`seller_brand_id IS NOT NULL`),
	index("product_ai_source_idx").using("btree", table.aiSource).where(sql`ai_source IS NOT NULL`),
	index("products_store_status_idx").using("btree", table.storeId, table.status).where(sql`deleted_at IS NULL`),
	index("products_store_created_idx").using("btree", table.storeId, table.createdAt.desc()),
	index("products_store_trashed_idx").using("btree", table.storeId, table.deletedAt).where(sql`(deleted_at IS NOT NULL AND purged_at IS NULL)`),
	index("products_trashed_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.deletedAt.asc().nullsLast().op("timestamptz_ops")).where(sql`(deleted_at IS NOT NULL AND purged_at IS NULL)`),
	check("products_low_stock_threshold_check", sql`low_stock_threshold IS NULL OR low_stock_threshold BETWEEN 1 AND 99`),
	check("products_min_order_quantity_check", sql`min_order_quantity BETWEEN 1 AND 10000`),
	check("products_customer_fields_check", sql`customer_fields IS NULL OR jsonb_typeof(customer_fields) = 'array'`),
	check("products_added_via_check", sql`added_via IS NULL OR added_via IN ('manual', 'url', 'ai', 'file', 'shopify', 'api', 'supplier')`),
	check("products_ai_source_check", sql`ai_source IS NULL OR ai_source IN ('autofill_add', 'autofill_edit')`),
	check("products_preorder_days_check", sql`preorder_ships_in_days IS NULL OR (preorder_ships_in_days BETWEEN 1 AND 365 AND preorder_ships_at IS NULL)`),
	check("products_videos_check", sql`videos IS NULL OR jsonb_typeof(videos) = 'array'`),
	check("products_page_options_check", sql`page_options IS NULL OR jsonb_typeof(page_options) = 'object'`),
	foreignKey({
			columns: [table.sellerCategoryId],
			foreignColumns: [sellerProductCategories.id],
			name: "products_seller_category_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.sellerBrandId],
			foreignColumns: [sellerProductBrands.id],
			name: "products_seller_brand_id_fkey"
		}).onDelete("set null"),
	index("product_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	index("product_sku_idx").using("btree", table.sku.asc().nullsLast().op("text_ops")),
	// SKUs are unique per store since the catalog split (0163; was unique_product_seller_sku_idx per seller).
	uniqueIndex("unique_product_store_sku_idx").using("btree", table.storeId, table.sku),
	// 0163: NOT NULL as a check until 0165 (a trigger fills a missing store_id from the primary store).
	check("products_store_id_not_null", sql`store_id IS NOT NULL`),
	index("product_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	// "newest" sort.
	index("product_created_at_idx").using("btree", table.createdAt.desc()),
	// "rating" sort.
	index("product_rating_idx").using("btree", table.averageRating.desc().nullsLast()),
	// price filter (min/maxPrice) and "price_asc"/"price_desc" sort read price->>'final'.
	index("product_price_final_idx").using("btree", sql`(((price ->> 'final'::text))::numeric)`),
	foreignKey({
			columns: [table.brandId],
			foreignColumns: [brands.id],
			name: "products_brand_id_brands_id_fk"
		}),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [categories.id],
			name: "products_category_id_fkey"
		}),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "products_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "products_store_id_fkey"
		}).onDelete("cascade"),
	// 0049: insert / "Public full access" policies dropped and writes revoked from anon/authenticated.
	pgPolicy("Enable read access for all users", { as: "permissive", for: "select", to: ["public"] }),
	// Last line of defence behind the atomic decrementStock() WHERE-guard (packages/db/src/inventory).
	check("products_quantity_non_negative", sql`quantity >= 0`),
]);

export const productAnswers = pgTable("product_answers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	questionId: uuid("question_id").notNull(),
	userId: uuid("user_id").notNull(),
	sellerId: uuid("seller_id"),
	answer: text().notNull(),
	isAnonymous: boolean("is_anonymous").default(false),
	isVerified: boolean("is_verified").default(false),
	voteCount: integer("vote_count").default(0),
	status: text().default('pending'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	locale: text().default('en'),
}, (table) => [
	index("answer_question_id_idx").using("btree", table.questionId.asc().nullsLast().op("uuid_ops")),
	index("answer_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.questionId],
			foreignColumns: [productQuestions.id],
			name: "product_answers_question_id_product_questions_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "product_answers_seller_id_fkey"
		}).onDelete("cascade").onUpdate("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "product_answers_user_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const orders = pgTable("orders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderNumber: text("order_number").notNull(),
	userId: uuid("user_id").notNull(),
	cartId: uuid("cart_id"),
	subtotal: numeric({ precision: 10, scale:  2 }).notNull(),
	shippingCost: numeric("shipping_cost", { precision: 10, scale:  2 }).default('0'),
	tax: numeric({ precision: 10, scale:  2 }).default('0'),
	discountAmount: numeric("discount_amount", { precision: 10, scale:  2 }).default('0'),
	/** Breakdown of each order-level discount; sum of amounts equals discount_amount. */
	discounts: jsonb().$type<OrderDiscountLine[]>().default([]).notNull(),
	giftWrapCost: numeric("gift_wrap_cost", { precision: 10, scale:  2 }).default('0'),
	totalAmount: numeric("total_amount", { precision: 10, scale:  2 }).notNull(),
	currency: text().default('EGP'),
	status: orderStatus().default('pending'),
	paymentStatus: paymentStatus("payment_status").default('pending'),
	paymentMethod: text("payment_method").default('cash').notNull(),
	shippingAddressId: uuid("shipping_address_id"),
	billingAddressId: uuid("billing_address_id"),
	isGift: boolean("is_gift").default(false),
	giftMessage: text("gift_message"),
	couponCode: text("coupon_code"),
	notes: text(),
	isBusinessOrder: boolean("is_business_order").default(false),
	customerIp: text("customer_ip"),
	customerUserAgent: text("customer_user_agent"),
	referralSource: text("referral_source"),
	orderSource: orderSource("order_source").default('website').notNull(),
	/** Storefront orders: the store they were placed on (0050). NULL for marketplace orders. */
	storeId: uuid("store_id"),
	metadata: jsonb(),
	hasDigitalItems: boolean("has_digital_items").default(false),
	isDigitalOnly: boolean("is_digital_only").default(false),
	/** How the customer gets it (0232, F-194): 'delivery' | 'pickup'. Digital orders are marked by is_digital_only. */
	deliveryMethod: text("delivery_method").$type<'delivery' | 'pickup'>().default('delivery').notNull(),
	/** A test order on a store that isn't activated yet (0155, F-76): no fee, no stock, no buyer messages, out of totals. */
	isTest: boolean("is_test").default(false).notNull(),
	/** COD deposit due (0166, F-21), paid to the seller (never Tallaby); NULL = no deposit. */
	depositAmount: numeric("deposit_amount", { precision: 10, scale:  2 }),
	/** 10 | 20 | 30 | 50 (0166). */
	depositPercent: smallint("deposit_percent"),
	/** awaiting | reported (customer says sent) | paid (0166); NULL = no deposit. */
	depositStatus: text("deposit_status"),
	depositPaidAt: timestamp("deposit_paid_at", { withTimezone: true, mode: 'string' }),
	/**
	 * Tallaby Pay fee the shopper paid on top (0178, F-100j: the store chose
	 * "customer pays"). Already inside total_amount (= what the shopper paid);
	 * the seller's earnings get total_amount - payment_fee_amount. 0 otherwise.
	 */
	paymentFeeAmount: numeric("payment_fee_amount", { precision: 10, scale:  2 }).default('0').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	processedAt: timestamp("processed_at", { withTimezone: true, mode: 'string' }),
	paidAt: timestamp("paid_at", { withTimezone: true, mode: 'string' }),
	shippedAt: timestamp("shipped_at", { withTimezone: true, mode: 'string' }),
	deliveredAt: timestamp("delivered_at", { withTimezone: true, mode: 'string' }),
	cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("order_number_idx").using("btree", table.orderNumber.asc().nullsLast().op("text_ops")),
	index("order_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	index("order_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	index("orders_store_id_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")).where(sql`store_id IS NOT NULL`),
	index("orders_shipping_address_idx").using("btree", table.shippingAddressId.asc().nullsLast().op("uuid_ops")).where(sql`shipping_address_id IS NOT NULL`),
	index("orders_store_created_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")).where(sql`store_id IS NOT NULL`),
	index("orders_deposit_pending_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")).where(sql`deposit_status IN ('awaiting', 'reported')`),
	check("orders_deposit_check", sql`(deposit_status IS NULL OR deposit_status IN ('awaiting', 'reported', 'paid')) AND (deposit_percent IS NULL OR (deposit_percent >= 1 AND deposit_percent <= 90)) AND (deposit_amount IS NULL OR deposit_amount >= 0) AND ((deposit_status IS NULL) = (deposit_amount IS NULL))`),
	check("orders_payment_fee_amount_check", sql`payment_fee_amount >= 0`),
	check("orders_delivery_method_check", sql`delivery_method IN ('delivery', 'pickup')`),
	index("orders_is_test_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")).where(sql`is_test`),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "orders_store_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.billingAddressId],
			foreignColumns: [userAddresses.id],
			name: "orders_billing_address_id_user_addresses_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.cartId],
			foreignColumns: [carts.id],
			name: "orders_cart_id_carts_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.shippingAddressId],
			foreignColumns: [userAddresses.id],
			name: "orders_shipping_address_id_user_addresses_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "orders_user_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	unique("orders_order_number_unique").on(table.orderNumber),
	pgPolicy("Users can insert their own rows", { as: "permissive", for: "insert", to: ["authenticated"] }),
	pgPolicy("Users can view their own rows", { as: "permissive", for: "select", to: ["authenticated"] }),
]);

export const userRewards = pgTable("user_rewards", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id"),
	action: text().notNull(),
	points: integer().notNull(),
	referenceId: uuid("reference_id"),
	referenceTable: text("reference_table"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("uniq_referral_reward").using("btree", table.userId.asc().nullsLast().op("text_ops"), table.action.asc().nullsLast().op("text_ops"), table.referenceId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_rewards_user_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const rewardActions = pgTable("reward_actions", {
	id: text().default('').primaryKey().notNull(),
	description: text().notNull(),
	points: integer().notNull(),
	isActive: boolean("is_active").default(true),
	action: text(),
});

export const productTranslations = pgTable("product_translations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	locale: text().notNull(),
	title: text().notNull(),
	description: text(),
	content: text(),
	bulletPoints: jsonb("bullet_points").default([]).notNull(),
	slug: text(),
	metaTitle: text("meta_title"),
	metaDescription: text("meta_description"),
	metaKeywords: text("meta_keywords").array().default([]).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("product_translations_locale_idx").using("btree", table.locale.asc().nullsLast().op("text_ops")),
	index("product_translations_product_id_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	// getProductIdBySlug() is the hottest storefront lookup and had no index on slug at all.
	// Non-unique: existing duplicate/NULL slugs would fail a unique index migration; uniqueness stays app-enforced (see docs).
	index("product_translations_locale_slug_idx").using("btree", table.locale.asc().nullsLast().op("text_ops"), table.slug.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_translations_product_id_fkey"
		}).onDelete("cascade"),
	unique("product_translations_product_id_locale_key").on(table.productId, table.locale),
	// A format check since 0210 (F-144a; was ar/en only): the store language allow-list lives in code.
	check("product_translations_locale_check", sql`locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'`),
]);
export const userPoints = pgView("user_points", {	userId: uuid("user_id"),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	totalPoints: bigint("total_points", { mode: "number" }),
}).as(sql`SELECT user_id, sum(points) AS total_points FROM user_rewards GROUP BY user_id`);

export const digitalProducts = pgTable("digital_products", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	digitalType: digitalProductType("digital_type").default('digital_download').notNull(),
	deliveryMethod: digitalDeliveryMethod("delivery_method").default('automatic').notNull(),
	fileUrl: text("file_url"),
	fileName: text("file_name"),
	fileSize: integer("file_size"),
	fileType: text("file_type"),
	externalUrl: text("external_url"),
	accessInstructions: text("access_instructions"),
	courseContent: jsonb("course_content"),
	requiresLicenseKey: boolean("requires_license_key").default(false),
	downloadLimit: integer("download_limit").default(5),
	downloadExpiryHours: integer("download_expiry_hours").default(72),
	price: numeric({ precision: 10, scale: 2 }).notNull(),
	currency: text().default('EGP'),
	status: text().default('draft'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("digital_products_product_id_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("digital_products_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	index("digital_products_digital_type_idx").using("btree", table.digitalType.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.productId],
		foreignColumns: [products.id],
		name: "digital_products_product_id_products_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.sellerId],
		foreignColumns: [sellers.id],
		name: "digital_products_seller_id_sellers_id_fk"
	}).onDelete("cascade"),
]);

export const digitalFiles = pgTable("digital_files", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	digitalProductId: uuid("digital_product_id").notNull(),
	fileName: text("file_name").notNull(),
	fileUrl: text("file_url").notNull(),
	fileSize: integer("file_size").notNull(),
	fileType: text("file_type").notNull(),
	sortOrder: integer("sort_order").default(0),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("digital_files_digital_product_id_idx").using("btree", table.digitalProductId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
		columns: [table.digitalProductId],
		foreignColumns: [digitalProducts.id],
		name: "digital_files_digital_product_id_digital_products_id_fk"
	}).onDelete("cascade"),
]);

export const licenseKeys = pgTable("license_keys", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	digitalProductId: uuid("digital_product_id").notNull(),
	code: text().notNull(),
	status: licenseKeyStatus().default('available').notNull(),
	batchLabel: text("batch_label"),
	assignedToOrderId: uuid("assigned_to_order_id"),
	assignedAt: timestamp("assigned_at", { withTimezone: true, mode: 'string' }),
	revokedAt: timestamp("revoked_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("license_keys_digital_product_id_idx").using("btree", table.digitalProductId.asc().nullsLast().op("uuid_ops")),
	index("license_keys_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	uniqueIndex("license_keys_product_code_idx").using("btree", table.digitalProductId.asc().nullsLast().op("uuid_ops"), table.code.asc().nullsLast().op("text_ops")),
	foreignKey({
		columns: [table.digitalProductId],
		foreignColumns: [digitalProducts.id],
		name: "license_keys_digital_product_id_digital_products_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.assignedToOrderId],
		foreignColumns: [orders.id],
		name: "license_keys_assigned_to_order_id_orders_id_fk"
	}).onDelete("set null"),
]);

export const digitalBundleItems = pgTable("digital_bundle_items", {
	bundleProductId: uuid("bundle_product_id").notNull(),
	childProductId: uuid("child_product_id").notNull(),
	sortOrder: integer("sort_order").default(0),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	primaryKey({ columns: [table.bundleProductId, table.childProductId] }),
	foreignKey({
		columns: [table.bundleProductId],
		foreignColumns: [digitalProducts.id],
		name: "digital_bundle_items_bundle_product_id_digital_products_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.childProductId],
		foreignColumns: [digitalProducts.id],
		name: "digital_bundle_items_child_product_id_digital_products_id_fk"
	}).onDelete("cascade"),
]);

export const digitalOrders = pgTable("digital_orders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	orderItemId: uuid("order_item_id"),
	digitalProductId: uuid("digital_product_id").notNull(),
	buyerId: uuid("buyer_id").notNull(),
	licenseKeyId: uuid("license_key_id"),
	fulfillmentStatus: digitalFulfillmentStatus("fulfillment_status").default('pending').notNull(),
	downloadToken: text("download_token").notNull(),
	downloadCount: integer("download_count").default(0),
	maxDownloads: integer("max_downloads").default(5),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }),
	downloadedAt: timestamp("downloaded_at", { withTimezone: true, mode: 'string' }),
	lastAccessedAt: timestamp("last_accessed_at", { withTimezone: true, mode: 'string' }),
	revokedAt: timestamp("revoked_at", { withTimezone: true, mode: 'string' }),
	revokedReason: text("revoked_reason"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	uniqueIndex("digital_orders_download_token_idx").using("btree", table.downloadToken.asc().nullsLast().op("text_ops")),
	index("digital_orders_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("digital_orders_buyer_id_idx").using("btree", table.buyerId.asc().nullsLast().op("uuid_ops")),
	index("digital_orders_fulfillment_status_idx").using("btree", table.fulfillmentStatus.asc().nullsLast().op("enum_ops")),
	// F-108d (0190): one link per digital order line; created only when no duplicates exist.
	uniqueIndex("digital_orders_order_item_id_key").using("btree", table.orderItemId).where(sql`order_item_id IS NOT NULL`),
	foreignKey({
		columns: [table.orderId],
		foreignColumns: [orders.id],
		name: "digital_orders_order_id_orders_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.orderItemId],
		foreignColumns: [orderItems.id],
		name: "digital_orders_order_item_id_order_items_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.digitalProductId],
		foreignColumns: [digitalProducts.id],
		name: "digital_orders_digital_product_id_digital_products_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.buyerId],
		foreignColumns: [users.id],
		name: "digital_orders_buyer_id_users_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.licenseKeyId],
		foreignColumns: [licenseKeys.id],
		name: "digital_orders_license_key_id_license_keys_id_fk"
	}).onDelete("set null"),
]);

export const digitalAccessLogs = pgTable("digital_access_logs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	digitalOrderId: uuid("digital_order_id").notNull(),
	action: digitalAccessAction().notNull(),
	actorUserId: uuid("actor_user_id"),
	ipAddress: text("ip_address"),
	userAgent: text("user_agent"),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("digital_access_logs_digital_order_id_idx").using("btree", table.digitalOrderId.asc().nullsLast().op("uuid_ops")),
	index("digital_access_logs_action_idx").using("btree", table.action.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.digitalOrderId],
		foreignColumns: [digitalOrders.id],
		name: "digital_access_logs_digital_order_id_digital_orders_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.actorUserId],
		foreignColumns: [users.id],
		name: "digital_access_logs_actor_user_id_users_id_fk"
	}).onDelete("set null"),
]);

export const sellerCategories = pgTable("seller_categories", {
	sellerId: uuid("seller_id").notNull(),
	categoryId: uuid("category_id").notNull(),
	/** The store this pick will belong to after the catalog split (0160, F-87); NULL until 0163. Not read yet. */
	storeId: uuid("store_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	primaryKey({ columns: [table.sellerId, table.categoryId] }),
	foreignKey({
		columns: [table.sellerId],
		foreignColumns: [sellers.id],
		name: "seller_categories_seller_id_sellers_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.categoryId],
		foreignColumns: [categories.id],
		name: "seller_categories_category_id_categories_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.storeId],
		foreignColumns: [stores.id],
		name: "seller_categories_store_id_fkey"
	}).onDelete("cascade"),
]);

export const sellerWallet = pgTable("seller_wallet", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** Signed: the store wallet may go negative (0060). Changed only by postStoreWalletEntry. */
	balance: numeric({ precision: 10, scale: 2 }).default('0').notNull(),
	currency: text().default('EGP').notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	status: walletStatus().default('active').notNull(),
	/** How far below zero optional purchases may take it; NULL = DEFAULT_NEGATIVE_LIMIT, i.e. 0 (D21, 0060). Fees ignore it. */
	negativeLimit: numeric("negative_limit", { precision: 10, scale: 2 }),
}, (table) => [
	uniqueIndex("seller_wallet_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
		columns: [table.sellerId],
		foreignColumns: [sellers.id],
		name: "seller_wallet_seller_id_sellers_id_fk"
	}).onDelete("cascade"),
]);

export const walletTransactions = pgTable("wallet_transactions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	type: transactionType().notNull(),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	currency: text().default('EGP'),
	stripeTransferId: text("stripe_transfer_id"),
	orderId: uuid("order_id"),
	description: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	/** The store the entry belongs to, for per-store reporting; NULL for account-level entries (0060). */
	storeId: uuid("store_id"),
	/** Idempotency claim: unique per (seller, type, reference_type, reference_id) (0060). */
	referenceType: text("reference_type"),
	referenceId: text("reference_id"),
	balanceBefore: numeric("balance_before", { precision: 10, scale: 2 }),
	balanceAfter: numeric("balance_after", { precision: 10, scale: 2 }),
	metadata: jsonb(),
	createdBy: uuid("created_by"),
}, (table) => [
	uniqueIndex("wallet_transactions_reference_once").using("btree", table.sellerId, table.type, table.referenceType, table.referenceId).where(sql`reference_type IS NOT NULL`),
	uniqueIndex("wallet_transactions_sale_once").using("btree", table.sellerId, table.orderId).where(sql`type = 'sale' AND reference_type IS NULL`),
	index("wallet_transactions_store_id_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")),
	index("wallet_transactions_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
		columns: [table.storeId],
		foreignColumns: [stores.id],
		name: "wallet_transactions_store_id_fkey"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.createdBy],
		foreignColumns: [users.id],
		name: "wallet_transactions_created_by_fkey"
	}).onDelete("set null"),
	index("wallet_transactions_seller_id_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	index("wallet_transactions_seller_created_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("wallet_transactions_type_idx").using("btree", table.type.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.sellerId],
		foreignColumns: [sellers.id],
		name: "wallet_transactions_seller_id_sellers_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.orderId],
		foreignColumns: [orders.id],
		name: "wallet_transactions_order_id_orders_id_fk"
	}).onDelete("set null"),
]);

/**
 * One row per transactional email we intend to send. The unique
 * (email_type, reference_id) index is the idempotency claim: an insert that
 * conflicts means another execution already owns that send, so retries,
 * refreshes and duplicated requests cannot produce a second email.
 */
export const emailDeliveries = pgTable("email_deliveries", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	emailType: text("email_type").notNull(),
	/** Domain row the email is about (e.g. orders.id for order confirmations). */
	referenceId: uuid("reference_id"),
	recipient: text().notNull(),
	/** Resend's email id, used to correlate webhook events back to this row. */
	resendEmailId: text("resend_email_id"),
	status: text().default('claimed').notNull(),
	errorMessage: text("error_message"),
	metadata: jsonb(),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
	deliveredAt: timestamp("delivered_at", { withTimezone: true, mode: 'string' }),
	bouncedAt: timestamp("bounced_at", { withTimezone: true, mode: 'string' }),
	complainedAt: timestamp("complained_at", { withTimezone: true, mode: 'string' }),
	failedAt: timestamp("failed_at", { withTimezone: true, mode: 'string' }),
	lastEventAt: timestamp("last_event_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("email_deliveries_type_reference_idx").using("btree", table.emailType.asc().nullsLast().op("text_ops"), table.referenceId.asc().nullsLast().op("uuid_ops")),
	index("email_deliveries_resend_email_id_idx").using("btree", table.resendEmailId.asc().nullsLast().op("text_ops")),
	index("email_deliveries_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
]);

/**
 * Raw Resend webhook events. `event_id` is the Svix message id — unique, so a
 * retried webhook delivery is recorded (and applied) exactly once.
 */
export const emailEvents = pgTable("email_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	eventId: text("event_id").notNull(),
	emailDeliveryId: uuid("email_delivery_id"),
	resendEmailId: text("resend_email_id"),
	type: text().notNull(),
	payload: jsonb(),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("email_events_resend_email_id_idx").using("btree", table.resendEmailId.asc().nullsLast().op("text_ops")),
	index("email_events_type_idx").using("btree", table.type.asc().nullsLast().op("text_ops")),
	index("email_events_invite_idx").using("btree", sql`(payload->'data'->'tags'->>'invite_id')`).where(sql`payload->'data'->'tags'->>'invite_id' IS NOT NULL`),
	foreignKey({
		columns: [table.emailDeliveryId],
		foreignColumns: [emailDeliveries.id],
		name: "email_events_email_delivery_id_email_deliveries_id_fk"
	}).onDelete("set null"),
	unique("email_events_event_id_unique").on(table.eventId),
]);

/* ---------------------------------------------------------------------------
 * Centralized user wallet (migration 0025)
 *
 * One wallet per non-guest user. `userWalletTransactions` is the source of
 * truth for every balance movement; `balance` here is a running total that only
 * packages/db/src/wallet/user-wallet.ts may move, always through a single
 * atomic UPDATE ... WHERE. Read that file before touching any of these tables.
 *
 * Separate from the seller-only sellerWallet/walletTransactions above, which
 * stay as they are.
 * ------------------------------------------------------------------------ */

export const userWallets = pgTable("user_wallets", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	/** Total held, including anything reserved. Never negative. */
	balance: numeric({ precision: 10, scale: 2 }).default('0').notNull(),
	/** Held against open payout requests. `balance - reservedBalance` is spendable. */
	reservedBalance: numeric("reserved_balance", { precision: 10, scale: 2 }).default('0').notNull(),
	currency: text().default('EGP').notNull(),
	status: walletStatus().default('active').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("user_wallets_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.userId],
		foreignColumns: [users.id],
		name: "user_wallets_user_id_users_id_fk"
	}).onDelete("cascade"),
	unique("user_wallets_user_id_unique").on(table.userId),
	// Owner-scoped read only. There is deliberately no insert/update/delete
	// policy: the anon key can never write a financial row.
	pgPolicy("Users can read their own wallet", { as: "permissive", for: "select", to: ["authenticated"], using: sql`user_id = (SELECT auth.uid())` }),
	// Last line of defence behind the atomic WHERE guard in user-wallet.ts,
	// the same role products_quantity_non_negative plays for stock.
	check("user_wallets_balance_non_negative", sql`balance >= 0`),
	check("user_wallets_reserved_non_negative", sql`reserved_balance >= 0`),
	check("user_wallets_reserved_within_balance", sql`reserved_balance <= balance`),
	check("user_wallets_currency_egp", sql`currency = 'EGP'`),
]);

/**
 * Append-only ledger. A database trigger rejects UPDATE and DELETE — corrections
 * are made by posting a compensating row, never by rewriting history.
 *
 * `amount` is signed: positive credits, negative debits. The unique
 * (type, reference_type, reference_id) index is the idempotency claim — an
 * insert that conflicts means the same domain event was already applied, so a
 * retried webhook cannot credit the wallet twice.
 */
export const userWalletTransactions = pgTable("user_wallet_transactions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	walletId: uuid("wallet_id").notNull(),
	/** Denormalized from the wallet so RLS and per-user history need no join. */
	userId: uuid("user_id").notNull(),
	type: walletTransactionType().notNull(),
	/** Signed. Positive = credit, negative = debit. Never zero. */
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	/** Generated mirror of amount's sign; readers never re-derive it. */
	direction: text().generatedAlwaysAs(sql`CASE WHEN amount >= 0 THEN 'credit'::text ELSE 'debit'::text END`),
	balanceBefore: numeric("balance_before", { precision: 10, scale: 2 }).notNull(),
	balanceAfter: numeric("balance_after", { precision: 10, scale: 2 }).notNull(),
	currency: text().default('EGP').notNull(),
	status: walletTransactionStatus().default('completed').notNull(),
	/** e.g. 'wallet_top_up', 'wallet_payout_request', 'order'. */
	referenceType: text("reference_type"),
	referenceId: uuid("reference_id"),
	description: text(),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("user_wallet_tx_reference_idx").using("btree", table.type.asc().nullsLast().op("enum_ops"), table.referenceType.asc().nullsLast().op("text_ops"), table.referenceId.asc().nullsLast().op("uuid_ops")).where(sql`reference_id IS NOT NULL`),
	index("user_wallet_tx_wallet_created_idx").using("btree", table.walletId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("user_wallet_tx_user_created_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("user_wallet_tx_type_idx").using("btree", table.type.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.walletId],
		foreignColumns: [userWallets.id],
		name: "user_wallet_transactions_wallet_id_user_wallets_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.userId],
		foreignColumns: [users.id],
		name: "user_wallet_transactions_user_id_users_id_fk"
	}).onDelete("cascade"),
	pgPolicy("Users can read their own wallet transactions", { as: "permissive", for: "select", to: ["authenticated"], using: sql`user_id = (SELECT auth.uid())` }),
	check("user_wallet_tx_amount_non_zero", sql`amount <> 0`),
	check("user_wallet_tx_balance_arithmetic", sql`balance_after = balance_before + amount`),
	check("user_wallet_tx_balance_non_negative", sql`balance_after >= 0`),
	check("user_wallet_tx_currency_egp", sql`currency = 'EGP'`),
	// NULLs compare as distinct in a unique index, so a row with a reference_id
	// but no reference_type would never conflict — silently disabling the
	// idempotency guard above. The two must travel together.
	check("user_wallet_tx_reference_pair", sql`(reference_id IS NULL) = (reference_type IS NULL)`),
]);

/**
 * A top-up intent. Created before the buyer is sent to the payment provider and
 * moved to 'succeeded' only by a signature-verified provider webhook
 * (apps/backend/src/lib/wallet-top-up.ts). No client-reachable path can mark one
 * successful.
 */
export const walletTopUps = pgTable("wallet_top_ups", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	walletId: uuid("wallet_id").notNull(),
	userId: uuid("user_id").notNull(),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	currency: text().default('EGP').notNull(),
	status: walletTopUpStatus().default('pending').notNull(),
	provider: text().default('paymob').notNull(),
	/** The reference we hand the provider, e.g. Paymob's special_reference. */
	providerReference: text("provider_reference"),
	/** The provider's own transaction id, unique per provider once known. */
	providerTransactionId: text("provider_transaction_id"),
	/** The ledger row this top-up produced, once credited. */
	transactionId: uuid("transaction_id"),
	failureReason: text("failure_reason"),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("wallet_top_ups_provider_txn_idx").using("btree", table.provider.asc().nullsLast().op("text_ops"), table.providerTransactionId.asc().nullsLast().op("text_ops")).where(sql`provider_transaction_id IS NOT NULL`),
	index("wallet_top_ups_user_created_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("wallet_top_ups_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.walletId],
		foreignColumns: [userWallets.id],
		name: "wallet_top_ups_wallet_id_user_wallets_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.userId],
		foreignColumns: [users.id],
		name: "wallet_top_ups_user_id_users_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.transactionId],
		foreignColumns: [userWalletTransactions.id],
		name: "wallet_top_ups_transaction_id_fk"
	}).onDelete("set null"),
	pgPolicy("Users can read their own top ups", { as: "permissive", for: "select", to: ["authenticated"], using: sql`user_id = (SELECT auth.uid())` }),
	check("wallet_top_ups_amount_positive", sql`amount > 0`),
	check("wallet_top_ups_currency_egp", sql`currency = 'EGP'`),
]);

/**
 * A payout request. Creating one RESERVES funds (bumps
 * userWallets.reservedBalance); it does not deduct them. Only completion writes
 * a negative ledger row and lowers the balance; rejection, cancellation and
 * failure release the reservation. The partial unique index caps a user at one
 * open request, which is what stops stacked requests from jointly exceeding the
 * available balance.
 */
export const walletPayoutRequests = pgTable("wallet_payout_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	walletId: uuid("wallet_id").notNull(),
	userId: uuid("user_id").notNull(),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	currency: text().default('EGP').notNull(),
	status: walletPayoutStatus().default('pending').notNull(),
	/** e.g. 'bank_transfer', 'instapay', 'mobile_wallet'. */
	method: text().notNull(),
	destination: jsonb(),
	adminNotes: text("admin_notes"),
	rejectionReason: text("rejection_reason"),
	externalReference: text("external_reference"),
	/** The negative ledger row this payout produced, once completed. */
	transactionId: uuid("transaction_id"),
	reviewedBy: uuid("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	processedAt: timestamp("processed_at", { withTimezone: true, mode: 'string' }),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("wallet_payout_open_request_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")).where(sql`status IN ('pending', 'approved', 'processing')`),
	index("wallet_payout_requests_user_created_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("wallet_payout_requests_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.walletId],
		foreignColumns: [userWallets.id],
		name: "wallet_payout_requests_wallet_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.userId],
		foreignColumns: [users.id],
		name: "wallet_payout_requests_user_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.reviewedBy],
		foreignColumns: [users.id],
		name: "wallet_payout_requests_reviewed_by_fk"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.transactionId],
		foreignColumns: [userWalletTransactions.id],
		name: "wallet_payout_requests_transaction_id_fk"
	}).onDelete("set null"),
	pgPolicy("Users can read their own payout requests", { as: "permissive", for: "select", to: ["authenticated"], using: sql`user_id = (SELECT auth.uid())` }),
	check("wallet_payout_requests_amount_positive", sql`amount > 0`),
	check("wallet_payout_requests_currency_egp", sql`currency = 'EGP'`),
]);

/* --------------------------------------------------------------------------
 * Affiliate program (migration 0029).
 *
 * One affiliate per user, one permanent reusable coupon per affiliate. Order
 * attribution and the eligible-amount/commission figures are captured on
 * `affiliate_commissions` at order-creation time (status 'pending'), so a
 * later change to the coupon or affiliate can never rewrite a historical
 * commission — the same reasoning `order_items.commission_amount` already
 * applies to seller commission.
 * ------------------------------------------------------------------------ */

export const affiliates = pgTable("affiliates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	couponId: uuid("coupon_id").notNull(),
	status: affiliateStatus().default('active').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("affiliates_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.userId],
		foreignColumns: [users.id],
		name: "affiliates_user_id_users_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.couponId],
		foreignColumns: [coupons.id],
		name: "affiliates_coupon_id_coupons_id_fk"
	}).onDelete("cascade"),
	// One affiliate account per user, one coupon per affiliate — both directions
	// of "prevent the same user from creating multiple affiliate accounts".
	unique("affiliates_user_id_unique").on(table.userId),
	unique("affiliates_coupon_id_unique").on(table.couponId),
	pgPolicy("Users can read their own affiliate account", { as: "permissive", for: "select", to: ["authenticated"], using: sql`user_id = (SELECT auth.uid())` }),
]);

export const affiliateCommissions = pgTable("affiliate_commissions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	affiliateId: uuid("affiliate_id").notNull(),
	/** Denormalized from affiliates.userId — same reasoning as user_wallet_transactions.userId: RLS and per-user history need no join. */
	userId: uuid("user_id").notNull(),
	orderId: uuid("order_id").notNull(),
	/** Immutable snapshot of which coupon earned this — never re-derived from the coupon table. */
	couponId: uuid("coupon_id").notNull(),
	type: affiliateCommissionType().default('commission').notNull(),
	status: affiliateCommissionStatus().default('pending').notNull(),
	/** Eligible merchandise subtotal the 10% is computed on (excludes shipping), snapshotted at order time. See packages/lib/src/orders/place-order.ts for the pre- vs post-discount decision. */
	orderEligibleAmount: numeric("order_eligible_amount", { precision: 10, scale: 2 }).notNull(),
	/** Audit-only: the order's shipping cost. Never part of commissionAmount. */
	shippingAmount: numeric("shipping_amount", { precision: 10, scale: 2 }).default('0').notNull(),
	commissionRate: real("commission_rate").default(0.1).notNull(),
	/** Always a positive magnitude; `type` (commission/reversal) carries the direction, matching how the wallet ledger's signed amount is derived from direction there but kept unsigned here since a row never mutates. */
	commissionAmount: numeric("commission_amount", { precision: 10, scale: 2 }).notNull(),
	/** Set only on a `type = 'reversal'` row: the earned commission it reverses. */
	parentCommissionId: uuid("parent_commission_id"),
	/** The user_wallet_transactions row this commission/reversal produced, once posted. */
	walletTransactionId: uuid("wallet_transaction_id"),
	/**
	 * Set on delivery to deliveredAt + RETURN_WINDOW_DAYS. Null until delivered.
	 * Wallet credit (earn) only runs once eligible_at <= now and the order is still delivered.
	 */
	eligibleAt: timestamp("eligible_at", { withTimezone: true, mode: 'string' }),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("affiliate_commissions_affiliate_id_idx").using("btree", table.affiliateId.asc().nullsLast().op("uuid_ops")),
	index("affiliate_commissions_user_id_idx").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	index("affiliate_commissions_order_id_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("affiliate_commissions_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	index("affiliate_commissions_pending_eligible_at_idx").using("btree", table.status.asc().nullsLast().op("enum_ops"), table.eligibleAt.asc().nullsLast().op("timestamptz_ops")).where(sql`type = 'commission' AND status = 'pending'`),
	foreignKey({
		columns: [table.affiliateId],
		foreignColumns: [affiliates.id],
		name: "affiliate_commissions_affiliate_id_affiliates_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.userId],
		foreignColumns: [users.id],
		name: "affiliate_commissions_user_id_users_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.orderId],
		foreignColumns: [orders.id],
		name: "affiliate_commissions_order_id_orders_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.couponId],
		foreignColumns: [coupons.id],
		name: "affiliate_commissions_coupon_id_coupons_id_fk"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.parentCommissionId],
		foreignColumns: [table.id],
		name: "affiliate_commissions_parent_commission_id_fk"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.walletTransactionId],
		foreignColumns: [userWalletTransactions.id],
		name: "affiliate_commissions_wallet_transaction_id_fk"
	}).onDelete("set null"),
	// Idempotency (invariant: "an order must never generate affiliate commission
	// more than once"): at most one 'commission' row per order...
	uniqueIndex("affiliate_commissions_order_commission_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")).where(sql`type = 'commission'`),
	// ...and at most one reversal per commission being reversed (MVP: full
	// reversal only; a partial-refund reversal amount is computed proportionally
	// but still posts as a single reversal row per parent).
	uniqueIndex("affiliate_commissions_reversal_parent_idx").using("btree", table.parentCommissionId.asc().nullsLast().op("uuid_ops")).where(sql`type = 'reversal'`),
	pgPolicy("Users can read their own affiliate commissions", { as: "permissive", for: "select", to: ["authenticated"], using: sql`user_id = (SELECT auth.uid())` }),
	check("affiliate_commissions_amount_positive", sql`commission_amount > 0`),
	check("affiliate_commissions_order_amount_non_negative", sql`order_eligible_amount >= 0`),
	check("affiliate_commissions_shipping_non_negative", sql`shipping_amount >= 0`),
	// A reversal must reference the commission it reverses; a commission row
	// must not — keeps the two kinds from being confused at the data level.
	check("affiliate_commissions_reversal_has_parent", sql`(type = 'reversal') = (parent_commission_id IS NOT NULL)`),
]);

/**
 * Admin-managed catalog of Tallaby fulfillment plans (migration 0040).
 * `pricing` and `limits` are deliberately nullable: nothing is priced yet, and
 * a null price renders as "Pricing will be discussed with our team".
 */
export const fulfillmentPlans = pgTable("fulfillment_plans", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	code: text().notNull(),
	serviceType: fulfillmentServiceType("service_type").notNull(),
	nameEn: text("name_en").notNull(),
	nameAr: text("name_ar").notNull(),
	descriptionEn: text("description_en"),
	descriptionAr: text("description_ar"),
	features: jsonb().default([]).notNull(),
	limits: jsonb(),
	pricing: jsonb(),
	shippingSpeed: shippingSpeed("shipping_speed"),
	availability: jsonb(),
	isActive: boolean("is_active").default(true).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("fulfillment_plans_service_type_idx").using("btree", table.serviceType.asc().nullsLast().op("enum_ops"), table.sortOrder.asc().nullsLast().op("int4_ops")),
	unique("fulfillment_plans_code_unique").on(table.code),
	unique("fulfillment_plans_id_service_type_unique").on(table.id, table.serviceType),
	check("fulfillment_plans_features_is_array", sql`jsonb_typeof(features) = 'array'`),
]);

/** One per seller: the onboarding answers that aren't per-service. */
export const sellerFulfillmentProfiles = pgTable("seller_fulfillment_profiles", {
	sellerId: uuid("seller_id").primaryKey().notNull(),
	model: fulfillmentModel().notNull(),
	operationalDetails: jsonb("operational_details").default({}).notNull(),
	pickupAddress: jsonb("pickup_address"),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true, mode: 'string' }),
	termsVersion: text("terms_version"),
	reviewStatus: fulfillmentReviewStatus("review_status").default('pending_contact').notNull(),
	adminNotes: text("admin_notes"),
	reviewedBy: uuid("reviewed_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("seller_fulfillment_profiles_review_status_idx").using("btree", table.reviewStatus.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.sellerId],
		foreignColumns: [sellers.id],
		name: "seller_fulfillment_profiles_seller_id_fkey"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.reviewedBy],
		foreignColumns: [users.id],
		name: "seller_fulfillment_profiles_reviewed_by_fkey"
	}).onDelete("set null"),
]);

/** Negotiated commercial terms for one seller service. Separate from the request. */
export const sellerFulfillmentAgreements = pgTable("seller_fulfillment_agreements", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	serviceType: fulfillmentServiceType("service_type").notNull(),
	planId: uuid("plan_id"),
	rates: jsonb().default([]).notNull(),
	effectiveFrom: date("effective_from"),
	effectiveTo: date("effective_to"),
	status: fulfillmentAgreementStatus().default('draft').notNull(),
	notes: text(),
	createdBy: uuid("created_by"),
	approvedBy: uuid("approved_by"),
	sellerConfirmedAt: timestamp("seller_confirmed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("seller_fulfillment_agreements_seller_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.serviceType.asc().nullsLast().op("enum_ops")),
	foreignKey({
		columns: [table.sellerId],
		foreignColumns: [sellers.id],
		name: "seller_fulfillment_agreements_seller_id_fkey"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.planId, table.serviceType],
		foreignColumns: [fulfillmentPlans.id, fulfillmentPlans.serviceType],
		name: "seller_fulfillment_agreements_plan_fk"
	}),
	foreignKey({
		columns: [table.createdBy],
		foreignColumns: [users.id],
		name: "seller_fulfillment_agreements_created_by_fkey"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.approvedBy],
		foreignColumns: [users.id],
		name: "seller_fulfillment_agreements_approved_by_fkey"
	}).onDelete("set null"),
	check("seller_fulfillment_agreements_rates_is_array", sql`jsonb_typeof(rates) = 'array'`),
	check("seller_fulfillment_agreements_dates_ordered", sql`effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from`),
]);

/**
 * One row per seller x service. `requested_*` is what the seller asked for;
 * `active_*` is what orders run under. Only an admin activation copies
 * requested -> active, so a pending request never changes live behavior.
 */
export const sellerFulfillmentServices = pgTable("seller_fulfillment_services", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	serviceType: fulfillmentServiceType("service_type").notNull(),
	requestedProvider: fulfillmentProvider("requested_provider").notNull(),
	requestedPlanId: uuid("requested_plan_id"),
	requestedConfig: jsonb("requested_config").default({}).notNull(),
	requestedAt: timestamp("requested_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	activeProvider: fulfillmentProvider("active_provider").notNull(),
	activePlanId: uuid("active_plan_id"),
	activeConfig: jsonb("active_config").default({}).notNull(),
	activatedAt: timestamp("activated_at", { withTimezone: true, mode: 'string' }),
	status: fulfillmentServiceStatus().default('requested').notNull(),
	agreementId: uuid("agreement_id"),
	notes: text(),
	updatedBy: uuid("updated_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("seller_fulfillment_services_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	unique("seller_fulfillment_services_seller_service_unique").on(table.sellerId, table.serviceType),
	foreignKey({
		columns: [table.sellerId],
		foreignColumns: [sellers.id],
		name: "seller_fulfillment_services_seller_id_fkey"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.requestedPlanId, table.serviceType],
		foreignColumns: [fulfillmentPlans.id, fulfillmentPlans.serviceType],
		name: "seller_fulfillment_services_requested_plan_fk"
	}),
	foreignKey({
		columns: [table.activePlanId, table.serviceType],
		foreignColumns: [fulfillmentPlans.id, fulfillmentPlans.serviceType],
		name: "seller_fulfillment_services_active_plan_fk"
	}),
	foreignKey({
		columns: [table.agreementId],
		foreignColumns: [sellerFulfillmentAgreements.id],
		name: "seller_fulfillment_services_agreement_id_fkey"
	}).onDelete("set null"),
	foreignKey({
		columns: [table.updatedBy],
		foreignColumns: [users.id],
		name: "seller_fulfillment_services_updated_by_fkey"
	}).onDelete("set null"),
	check("seller_fulfillment_services_requested_seller_no_plan", sql`requested_provider = 'tallaby' OR requested_plan_id IS NULL`),
	check("seller_fulfillment_services_active_seller_no_plan", sql`active_provider = 'tallaby' OR active_plan_id IS NULL`),
]);

export const adRequestStatus = pgEnum("ad_request_status", ['pending', 'approved', 'active', 'completed', 'rejected'])

/**
 * A seller's request to advertise one product with a paid ad package. The
 * package catalog lives in code; `amount` snapshots its price at submit time.
 */
export const adCampaignRequests = pgTable("ad_campaign_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	productId: uuid("product_id").notNull(),
	packageKey: text("package_key").notNull(),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	currency: text().default('EGP').notNull(),
	paymentMethod: text("payment_method").default('vodafone_cash').notNull(),
	payerPhone: text("payer_phone").notNull(),
	transferReference: text("transfer_reference"),
	status: adRequestStatus().default('pending').notNull(),
	adminNotes: text("admin_notes"),
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }),
	endsAt: timestamp("ends_at", { withTimezone: true, mode: 'string' }),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("ad_campaign_requests_seller_created_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("ad_campaign_requests_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	uniqueIndex("ad_campaign_requests_open_product_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")).where(sql`status IN ('pending', 'approved', 'active')`),
	foreignKey({
		columns: [table.sellerId],
		foreignColumns: [sellers.id],
		name: "ad_campaign_requests_seller_id_fkey"
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.productId],
		foreignColumns: [products.id],
		name: "ad_campaign_requests_product_id_fkey"
	}).onDelete("cascade"),
]);

// ---------------------------------------------------------------------------
// Multi-store tenant + website builder (0050–0057, PLAN.md §11).
// All server-only (RLS enabled, no policies). Every query must check that the
// store belongs to the session's seller and filter child rows by store_id.
// ---------------------------------------------------------------------------

/** The tenant: one storefront. A seller owns up to plan.maxStores stores (0050). */
export const stores = pgTable("stores", {
	/** Store-wide switch for cross-sell offers (0145, F-32). */
	crossSellEnabled: boolean("cross_sell_enabled").default(true).notNull(),
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	name: text().notNull(),
	subdomain: text().notNull(),
	/** Exactly one per seller. Its subdomain mirrors sellers.subdomain (triggers in 0050). */
	isPrimary: boolean("is_primary").default(false).notNull(),
	/** active | archived | suspended */
	status: text().default('active').notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
	logoUrl: text("logo_url"),
	faviconUrl: text("favicon_url"),
	bannerUrl: text("banner_url"),
	description: text(),
	storeCategory: text("store_category"),
	storeCategoryAr: text("store_category_ar"),
	defaultLocale: text("default_locale").default('ar').notNull(),
	supportedLocales: text("supported_locales").array().default(["ar", "en"]).notNull(),
	contact: jsonb().default({}).notNull(),
	seo: jsonb().default({}).notNull(),
	settings: jsonb().default({}).notNull(),
	/** all | selected (store_products) */
	catalogMode: text("catalog_mode").default('all').notNull(),
	templateKey: text("template_key").default('tallaby-classic').notNull(),
	previousTemplateKey: text("previous_template_key"),
	/** draft | published | unpublished */
	siteStatus: text("site_status").default('draft').notNull(),
	schemaVersion: integer("schema_version").default(1).notNull(),
	sharedHeader: jsonb("shared_header"),
	sharedFooter: jsonb("shared_footer"),
	/** The store's brand memory for the agent system (0157, F-83): voice, audience, style words, tagline, photo keywords. */
	agentProfile: jsonb("agent_profile"),
	/** When this store was activated (0160, F-87): set once by a top-up or a balance above 0 in its own wallet. Not read yet; backfilled in 0164. */
	activatedAt: timestamp("activated_at", { withTimezone: true, mode: 'string' }),
	/** Optimistic-concurrency counter for shared_header/shared_footer (0085). */
	chromeVersion: integer("chrome_version").default(1).notNull(),
	/** Set when an admin saves this store's site drafts (0085). */
	siteEditedByAdminAt: timestamp("site_edited_by_admin_at", { withTimezone: true, mode: 'string' }),
	publishedRevisionId: uuid("published_revision_id"),
	firstPublishedAt: timestamp("first_published_at", { withTimezone: true, mode: 'string' }),
	lastPublishedAt: timestamp("last_published_at", { withTimezone: true, mode: 'string' }),
	subdomainUpdatedAt: timestamp("subdomain_updated_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("stores_subdomain_key").using("btree", table.subdomain.asc().nullsLast().op("text_ops")),
	uniqueIndex("stores_one_primary").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")).where(sql`is_primary`),
	index("stores_seller_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")).where(sql`deleted_at IS NULL`),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "stores_seller_id_fkey"
		}).onDelete("cascade"),
	// stores_published_revision_id_fkey → store_site_revisions(id) ON DELETE SET NULL exists
	// in SQL (0051); not declared here because the circular reference breaks type inference.
	check("stores_status_check", sql`status IN ('active', 'archived', 'suspended')`),
	check("stores_catalog_mode_check", sql`catalog_mode IN ('all', 'selected')`),
	check("stores_site_status_check", sql`site_status IN ('draft', 'published', 'unpublished')`),
	// A format check since 0210 (F-144a; was ar/en only): the store language allow-list lives in code.
	check("stores_default_locale_check", sql`default_locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'`),
	check("stores_subdomain_format", sql`subdomain ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$' AND position('--' IN subdomain) = 0 AND NOT is_reserved_subdomain(subdomain)`),
]);

/** A store's selected catalog, used only when stores.catalog_mode = 'selected' (0050). */
export const storeProducts = pgTable("store_products", {
	storeId: uuid("store_id").notNull(),
	productId: uuid("product_id").notNull(),
	position: integer().default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.storeId, table.productId], name: "store_products_pkey" }),
	index("store_products_product_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "store_products_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "store_products_product_id_fkey"
		}).onDelete("cascade"),
]);

/** Theme tokens per store (0051). No custom CSS column by design. */
export const storeDesignSystems = pgTable("store_design_systems", {
	storeId: uuid("store_id").primaryKey().notNull(),
	colors: jsonb().default({}).notNull(),
	typography: jsonb().default({}).notNull(),
	spacing: jsonb().default({}).notNull(),
	/** Theme motion settings (0162); null = defaults, left out of the design system. */
	motion: jsonb(),
	/** The theme's shared files (0238, F-148); null = none. `version` counts their changes too. */
	theme: jsonb(),
	version: integer().default(0).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	check("store_design_systems_theme_check", sql`theme IS NULL OR jsonb_typeof(theme) = 'object'`),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "store_design_systems_store_id_fkey"
		}).onDelete("cascade"),
]);

/** Builder page drafts (0051). The public storefront never reads this table. */
export const storePages = pgTable("store_pages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	slug: text().notNull(),
	isHome: boolean("is_home").default(false).notNull(),
	name: jsonb().default({}).notNull(),
	seo: jsonb().default({}).notNull(),
	draftContent: jsonb("draft_content").default({ sections: [] }).notNull(),
	/** Optimistic concurrency: UPDATE … WHERE draft_version = :clientVersion. */
	draftVersion: integer("draft_version").default(1).notNull(),
	useSharedHeader: boolean("use_shared_header").default(true).notNull(),
	useSharedFooter: boolean("use_shared_footer").default(true).notNull(),
	showInNav: boolean("show_in_nav").default(true).notNull(),
	/** 'page' (default), or the shop route it draws: 'product' (0100), 'cart', 'blog'… (0238), one of each. */
	kind: text().default('page').notNull(),
	orderIndex: integer("order_index").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_pages_store_slug_key").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.slug.asc().nullsLast().op("text_ops")),
	uniqueIndex("store_pages_one_home").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")).where(sql`is_home`),
	index("store_pages_store_order_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.orderIndex.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "store_pages_store_id_fkey"
		}).onDelete("cascade"),
	uniqueIndex("store_pages_one_product").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")).where(sql`kind = 'product'`),
	check("store_pages_slug_format", sql`slug ~ '^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$'`),
	uniqueIndex("store_pages_one_template").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.kind.asc().nullsLast().op("text_ops")).where(sql`kind <> 'page'`),
	check("store_pages_kind_check", sql`kind IN ('page', 'product', 'collection', 'list-collections', 'search', 'cart', 'blog', 'article', 'not-found', 'login', 'account')`),
]);

/** Immutable publish snapshots (append-only trigger, 0051). */
export const storeSiteRevisions = pgTable("store_site_revisions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	revisionNumber: integer("revision_number").notNull(),
	schemaVersion: integer("schema_version").notNull(),
	templateKey: text("template_key").notNull(),
	/** Validated SiteConfig (@workspace/store-sections). */
	snapshot: jsonb().notNull(),
	publishedBy: uuid("published_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_site_revisions_store_number_key").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.revisionNumber.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "store_site_revisions_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.publishedBy],
			foreignColumns: [users.id],
			name: "store_site_revisions_published_by_fkey"
		}).onDelete("set null"),
	check("store_site_revisions_number_positive", sql`revision_number > 0`),
]);

// templates, template_versions and library_sections were dropped (0109): storefront templates
// and the section library come from the codebase only (@workspace/store-sections, owner 2026-10-27).

export const templateInstalls = pgTable("template_installs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** The code template installed (`CODE_TEMPLATES` key) and its version (0108). */
	templateKey: text("template_key").notNull(),
	templateVersion: integer("template_version"),
	storeId: uuid("store_id").notNull(),
	installedBy: uuid("installed_by"),
	installedAt: timestamp("installed_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** Drafts just before this install (0064), restored by "Undo template change". */
	previousDraft: jsonb("previous_draft"),
	undoneAt: timestamp("undone_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("template_installs_store_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.installedAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "template_installs_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.installedBy],
			foreignColumns: [users.id],
			name: "template_installs_installed_by_fkey"
		}).onDelete("set null"),
]);

/** Seller media library folders; store_id NULL = shared by the seller's stores (0053). */
export const mediaFolders = pgTable("media_folders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id"),
	parentId: uuid("parent_id"),
	name: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("media_folders_seller_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.storeId.asc().nullsLast().op("uuid_ops")),
	index("media_folders_parent_idx").using("btree", table.parentId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "media_folders_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "media_folders_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "media_folders_parent_id_fkey"
		}).onDelete("cascade"),
	check("media_folders_name_length", sql`char_length(name) BETWEEN 1 AND 120`),
]);

/** Uploaded files in the `store-media` bucket, path '{seller_id}/{store_id|shared}/…' (0053). */
export const mediaAssets = pgTable("media_assets", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id"),
	folderId: uuid("folder_id"),
	bucket: text().default('store-media').notNull(),
	storagePath: text("storage_path").notNull(),
	filename: text().notNull(),
	mimeType: text("mime_type").notNull(),
	bytes: bigint({ mode: "number" }).notNull(),
	width: integer(),
	height: integer(),
	altText: jsonb("alt_text").default({}).notNull(),
	contentHash: text("content_hash"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("media_assets_bucket_path_key").on(table.bucket, table.storagePath),
	index("media_assets_seller_created_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("media_assets_store_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")),
	index("media_assets_folder_idx").using("btree", table.folderId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "media_assets_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "media_assets_store_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.folderId],
			foreignColumns: [mediaFolders.id],
			name: "media_assets_folder_id_fkey"
		}).onDelete("set null"),
	check("media_assets_bytes_check", sql`bytes >= 0`),
	check("media_assets_path_owner", sql`storage_path LIKE seller_id::text || '/%'`),
]);

/** Reusable builder sections saved by the seller (0053). */
export const savedBlocks = pgTable("saved_blocks", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	authorId: uuid("author_id"),
	name: varchar({ length: 200 }).notNull(),
	description: text(),
	blockType: varchar("block_type", { length: 40 }).default('section').notNull(),
	content: jsonb().notNull(),
	thumbnailUrl: text("thumbnail_url"),
	usageCount: integer("usage_count").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("saved_blocks_store_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.updatedAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "saved_blocks_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [users.id],
			name: "saved_blocks_author_id_fkey"
		}).onDelete("set null"),
]);

/** Per-store forms (0054). */
export const storeForms = pgTable("store_forms", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	key: text().notNull(),
	name: text().notNull(),
	description: text(),
	fields: jsonb().default([]).notNull(),
	settings: jsonb().default({}).notNull(),
	/** active | disabled */
	status: text().default('active').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("store_forms_store_key_key").on(table.storeId, table.key),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "store_forms_store_id_fkey"
		}).onDelete("cascade"),
	check("store_forms_status_check", sql`status IN ('active', 'disabled')`),
	check("store_forms_key_format", sql`key ~ '^[a-z0-9][a-z0-9_-]{0,62}$'`),
]);

/** Form submissions: customer PII, 12-month retention (D28) (0054). */
export const storeFormSubmissions = pgTable("store_form_submissions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	formId: uuid("form_id").notNull(),
	userId: uuid("user_id"),
	name: text(),
	email: text(),
	phone: text(),
	message: text(),
	data: jsonb().default({}).notNull(),
	/** new | read | archived | spam */
	status: text().default('new').notNull(),
	sourceUrl: text("source_url"),
	ipHash: text("ip_hash"),
	userAgent: text("user_agent"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_form_submissions_store_created_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("store_form_submissions_form_idx").using("btree", table.formId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "store_form_submissions_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.formId],
			foreignColumns: [storeForms.id],
			name: "store_form_submissions_form_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "store_form_submissions_user_id_fkey"
		}).onDelete("set null"),
	check("store_form_submissions_status_check", sql`status IN ('new', 'read', 'archived', 'spam')`),
]);

/** Per-store CMS collections; the blog is kind = 'blog' (0055). */
export const cmsCollections = pgTable("cms_collections", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	kind: text().default('custom').notNull(),
	name: text().notNull(),
	slug: varchar({ length: 128 }).notNull(),
	description: text(),
	icon: text(),
	fields: jsonb().default([]).notNull(),
	primaryFieldKey: text("primary_field_key"),
	slugFieldKey: text("slug_field_key"),
	settings: jsonb().default({}).notNull(),
	isSystem: boolean("is_system").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("cms_collections_store_slug_key").on(table.storeId, table.slug),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "cms_collections_store_id_fkey"
		}).onDelete("cascade"),
	check("cms_collections_slug_format", sql`slug ~ '^[a-z0-9](?:[a-z0-9-]{0,126}[a-z0-9])?$'`),
]);

export const cmsItems = pgTable("cms_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	collectionId: uuid("collection_id").notNull(),
	/** Must equal the collection's store_id (trigger, 0055). */
	storeId: uuid("store_id").notNull(),
	slug: varchar({ length: 200 }).notNull(),
	/** draft | published | archived */
	status: text().default('draft').notNull(),
	data: jsonb().default({}).notNull(),
	seo: jsonb().default({}).notNull(),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	orderIndex: integer("order_index").default(0).notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("cms_items_collection_slug_key").on(table.collectionId, table.slug),
	index("cms_items_store_collection_status_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.collectionId.asc().nullsLast().op("uuid_ops"), table.status.asc().nullsLast().op("text_ops"), table.orderIndex.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.collectionId],
			foreignColumns: [cmsCollections.id],
			name: "cms_items_collection_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "cms_items_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "cms_items_created_by_fkey"
		}).onDelete("set null"),
	check("cms_items_status_check", sql`status IN ('draft', 'published', 'archived')`),
]);

export const cmsItemRevisions = pgTable("cms_item_revisions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	itemId: uuid("item_id").notNull(),
	data: jsonb().notNull(),
	reason: text().default('manual').notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("cms_item_revisions_item_idx").using("btree", table.itemId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
			columns: [table.itemId],
			foreignColumns: [cmsItems.id],
			name: "cms_item_revisions_item_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "cms_item_revisions_created_by_fkey"
		}).onDelete("set null"),
]);

/** Per-store apps/integrations. config = public ids only; secrets encrypted app-side (0056). */
export const storeIntegrations = pgTable("store_integrations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	provider: text().notNull(),
	/** connected | error | disconnected */
	status: text().default('disconnected').notNull(),
	config: jsonb().default({}).notNull(),
	credentialsEncrypted: text("credentials_encrypted"),
	scopes: text().array().default([]).notNull(),
	externalAccountId: text("external_account_id"),
	lastError: text("last_error"),
	lastSyncedAt: timestamp("last_synced_at", { withTimezone: true, mode: 'string' }),
	connectedBy: uuid("connected_by"),
	connectedAt: timestamp("connected_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("store_integrations_store_provider_key").on(table.storeId, table.provider),
	index("store_integrations_error_idx").using("btree", table.updatedAt.desc().nullsFirst().op("timestamptz_ops")).where(sql`status = 'error'`),
	index("store_integrations_seller_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "store_integrations_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "store_integrations_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.connectedBy],
			foreignColumns: [users.id],
			name: "store_integrations_connected_by_fkey"
		}).onDelete("set null"),
	check("store_integrations_status_check", sql`status IN ('connected', 'error', 'disconnected')`),
	check("store_integrations_provider_check", sql`provider IN ('meta_pixel', 'meta_capi', 'google_analytics', 'google_tag_manager', 'tiktok_pixel', 'snapchat_pixel', 'google_sheets', 'shopify_import', 'bosta', 'paymob', 'kashier', 'wassalha', 'easykash', 'tallaby_pay', 'taager', 'xpay', 'paytabs', 'fawaterak', 'myfatoorah', 'opay', 'shipblu')`),
]);

/** Append-only audit of sensitive store settings changes (0058). Details are masked. */
export const storeSettingsAudit = pgTable("store_settings_audit", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	actorId: uuid("actor_id"),
	/** payments | shipping | domain */
	section: text().notNull(),
	action: text().notNull(),
	changes: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_settings_audit_store_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("store_settings_audit_seller_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "store_settings_audit_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "store_settings_audit_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.actorId],
			foreignColumns: [users.id],
			name: "store_settings_audit_actor_id_fkey"
		}).onDelete("set null"),
	check("store_settings_audit_section_check", sql`section IN ('payments', 'shipping', 'domain')`),
]);

/** Own-delivery shipping zones per store (0057). One enabled zone per governorate. */
export const storeShippingZones = pgTable("store_shipping_zones", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	name: jsonb().notNull(),
	/** Legacy (pre-0093); zones now cover `places`. */
	governorates: text().array().default([]).notNull(),
	/** Place keys the zone covers: "EG", "EG/CAIRO", "EG/CAIRO/nasr-city" (0093). */
	places: text().array().default([]).notNull(),
	price: numeric({ precision: 10, scale: 2 }).notNull(),
	perKgSurcharge: numeric("per_kg_surcharge", { precision: 10, scale: 2 }).default('0').notNull(),
	freeOver: numeric("free_over", { precision: 10, scale: 2 }),
	deliveryDaysMin: integer("delivery_days_min").default(1).notNull(),
	deliveryDaysMax: integer("delivery_days_max").default(3).notNull(),
	codEnabled: boolean("cod_enabled").default(true).notNull(),
	enabled: boolean().default(true).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_shipping_zones_store_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "store_shipping_zones_store_id_fkey"
		}).onDelete("cascade"),
	check("store_shipping_zones_price_check", sql`price >= 0`),
	check("store_shipping_zones_per_kg_check", sql`per_kg_surcharge >= 0`),
	check("store_shipping_zones_free_over_check", sql`free_over IS NULL OR free_over >= 0`),
	check("store_shipping_zones_days_check", sql`delivery_days_min >= 0 AND delivery_days_max >= delivery_days_min`),
]);

/**
 * Shipping rules (0214, ROADMAP.md F-150): ordered "if ... then ..." rules on top of the
 * zone price. `name` is {ar, en}; `conditions` and `action` are validated by zod in
 * @workspace/lib/shipping. Guard trigger: the seller owns the store. Server-only: RLS on, no policies.
 */
export const storeShippingRules = pgTable("store_shipping_rules", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	name: jsonb().default({}).notNull(),
	enabled: boolean().default(true).notNull(),
	position: integer().default(0).notNull(),
	conditions: jsonb().default([]).notNull(),
	action: jsonb().notNull(),
	stopAfter: boolean("stop_after").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_shipping_rules_store_idx").using("btree", table.storeId, table.position),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_shipping_rules_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_shipping_rules_store_id_fkey" }).onDelete("cascade"),
	check("store_shipping_rules_name_check", sql`jsonb_typeof(name) = 'object'`),
	check("store_shipping_rules_conditions_check", sql`jsonb_typeof(conditions) = 'array'`),
	check("store_shipping_rules_action_check", sql`jsonb_typeof(action) = 'object'`),
]);

/**
 * A catalog app installed on a store, with the price the seller agreed to (0139, ROADMAP.md F-47).
 * Connected integrations stay in store_integrations. Server-only: RLS on, no policies.
 */
export const storeAppRequests = pgTable("store_app_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
	appKey: text("app_key").notNull(),
	status: text().default('requested').notNull(),
	requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
	reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("store_app_requests_store_app_key").on(table.storeId, table.appKey),
	index("store_app_requests_seller_idx").using("btree", table.sellerId),
	index("store_app_requests_open_idx").using("btree", table.createdAt).where(sql`status = 'requested'`),
	check("store_app_requests_status_check", sql`status IN ('requested', 'enabled', 'declined')`),
]);

/** "Request a theme" from Website › Templates (0156, ROADMAP.md F-77). Server-only. */
export const themeRequests = pgTable("theme_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	/** The store the seller was on when asking; kept (null) when that store is deleted. */
	storeId: uuid("store_id").references(() => stores.id, { onDelete: "set null" }),
	referenceUrl: text("reference_url"),
	description: text(),
	note: text(),
	/** Paths in the private `theme-request-images` bucket (`<sellerId>/<uuid>.<ext>`), at most 3. */
	imagePaths: text("image_paths").array().default([]).notNull(),
	/** new | in_progress | ready | declined */
	status: text().default('new').notNull(),
	adminReply: text("admin_reply"),
	requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
	handledBy: uuid("handled_by").references(() => users.id, { onDelete: "set null" }),
	handledAt: timestamp("handled_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("theme_requests_status_created_idx").using("btree", table.status, table.createdAt.desc()),
	index("theme_requests_seller_idx").using("btree", table.sellerId, table.createdAt.desc()),
	index("theme_requests_store_idx").using("btree", table.storeId).where(sql`store_id IS NOT NULL`),
	check("theme_requests_status_check", sql`status IN ('new', 'in_progress', 'ready', 'declined')`),
	check("theme_requests_reference_url_check", sql`reference_url IS NULL OR (reference_url ~ '^https://' AND char_length(reference_url) <= 500)`),
	check("theme_requests_description_check", sql`description IS NULL OR char_length(description) <= 2000`),
	check("theme_requests_note_check", sql`note IS NULL OR char_length(note) <= 1000`),
	check("theme_requests_image_paths_check", sql`coalesce(cardinality(image_paths), 0) <= 3`),
	check("theme_requests_admin_reply_check", sql`admin_reply IS NULL OR char_length(admin_reply) <= 2000`),
	check("theme_requests_content_check", sql`reference_url IS NOT NULL OR coalesce(cardinality(image_paths), 0) > 0 OR (description IS NOT NULL AND char_length(btrim(description)) > 0)`),
]);

/**
 * Sellers' reviews of themes (0240, ROADMAP.md F-122f). Server-only. One per
 * seller and theme; on themes.tallaby.com only while `published`.
 */
export const themeReviews = pgTable("theme_reviews", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	/** The store whose name the review shows. */
	storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
	themeKey: text("theme_key").notNull(),
	rating: smallint().notNull(),
	body: text().notNull(),
	/** Tallaby's answer, shown under the review. */
	reply: text(),
	/** pending | published | hidden */
	status: text().default('pending').notNull(),
	/** When the seller last wrote it. An admin decides about exactly this text. */
	writtenAt: timestamp("written_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	handledBy: uuid("handled_by").references(() => users.id, { onDelete: "set null" }),
	handledAt: timestamp("handled_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("theme_reviews_seller_theme_key").on(table.sellerId, table.themeKey),
	index("theme_reviews_status_idx").using("btree", table.status, table.writtenAt.desc()),
	index("theme_reviews_store_idx").using("btree", table.storeId),
	check("theme_reviews_theme_key_check", sql`theme_key ~ '^[a-z0-9][a-z0-9-]{0,63}$'`),
	check("theme_reviews_rating_check", sql`rating BETWEEN 1 AND 5`),
	check("theme_reviews_body_check", sql`char_length(btrim(body)) BETWEEN 1 AND 1000`),
	check("theme_reviews_reply_check", sql`reply IS NULL OR char_length(btrim(reply)) BETWEEN 1 AND 1000`),
	check("theme_reviews_status_check", sql`status IN ('pending', 'published', 'hidden')`),
]);

/**
 * Media Buyers directory (0215, ROADMAP.md F-151). Server-only. One profile per
 * Supabase auth user (`user_id` -> auth.users ON DELETE CASCADE; auth.users is
 * not modelled here, so no FK is declared in this file). Contact details are
 * read only for `approved` rows.
 */
export const mediaBuyers = pgTable("media_buyers", {
	userId: uuid("user_id").primaryKey().notNull(),
	displayName: text("display_name").notNull(),
	/** Path in the public `media-buyers` bucket (`<userId>/<uuid>.<ext>`). */
	photoPath: text("photo_path"),
	yearsExperience: integer("years_experience").default(0).notNull(),
	about: text().notNull(),
	/** fixed | percent | both */
	chargeModel: text("charge_model").notNull(),
	email: text().notNull(),
	/** E.164, `+<8-15 digits>` */
	phone: text().notNull(),
	/** { whatsapp, facebook, instagram, tiktok, website, other } */
	links: jsonb().default({}).notNull(),
	/** meta | tiktok | google | snapchat | other, at most 5 */
	platforms: text().array().default([]).notNull(),
	/** pending | approved | rejected | paused */
	status: text().default('pending').notNull(),
	rejectReason: text("reject_reason"),
	/** buyer | admin: who paused the profile (null unless paused) */
	pausedBy: text("paused_by"),
	approvedAt: timestamp("approved_at", { withTimezone: true, mode: 'string' }),
	reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("media_buyers_status_approved_idx").using("btree", table.status, table.approvedAt.desc()),
	check("media_buyers_display_name_check", sql`char_length(btrim(display_name)) BETWEEN 2 AND 80`),
	check("media_buyers_photo_path_check", sql`photo_path IS NULL OR char_length(photo_path) <= 200`),
	check("media_buyers_years_check", sql`years_experience BETWEEN 0 AND 50`),
	check("media_buyers_about_check", sql`char_length(btrim(about)) BETWEEN 20 AND 1000`),
	check("media_buyers_charge_model_check", sql`charge_model IN ('fixed', 'percent', 'both')`),
	check("media_buyers_email_check", sql`char_length(email) BETWEEN 3 AND 254`),
	check("media_buyers_phone_check", sql`phone ~ '^[+][0-9]{8,15}$'`),
	check("media_buyers_links_check", sql`jsonb_typeof(links) = 'object'`),
	check("media_buyers_platforms_check", sql`coalesce(cardinality(platforms), 0) <= 5 AND platforms <@ ARRAY['meta', 'tiktok', 'google', 'snapchat', 'other']::text[]`),
	check("media_buyers_status_check", sql`status IN ('pending', 'approved', 'rejected', 'paused')`),
	check("media_buyers_reject_reason_check", sql`reject_reason IS NULL OR char_length(reject_reason) <= 500`),
	check("media_buyers_paused_by_check", sql`paused_by IS NULL OR paused_by IN ('buyer', 'admin')`),
]);

/** A seller's report of a media buyer (0215). Server-only; one open report per seller x buyer. */
export const mediaBuyerReports = pgTable("media_buyer_reports", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	buyerUserId: uuid("buyer_user_id").notNull().references(() => mediaBuyers.userId, { onDelete: "cascade" }),
	reason: text().notNull(),
	/** open | resolved */
	status: text().default('open').notNull(),
	resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "set null" }),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("media_buyer_reports_one_open_idx").using("btree", table.sellerId, table.buyerUserId).where(sql`status = 'open'`),
	index("media_buyer_reports_status_created_idx").using("btree", table.status, table.createdAt.desc()),
	index("media_buyer_reports_buyer_idx").using("btree", table.buyerUserId),
	check("media_buyer_reports_reason_check", sql`char_length(btrim(reason)) BETWEEN 1 AND 500`),
	check("media_buyer_reports_status_check", sql`status IN ('open', 'resolved')`),
]);

/** Service categories on Tallaby Talent, managed in Admin (0227). `parentKey` makes a subcategory, one level deep. */
export const talentCategories = pgTable("talent_categories", {
	key: text().primaryKey().notNull(),
	nameAr: text("name_ar").notNull(),
	nameEn: text("name_en").notNull(),
	slug: text().notNull(),
	parentKey: text("parent_key").references((): AnyPgColumn => talentCategories.key, { onDelete: "restrict" }),
	position: integer().default(0).notNull(),
	/** Off: nobody can pick it for a service. Services that have it stay as they are. */
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_categories_slug_idx").using("btree", table.slug),
	check("talent_categories_key_check", sql`key ~ '^[a-z][a-z_]{1,39}$'`),
	check("talent_categories_name_ar_check", sql`char_length(btrim(name_ar)) BETWEEN 2 AND 60`),
	check("talent_categories_name_en_check", sql`char_length(btrim(name_en)) BETWEEN 2 AND 60`),
	check("talent_categories_slug_check", sql`slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 60`),
	check("talent_categories_not_own_parent_check", sql`parent_key IS DISTINCT FROM key`),
]);

/** One row: Tallaby Talent's limits and Admin's own blocked words (0227). */
export const talentSettings = pgTable("talent_settings", {
	id: boolean().primaryKey().default(true).notNull(),
	maxServices: integer("max_services").default(3).notNull(),
	/** Added to the list in packages/lib/src/freelancers/text-check.lib.ts */
	blockedWords: text("blocked_words").array().default([]).notNull(),
	/** 0229 */
	maxProposalsPerDay: integer("max_proposals_per_day").default(10).notNull(),
	maxOpenJobs: integer("max_open_jobs").default(5).notNull(),
	/** Refused texts in 24 hours before sending pauses for 24 hours. */
	maxBlockedPerDay: integer("max_blocked_per_day").default(5).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, () => [
	check("talent_settings_one_row_check", sql`id`),
	check("talent_settings_max_services_check", sql`max_services BETWEEN 1 AND 20`),
	check("talent_settings_blocked_words_check", sql`cardinality(blocked_words) <= 300`),
	check("talent_settings_max_proposals_check", sql`max_proposals_per_day BETWEEN 1 AND 100`),
	check("talent_settings_max_open_jobs_check", sql`max_open_jobs BETWEEN 1 AND 50`),
	check("talent_settings_max_blocked_check", sql`max_blocked_per_day BETWEEN 2 AND 50`),
]);

/**
 * Freelancers (0223, ROADMAP.md F-182). Server-only. One profile per Supabase
 * auth user (`user_id` -> auth.users ON DELETE CASCADE; auth.users is not
 * modelled here, so no FK is declared in this file). Read and written only
 * through `@workspace/lib/freelancers/server` and `@workspace/lib/admin/server`:
 * contact details must never reach a seller page.
 */
export const freelancers = pgTable("freelancers", {
	userId: uuid("user_id").primaryKey().notNull(),
	displayName: text("display_name").default('').notNull(),
	/** Path in the public `freelancers` bucket (`<userId>/<uuid>.<ext>`). */
	photoPath: text("photo_path"),
	jobTitle: text("job_title").default('').notNull(),
	/** Two-letter country code */
	country: text(),
	bio: text().default('').notNull(),
	skills: text().array().default([]).notNull(),
	/** `+<8-15 digits>` */
	whatsapp: text(),
	phone: text(),
	/** The user name, without @ */
	telegram: text(),
	contactEmail: text("contact_email"),
	/** active | paused */
	status: text().default('active').notNull(),
	/** freelancer | admin: a freelancer can end only their own pause */
	pausedBy: text("paused_by"),
	pauseReason: text("pause_reason"),
	/** The public address, talent.tallaby.com/freelancers/<username> (0227). Random until they pick one. */
	username: text().default(sql`('user-' || substr(md5(gen_random_uuid()::text), 1, 10))`).notNull(),
	city: text().default('').notNull(),
	/** Two-letter codes (0227) */
	languages: text().array().default([]).notNull(),
	/** The wide picture on the public profile, same bucket as `photoPath` (0227) */
	coverPath: text("cover_path"),
	isAvailable: boolean("is_available").default(true).notNull(),
	/** Deleting clears the personal data and keeps the row, so an admin pause can't be escaped. */
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
	/** Every review that shows, with or without a service (0231). */
	ratingCount: integer("rating_count").default(0).notNull(),
	ratingSum: integer("rating_sum").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("freelancers_username_idx").using("btree", table.username),
	check("freelancers_username_check", sql`username ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(username) BETWEEN 3 AND 30`),
	check("freelancers_city_check", sql`char_length(city) <= 60`),
	check("freelancers_languages_check", sql`cardinality(languages) <= 8`),
	check("freelancers_cover_path_check", sql`char_length(cover_path) <= 200`),
	check("freelancers_photo_path_check", sql`char_length(photo_path) <= 200`),
	check("freelancers_job_title_check", sql`char_length(job_title) <= 80`),
	check("freelancers_country_check", sql`country ~ '^[A-Z]{2}$'`),
	check("freelancers_bio_check", sql`char_length(bio) <= 4000`),
	check("freelancers_skills_check", sql`cardinality(skills) <= 15`),
	check("freelancers_whatsapp_check", sql`whatsapp ~ '^[+][0-9]{8,15}$'`),
	check("freelancers_phone_check", sql`phone ~ '^[+][0-9]{8,15}$'`),
	check("freelancers_telegram_check", sql`telegram ~ '^[A-Za-z0-9_]{5,32}$'`),
	check("freelancers_contact_email_check", sql`char_length(contact_email) BETWEEN 3 AND 254`),
	check("freelancers_status_check", sql`status IN ('active', 'paused')`),
	check("freelancers_paused_by_check", sql`paused_by IN ('freelancer', 'admin')`),
	check("freelancers_pause_reason_check", sql`char_length(pause_reason) <= 500`),
	check("freelancers_display_name_check", sql`deleted_at IS NOT NULL OR char_length(btrim(display_name)) BETWEEN 2 AND 80`),
	check("freelancers_pause_check", sql`(status = 'paused') = (paused_by IS NOT NULL)`),
]);

/** A freelancer's service (0223). Sellers see it only once Admin approved it. */
export const freelancerServices = pgTable("freelancer_services", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	title: text().notNull(),
	/** A key of `talent_categories` */
	category: text().notNull(),
	description: text().notNull(),
	coverPath: text("cover_path"),
	galleryPaths: text("gallery_paths").array().default([]).notNull(),
	priceFrom: numeric("price_from", { precision: 10, scale: 2 }),
	/** EGP | SAR | AED | USD */
	currency: text().default('EGP').notNull(),
	isVisible: boolean("is_visible").default(true).notNull(),
	/** pending | approved | rejected */
	status: text().default('pending').notNull(),
	rejectReason: text("reject_reason"),
	/** Up by one on every change of the reviewed text or pictures. */
	version: integer().default(1).notNull(),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	approvedAt: timestamp("approved_at", { withTimezone: true, mode: 'string' }),
	reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
	/** An edit of an approved service (ServiceContent). It waits while `changesRejectReason` is null. */
	pendingChanges: jsonb("pending_changes"),
	changesSubmittedAt: timestamp("changes_submitted_at", { withTimezone: true, mode: 'string' }),
	changesRejectReason: text("changes_reject_reason"),
	/** approved | rejected | changes_approved | changes_rejected | taken_down: what the email reads */
	lastDecision: text("last_decision"),
	lastDecisionAt: timestamp("last_decision_at", { withTimezone: true, mode: 'string' }),
	/** Ends the public address, so a new title never breaks a link (0227) */
	shortId: text("short_id").default(sql`substr(md5(gen_random_uuid()::text), 1, 10)`).notNull(),
	deliveryDays: integer("delivery_days"),
	/** 0 is none; null is not said */
	revisions: integer(),
	/** Questions and answers, reviewed like the description (0227) */
	faqs: jsonb().$type<{ q: string; a: string }[]>().default([]).notNull(),
	ratingCount: integer("rating_count").default(0).notNull(),
	ratingSum: integer("rating_sum").default(0).notNull(),
	/** What "top rated" sorts by (`ratingScore` in @workspace/lib/freelancers). */
	ratingScore: numeric("rating_score", { precision: 6, scale: 4 }).default('3.5').notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("freelancer_services_short_id_idx").using("btree", table.shortId),
	check("freelancer_services_short_id_check", sql`short_id ~ '^[0-9a-f]{10}$'`),
	check("freelancer_services_delivery_days_check", sql`delivery_days BETWEEN 1 AND 365`),
	check("freelancer_services_revisions_check", sql`revisions BETWEEN 0 AND 50`),
	check("freelancer_services_faqs_check", sql`jsonb_typeof(faqs) = 'array' AND jsonb_array_length(faqs) <= 6`),
	index("freelancer_services_freelancer_idx").using("btree", table.freelancerId),
	index("freelancer_services_top_idx").using("btree", table.ratingScore.desc(), table.ratingCount.desc(), table.approvedAt.desc()).where(sql`status = 'approved' AND is_visible AND deleted_at IS NULL`),
	check("freelancer_services_title_check", sql`char_length(btrim(title)) BETWEEN 5 AND 100`),
	check("freelancer_services_category_check", sql`category ~ '^[a-z][a-z_]{1,39}$'`),
	check("freelancer_services_description_check", sql`char_length(btrim(description)) BETWEEN 30 AND 8000`),
	check("freelancer_services_cover_path_check", sql`char_length(cover_path) <= 200`),
	check("freelancer_services_gallery_check", sql`cardinality(gallery_paths) <= 8`),
	check("freelancer_services_price_check", sql`price_from > 0`),
	check("freelancer_services_currency_check", sql`currency IN ('EGP', 'SAR', 'AED', 'USD')`),
	check("freelancer_services_status_check", sql`status IN ('pending', 'approved', 'rejected')`),
	check("freelancer_services_reject_reason_check", sql`char_length(reject_reason) <= 500`),
	check("freelancer_services_pending_changes_check", sql`jsonb_typeof(pending_changes) = 'object'`),
	check("freelancer_services_changes_reason_check", sql`char_length(changes_reject_reason) <= 500`),
	check("freelancer_services_last_decision_check", sql`last_decision IN ('approved', 'rejected', 'changes_approved', 'changes_rejected', 'taken_down')`),
]);

/**
 * People who hire on Tallaby Talent (0228), beside the freelancer profile if
 * they have one. `user_id` -> auth.users ON DELETE CASCADE, like `freelancers`.
 */
export const talentClients = pgTable("talent_clients", {
	userId: uuid("user_id").primaryKey().notNull(),
	displayName: text("display_name").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, () => [
	check("talent_clients_display_name_check", sql`char_length(btrim(display_name)) BETWEEN 2 AND 60`),
]);

/** A freelancer or a service someone saved (0228): one of the two. `user_id` -> auth.users ON DELETE CASCADE. */
export const talentSaved = pgTable("talent_saved", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	freelancerId: uuid("freelancer_id").references(() => freelancers.userId, { onDelete: "cascade" }),
	serviceId: uuid("service_id").references(() => freelancerServices.id, { onDelete: "cascade" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_saved_user_freelancer_idx").using("btree", table.userId, table.freelancerId).where(sql`freelancer_id IS NOT NULL`),
	uniqueIndex("talent_saved_user_service_idx").using("btree", table.userId, table.serviceId).where(sql`service_id IS NOT NULL`),
	index("talent_saved_freelancer_idx").using("btree", table.freelancerId).where(sql`freelancer_id IS NOT NULL`),
	index("talent_saved_service_idx").using("btree", table.serviceId).where(sql`service_id IS NOT NULL`),
	check("talent_saved_one_target_check", sql`num_nonnulls(freelancer_id, service_id) = 1`),
]);

/**
 * What a client needs done, on talent.tallaby.com (0229). Server-only.
 * `client_id` -> auth.users ON DELETE CASCADE. A trigger refuses a store that
 * isn't the client's. `whatsapp` must never reach a page.
 */
export const talentJobs = pgTable("talent_jobs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** Ends the public address, so a new title never breaks a link. */
	shortId: text("short_id").default(sql`substr(md5(gen_random_uuid()::text), 1, 10)`).notNull(),
	clientId: uuid("client_id").notNull(),
	storeId: uuid("store_id").references(() => stores.id, { onDelete: "set null" }),
	title: text().notNull(),
	description: text().notNull(),
	category: text().notNull().references(() => talentCategories.key, { onDelete: "restrict" }),
	skills: text().array().default([]).notNull(),
	/** open: freelancers name the price. fixed: `budgetMin` only. range: both. */
	budgetType: text("budget_type").notNull(),
	budgetMin: numeric("budget_min", { precision: 10, scale: 2 }),
	budgetMax: numeric("budget_max", { precision: 10, scale: 2 }),
	currency: text().default('EGP').notNull(),
	durationDays: integer("duration_days"),
	experience: text().default('any').notNull(),
	workPlace: text("work_place").default('remote').notNull(),
	city: text().default('').notNull(),
	/** The last day to send a proposal, in Cairo time. */
	applyUntil: date("apply_until").notNull(),
	/** Null: off. */
	whatsapp: text(),
	whatsappOpens: integer("whatsapp_opens").default(0).notNull(),
	status: text().default('draft').notNull(),
	adminReason: text("admin_reason"),
	openedAt: timestamp("opened_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_jobs_short_id_idx").using("btree", table.shortId),
	index("talent_jobs_client_idx").using("btree", table.clientId, table.createdAt.desc()),
	index("talent_jobs_open_idx").using("btree", table.openedAt.desc()).where(sql`status = 'open'`),
	index("talent_jobs_store_idx").using("btree", table.storeId).where(sql`store_id IS NOT NULL`),
	unique("talent_jobs_id_client_key").on(table.id, table.clientId),
	check("talent_jobs_short_id_check", sql`short_id ~ '^[0-9a-f]{10}$'`),
	check("talent_jobs_title_check", sql`char_length(title) BETWEEN 5 AND 100`),
	check("talent_jobs_description_check", sql`char_length(description) BETWEEN 30 AND 5000`),
	check("talent_jobs_skills_check", sql`cardinality(skills) <= 10`),
	check("talent_jobs_budget_type_check", sql`budget_type IN ('open', 'fixed', 'range')`),
	check("talent_jobs_currency_check", sql`currency IN ('EGP', 'SAR', 'AED', 'USD')`),
	check("talent_jobs_duration_check", sql`duration_days BETWEEN 1 AND 365`),
	check("talent_jobs_experience_check", sql`experience IN ('any', 'beginner', 'intermediate', 'expert')`),
	check("talent_jobs_work_place_check", sql`work_place IN ('remote', 'on_site')`),
	check("talent_jobs_city_check", sql`char_length(city) <= 60`),
	check("talent_jobs_whatsapp_check", sql`whatsapp ~ '^\\+[1-9][0-9]{7,14}$'`),
	check("talent_jobs_status_check", sql`status IN ('draft', 'needs_changes', 'in_review', 'open', 'paused', 'in_progress', 'completed', 'closed', 'cancelled', 'removed')`),
	check("talent_jobs_admin_reason_check", sql`char_length(admin_reason) <= 500`),
	check("talent_jobs_budget_check", sql`CASE budget_type WHEN 'open' THEN budget_min IS NULL AND budget_max IS NULL WHEN 'fixed' THEN budget_min IS NOT NULL AND budget_min > 0 AND budget_max IS NULL ELSE budget_min IS NOT NULL AND budget_max IS NOT NULL AND budget_min > 0 AND budget_max > budget_min END`),
]);

/** A freelancer's offer for a job (0229). Server-only. One active one per freelancer and job, one accepted one per job. */
export const talentProposals = pgTable("talent_proposals", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	jobId: uuid("job_id").notNull(),
	clientId: uuid("client_id").notNull(),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	letter: text().notNull(),
	price: numeric({ precision: 10, scale: 2 }).notNull(),
	currency: text().default('EGP').notNull(),
	deliveryDays: integer("delivery_days").notNull(),
	/** [{ title, amount }] */
	milestones: jsonb().default([]).notNull(),
	/** The last day the client can accept it, in Cairo time. */
	validUntil: date("valid_until"),
	/** expired: the job ended without this one. */
	status: text().notNull(),
	adminReason: text("admin_reason"),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'string' }),
	decidedAt: timestamp("decided_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({ columns: [table.jobId, table.clientId], foreignColumns: [talentJobs.id, talentJobs.clientId], name: "talent_proposals_job_fkey" }).onDelete("cascade"),
	uniqueIndex("talent_proposals_one_active_idx").using("btree", table.jobId, table.freelancerId).where(sql`status IN ('needs_changes', 'in_review', 'submitted', 'shortlisted', 'accepted')`),
	uniqueIndex("talent_proposals_one_accepted_idx").using("btree", table.jobId).where(sql`status = 'accepted'`),
	index("talent_proposals_job_idx").using("btree", table.jobId, table.status),
	index("talent_proposals_freelancer_idx").using("btree", table.freelancerId, table.createdAt.desc()),
	check("talent_proposals_letter_check", sql`char_length(letter) BETWEEN 30 AND 3000`),
	check("talent_proposals_price_check", sql`price > 0`),
	check("talent_proposals_currency_check", sql`currency IN ('EGP', 'SAR', 'AED', 'USD')`),
	check("talent_proposals_delivery_check", sql`delivery_days BETWEEN 1 AND 365`),
	check("talent_proposals_milestones_check", sql`jsonb_typeof(milestones) = 'array' AND jsonb_array_length(milestones) <= 5`),
	check("talent_proposals_status_check", sql`status IN ('needs_changes', 'in_review', 'submitted', 'shortlisted', 'accepted', 'rejected', 'withdrawn', 'expired')`),
	check("talent_proposals_admin_reason_check", sql`char_length(admin_reason) <= 500`),
	check("talent_proposals_not_own_job_check", sql`client_id <> freelancer_id`),
]);

/** A client asked a freelancer to look at a job (0229). Server-only. */
export const talentInvitations = pgTable("talent_invitations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	jobId: uuid("job_id").notNull(),
	clientId: uuid("client_id").notNull(),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({ columns: [table.jobId, table.clientId], foreignColumns: [talentJobs.id, talentJobs.clientId], name: "talent_invitations_job_fkey" }).onDelete("cascade"),
	uniqueIndex("talent_invitations_once_idx").using("btree", table.jobId, table.freelancerId),
	index("talent_invitations_freelancer_idx").using("btree", table.freelancerId, table.createdAt.desc()),
	check("talent_invitations_not_yourself_check", sql`client_id <> freelancer_id`),
]);

/**
 * What the automatic check refused, the reviews people asked for and the
 * sending pauses (0229). Server-only. `user_id` -> auth.users ON DELETE CASCADE.
 */
export const talentBlockedTexts = pgTable("talent_blocked_texts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	jobId: uuid("job_id").references(() => talentJobs.id, { onDelete: "cascade" }),
	proposalId: uuid("proposal_id").references(() => talentProposals.id, { onDelete: "cascade" }),
	field: text().notNull(),
	kind: text().notNull(),
	match: text().notNull(),
	reviewRequestedAt: timestamp("review_requested_at", { withTimezone: true, mode: 'string' }),
	/** replaced: the person sent another text instead. */
	decision: text(),
	decidedAt: timestamp("decided_at", { withTimezone: true, mode: 'string' }),
	/** Set on the refusal that reached the daily limit. */
	pausesUntil: timestamp("pauses_until", { withTimezone: true, mode: 'string' }),
	liftedAt: timestamp("lifted_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("talent_blocked_texts_user_idx").using("btree", table.userId, table.createdAt.desc()),
	index("talent_blocked_texts_job_idx").using("btree", table.jobId).where(sql`job_id IS NOT NULL`),
	index("talent_blocked_texts_proposal_idx").using("btree", table.proposalId).where(sql`proposal_id IS NOT NULL`),
	index("talent_blocked_texts_waiting_idx").using("btree", table.reviewRequestedAt).where(sql`review_requested_at IS NOT NULL AND decision IS NULL`),
	index("talent_blocked_texts_pauses_idx").using("btree", table.pausesUntil).where(sql`pauses_until IS NOT NULL`),
	check("talent_blocked_texts_field_check", sql`char_length(field) <= 40`),
	check("talent_blocked_texts_kind_check", sql`kind IN ('phone', 'email', 'link', 'handle', 'word')`),
	check("talent_blocked_texts_match_check", sql`char_length(match) <= 200`),
	check("talent_blocked_texts_decision_check", sql`decision IN ('allowed', 'refused', 'replaced')`),
	check("talent_blocked_texts_target_check", sql`num_nonnulls(job_id, proposal_id) <= 1`),
]);

/** Talent chat (0230): one conversation per pair of people. The database also has auth.users foreign keys on every person here. */
export const talentConversations = pgTable("talent_conversations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userLow: uuid("user_low").notNull(),
	userHigh: uuid("user_high").notNull(),
	/** The number of its last message. */
	lastSeq: integer("last_seq").default(0).notNull(),
	lastMessageAt: timestamp("last_message_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** Admin stopped it. */
	closedAt: timestamp("closed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_conversations_pair_idx").using("btree", table.userLow, table.userHigh),
	index("talent_conversations_high_idx").using("btree", table.userHigh),
	check("talent_conversations_pair_check", sql`user_low < user_high`),
]);

/** The two people of a conversation (0230). */
export const talentConversationMembers = pgTable("talent_conversation_members", {
	conversationId: uuid("conversation_id").notNull().references(() => talentConversations.id, { onDelete: "cascade" }),
	userId: uuid("user_id").notNull(),
	/** Which of their names the other person sees. */
	side: text().notNull(),
	readSeq: integer("read_seq").default(0).notNull(),
	/** They stopped the other person from writing. */
	blockedAt: timestamp("blocked_at", { withTimezone: true, mode: 'string' }),
	emailedAt: timestamp("emailed_at", { withTimezone: true, mode: 'string' }),
	emailedSeq: integer("emailed_seq").default(0).notNull(),
}, (table) => [
	primaryKey({ columns: [table.conversationId, table.userId], name: "talent_conversation_members_pkey" }),
	index("talent_conversation_members_user_idx").using("btree", table.userId),
	check("talent_conversation_members_side_check", sql`side IN ('work', 'hire')`),
]);

/** Chat messages (0230). The page makes the id, so a retry never sends twice. */
export const talentMessages = pgTable("talent_messages", {
	id: uuid().primaryKey().notNull(),
	conversationId: uuid("conversation_id").notNull().references(() => talentConversations.id, { onDelete: "cascade" }),
	senderId: uuid("sender_id").notNull(),
	seq: integer().notNull(),
	body: text().notNull(),
	jobId: uuid("job_id").references(() => talentJobs.id, { onDelete: "set null" }),
	serviceId: uuid("service_id").references(() => freelancerServices.id, { onDelete: "set null" }),
	proposalId: uuid("proposal_id").references(() => talentProposals.id, { onDelete: "set null" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_messages_seq_idx").using("btree", table.conversationId, table.seq),
	index("talent_messages_sender_idx").using("btree", table.senderId, table.createdAt.desc()),
	index("talent_messages_job_idx").using("btree", table.jobId).where(sql`job_id IS NOT NULL`),
	index("talent_messages_service_idx").using("btree", table.serviceId).where(sql`service_id IS NOT NULL`),
	index("talent_messages_proposal_idx").using("btree", table.proposalId).where(sql`proposal_id IS NOT NULL`),
	check("talent_messages_body_check", sql`char_length(body) <= 3000`),
	check("talent_messages_about_check", sql`num_nonnulls(job_id, service_id, proposal_id) <= 1`),
]);

/** Files in a message, a job or a proposal (0230). The bytes are in the private bucket `talent-files`. */
export const talentFiles = pgTable("talent_files", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	ownerId: uuid("owner_id").notNull(),
	path: text().notNull(),
	name: text().notNull(),
	type: text().notNull(),
	size: integer().notNull(),
	/** The server read the stored file and it is what it says. */
	checkedAt: timestamp("checked_at", { withTimezone: true, mode: 'string' }),
	messageId: uuid("message_id").references(() => talentMessages.id, { onDelete: "cascade" }),
	jobId: uuid("job_id").references(() => talentJobs.id, { onDelete: "cascade" }),
	proposalId: uuid("proposal_id").references(() => talentProposals.id, { onDelete: "cascade" }),
	/** Delivered work (0231). */
	projectEventId: uuid("project_event_id").references(() => talentProjectEvents.id, { onDelete: "cascade" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_files_path_idx").using("btree", table.path),
	index("talent_files_owner_idx").using("btree", table.ownerId),
	index("talent_files_message_idx").using("btree", table.messageId).where(sql`message_id IS NOT NULL`),
	index("talent_files_job_idx").using("btree", table.jobId).where(sql`job_id IS NOT NULL`),
	index("talent_files_proposal_idx").using("btree", table.proposalId).where(sql`proposal_id IS NOT NULL`),
	index("talent_files_loose_idx").using("btree", table.createdAt).where(sql`message_id IS NULL AND job_id IS NULL AND proposal_id IS NULL AND project_event_id IS NULL`),
	index("talent_files_project_event_idx").using("btree", table.projectEventId).where(sql`project_event_id IS NOT NULL`),
	check("talent_files_name_check", sql`char_length(name) BETWEEN 1 AND 120`),
	check("talent_files_type_check", sql`type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')`),
	check("talent_files_size_check", sql`size BETWEEN 1 AND 10485760`),
	check("talent_files_place_check", sql`num_nonnulls(message_id, job_id, proposal_id, project_event_id) <= 1`),
	check("talent_files_checked_check", sql`checked_at IS NOT NULL OR num_nonnulls(message_id, job_id, proposal_id, project_event_id) = 0`),
]);

/** A client asks for a service (0231): the card of one chat message, which holds the text and files. */
export const talentServiceRequests = pgTable("talent_service_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	messageId: uuid("message_id").notNull().references(() => talentMessages.id, { onDelete: "cascade" }),
	clientId: uuid("client_id").notNull(),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	serviceId: uuid("service_id").notNull().references(() => freelancerServices.id, { onDelete: "cascade" }),
	budget: numeric({ precision: 10, scale: 2 }),
	currency: text().default('EGP').notNull(),
	/** open | accepted (a quote that answers it was) | declined | cancelled */
	status: text().default('open').notNull(),
	decidedAt: timestamp("decided_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_service_requests_message_idx").using("btree", table.messageId),
	uniqueIndex("talent_service_requests_open_idx").using("btree", table.clientId, table.serviceId).where(sql`status = 'open'`),
	index("talent_service_requests_freelancer_idx").using("btree", table.freelancerId, table.createdAt.desc()),
	index("talent_service_requests_service_idx").using("btree", table.serviceId),
	check("talent_service_requests_budget_check", sql`budget > 0`),
	check("talent_service_requests_currency_check", sql`currency IN ('EGP', 'SAR', 'AED', 'USD')`),
	check("talent_service_requests_status_check", sql`status IN ('open', 'accepted', 'declined', 'cancelled')`),
	check("talent_service_requests_not_yourself_check", sql`client_id <> freelancer_id`),
]);

/** A price from a freelancer in a conversation (0231): the card of one message, which says what is included. */
export const talentQuotes = pgTable("talent_quotes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	messageId: uuid("message_id").notNull().references(() => talentMessages.id, { onDelete: "cascade" }),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	clientId: uuid("client_id").notNull(),
	/** The request it answers */
	requestId: uuid("request_id").references(() => talentServiceRequests.id, { onDelete: "set null" }),
	title: text().notNull(),
	price: numeric({ precision: 10, scale: 2 }).notNull(),
	currency: text().default('EGP').notNull(),
	deliveryDays: integer("delivery_days").notNull(),
	validUntil: date("valid_until", { mode: 'string' }),
	/** sent | accepted | declined | withdrawn */
	status: text().default('sent').notNull(),
	decidedAt: timestamp("decided_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_quotes_message_idx").using("btree", table.messageId),
	uniqueIndex("talent_quotes_request_idx").using("btree", table.requestId).where(sql`status IN ('sent', 'accepted')`),
	index("talent_quotes_freelancer_idx").using("btree", table.freelancerId),
	index("talent_quotes_client_idx").using("btree", table.clientId),
	check("talent_quotes_title_check", sql`char_length(title) BETWEEN 5 AND 100`),
	check("talent_quotes_price_check", sql`price > 0`),
	check("talent_quotes_currency_check", sql`currency IN ('EGP', 'SAR', 'AED', 'USD')`),
	check("talent_quotes_delivery_check", sql`delivery_days BETWEEN 1 AND 365`),
	check("talent_quotes_status_check", sql`status IN ('sent', 'accepted', 'declined', 'withdrawn')`),
	check("talent_quotes_not_yourself_check", sql`client_id <> freelancer_id`),
]);

/** Work two people agreed on (0231). Tallaby takes no payment, so nothing here says "paid". */
export const talentProjects = pgTable("talent_projects", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	clientId: uuid("client_id").notNull(),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	/** What was accepted: one of the two */
	proposalId: uuid("proposal_id").references(() => talentProposals.id, { onDelete: "set null" }),
	quoteId: uuid("quote_id").references(() => talentQuotes.id, { onDelete: "set null" }),
	jobId: uuid("job_id").references(() => talentJobs.id, { onDelete: "set null" }),
	serviceId: uuid("service_id").references(() => freelancerServices.id, { onDelete: "set null" }),
	title: text().notNull(),
	description: text().notNull(),
	price: numeric({ precision: 10, scale: 2 }).notNull(),
	currency: text().notNull(),
	dueOn: date("due_on", { mode: 'string' }).notNull(),
	/** pending | in_progress | delivered | revision_requested | completed | cancelled */
	status: text().default('pending').notNull(),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_projects_proposal_idx").using("btree", table.proposalId),
	uniqueIndex("talent_projects_quote_idx").using("btree", table.quoteId),
	index("talent_projects_client_idx").using("btree", table.clientId, table.updatedAt.desc()),
	index("talent_projects_freelancer_idx").using("btree", table.freelancerId, table.updatedAt.desc()),
	index("talent_projects_job_idx").using("btree", table.jobId).where(sql`job_id IS NOT NULL`),
	index("talent_projects_service_idx").using("btree", table.serviceId).where(sql`service_id IS NOT NULL`),
	check("talent_projects_title_check", sql`char_length(title) BETWEEN 1 AND 100`),
	check("talent_projects_description_check", sql`char_length(description) <= 5000`),
	check("talent_projects_price_check", sql`price > 0`),
	check("talent_projects_currency_check", sql`currency IN ('EGP', 'SAR', 'AED', 'USD')`),
	check("talent_projects_status_check", sql`status IN ('pending', 'in_progress', 'delivered', 'revision_requested', 'completed', 'cancelled')`),
	check("talent_projects_source_check", sql`num_nonnulls(proposal_id, quote_id) <= 1`),
	check("talent_projects_not_yourself_check", sql`client_id <> freelancer_id`),
]);

/** What happened in a project, and who did it (0231). */
export const talentProjectEvents = pgTable("talent_project_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	projectId: uuid("project_id").notNull().references(() => talentProjects.id, { onDelete: "cascade" }),
	/** work | hire */
	side: text().notNull(),
	/** created | started | delivered | revision_requested | completed | cancelled */
	kind: text().notNull(),
	note: text().default('').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("talent_project_events_project_idx").using("btree", table.projectId, table.createdAt),
	check("talent_project_events_side_check", sql`side IN ('work', 'hire')`),
	check("talent_project_events_kind_check", sql`kind IN ('created', 'started', 'delivered', 'revision_requested', 'completed', 'cancelled')`),
	check("talent_project_events_note_check", sql`char_length(note) <= 3000`),
]);

/** Reported conversations (0230): the only way Admin gets to read one. */
export const talentChatReports = pgTable("talent_chat_reports", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	conversationId: uuid("conversation_id").notNull().references(() => talentConversations.id, { onDelete: "cascade" }),
	reporterId: uuid("reporter_id").notNull(),
	reason: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
	resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "set null" }),
}, (table) => [
	uniqueIndex("talent_chat_reports_open_idx").using("btree", table.conversationId, table.reporterId).where(sql`resolved_at IS NULL`),
	index("talent_chat_reports_created_idx").using("btree", table.createdAt.desc()),
	check("talent_chat_reports_reason_check", sql`char_length(reason) BETWEEN 3 AND 500`),
]);

/** The bell on talent.tallaby.com (0230). */
export const talentNotifications = pgTable("talent_notifications", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	type: text().notNull(),
	data: jsonb().default({}).notNull(),
	/** One per event, so a retry never rings twice. */
	dedupeKey: text("dedupe_key").notNull(),
	readAt: timestamp("read_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("talent_notifications_dedupe_idx").using("btree", table.dedupeKey),
	index("talent_notifications_user_idx").using("btree", table.userId, table.createdAt.desc()),
	index("talent_notifications_unread_idx").using("btree", table.userId).where(sql`read_at IS NULL`),
	check("talent_notifications_type_check", sql`char_length(type) BETWEEN 3 AND 40`),
	check("talent_notifications_data_check", sql`jsonb_typeof(data) = 'object'`),
]);

/** Someone without a row has every default (0230). */
export const talentPreferences = pgTable("talent_preferences", {
	userId: uuid("user_id").primaryKey().notNull(),
	messageEmails: boolean("message_emails").default(true).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

/** A freelancer's past work (0223). Live at once; Admin can hide one. */
export const freelancerPortfolioItems = pgTable("freelancer_portfolio_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	title: text().notNull(),
	link: text(),
	description: text().default('').notNull(),
	coverPath: text("cover_path").notNull(),
	imagePaths: text("image_paths").array().default([]).notNull(),
	position: integer().default(0).notNull(),
	hiddenAt: timestamp("hidden_at", { withTimezone: true, mode: 'string' }),
	hiddenBy: uuid("hidden_by").references(() => users.id, { onDelete: "set null" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("freelancer_portfolio_items_freelancer_idx").using("btree", table.freelancerId, table.position),
	check("freelancer_portfolio_title_check", sql`char_length(btrim(title)) BETWEEN 2 AND 100`),
	check("freelancer_portfolio_link_check", sql`link ~ '^https://' AND char_length(link) <= 1000`),
	check("freelancer_portfolio_description_check", sql`char_length(description) <= 2000`),
	check("freelancer_portfolio_cover_path_check", sql`char_length(cover_path) <= 200`),
	check("freelancer_portfolio_images_check", sql`cardinality(image_paths) <= 8`),
]);

/**
 * Who saw or contacted what (0223): one row per seller, per thing, per Cairo
 * day. It feeds the analytics and proves a contact before a rating, so rows
 * are never pruned. `sellerId` is null once the seller account is purged.
 */
export const freelancerEvents = pgTable("freelancer_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	serviceId: uuid("service_id").references(() => freelancerServices.id, { onDelete: "cascade" }),
	sellerId: uuid("seller_id").references(() => sellers.id, { onDelete: "set null" }),
	/** view | contact */
	kind: text().notNull(),
	/** null for a view; whatsapp | phone | telegram | email for a contact */
	channel: text(),
	day: date().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("freelancer_events_once_a_day_idx").using("btree", table.sellerId, table.freelancerId, sql`coalesce(service_id, '00000000-0000-0000-0000-000000000000'::uuid)`, table.kind, sql`coalesce(channel, '')`, table.day),
	index("freelancer_events_freelancer_day_idx").using("btree", table.freelancerId, table.day),
	index("freelancer_events_service_idx").using("btree", table.serviceId),
	check("freelancer_events_kind_check", sql`(kind = 'view' AND channel IS NULL) OR (kind = 'contact' AND channel IS NOT NULL AND channel IN ('whatsapp', 'phone', 'telegram', 'email'))`),
]);

/** A seller's rating of a service (0223), one per seller. The service row keeps the count, sum and score. */
export const freelancerRatings = pgTable("freelancer_ratings", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	/** Null for a project that came from a job (0231) */
	serviceId: uuid("service_id").references(() => freelancerServices.id, { onDelete: "cascade" }),
	/** The completed project it is about, and its client (0231) */
	projectId: uuid("project_id").references(() => talentProjects.id, { onDelete: "set null" }),
	clientId: uuid("client_id"),
	sellerId: uuid("seller_id").references(() => sellers.id, { onDelete: "set null" }),
	storeId: uuid("store_id").references(() => stores.id, { onDelete: "set null" }),
	stars: integer().notNull(),
	comment: text(),
	hiddenAt: timestamp("hidden_at", { withTimezone: true, mode: 'string' }),
	hiddenBy: uuid("hidden_by").references(() => users.id, { onDelete: "set null" }),
	hiddenReason: text("hidden_reason"),
	/** The freelancer's answer, and their report of the review (0231) */
	reply: text(),
	repliedAt: timestamp("replied_at", { withTimezone: true, mode: 'string' }),
	reportedAt: timestamp("reported_at", { withTimezone: true, mode: 'string' }),
	reportReason: text("report_reason"),
	reportResolvedAt: timestamp("report_resolved_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("freelancer_ratings_project_idx").using("btree", table.projectId),
	index("freelancer_ratings_freelancer_idx").using("btree", table.freelancerId, table.createdAt.desc()),
	index("freelancer_ratings_client_idx").using("btree", table.clientId).where(sql`client_id IS NOT NULL`),
	index("freelancer_ratings_reported_idx").using("btree", table.reportedAt).where(sql`reported_at IS NOT NULL AND report_resolved_at IS NULL`),
	check("freelancer_ratings_reply_check", sql`char_length(reply) BETWEEN 1 AND 500`),
	check("freelancer_ratings_report_reason_check", sql`char_length(report_reason) BETWEEN 3 AND 500`),
	uniqueIndex("freelancer_ratings_one_per_seller_idx").using("btree", table.serviceId, table.sellerId),
	index("freelancer_ratings_seller_idx").using("btree", table.sellerId),
	index("freelancer_ratings_created_idx").using("btree", table.createdAt.desc()),
	check("freelancer_ratings_stars_check", sql`stars BETWEEN 1 AND 5`),
	check("freelancer_ratings_comment_check", sql`char_length(comment) <= 500`),
	check("freelancer_ratings_hidden_reason_check", sql`char_length(hidden_reason) <= 500`),
]);

/** A seller's report of a freelancer (0223); one open report per seller x freelancer. */
export const freelancerReports = pgTable("freelancer_reports", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	freelancerId: uuid("freelancer_id").notNull().references(() => freelancers.userId, { onDelete: "cascade" }),
	serviceId: uuid("service_id").references(() => freelancerServices.id, { onDelete: "set null" }),
	reason: text().notNull(),
	/** open | resolved */
	status: text().default('open').notNull(),
	resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "set null" }),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("freelancer_reports_one_open_idx").using("btree", table.sellerId, table.freelancerId).where(sql`status = 'open'`),
	index("freelancer_reports_status_created_idx").using("btree", table.status, table.createdAt.desc()),
	index("freelancer_reports_freelancer_idx").using("btree", table.freelancerId),
	check("freelancer_reports_reason_check", sql`char_length(btrim(reason)) BETWEEN 1 AND 500`),
	check("freelancer_reports_status_check", sql`status IN ('open', 'resolved')`),
]);

export const storeAppInstalls = pgTable("store_app_installs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
	appKey: text("app_key").notNull(),
	/** free | one_time | monthly | per_order | usage */
	pricingModel: text("pricing_model").notNull(),
	priceUsdCents: integer("price_usd_cents").default(0).notNull(),
	/** The EGP price in piastres (0217); NULL until billing_switch_to_egp backfills it or new code sets it. Free: 0 or NULL; paid: above 0. */
	pricePiastres: integer("price_piastres"),
	/** Usage apps only: action | minute | hour | day */
	usageUnit: text("usage_unit"),
	/** Monthly apps only: the paid period. */
	currentPeriodStart: timestamp("current_period_start", { withTimezone: true, mode: 'string' }),
	currentPeriodEnd: timestamp("current_period_end", { withTimezone: true, mode: 'string' }),
	cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false).notNull(),
	/** Set when the wallet couldn't pay; the app is removed once this has passed. */
	graceUntil: timestamp("grace_until", { withTimezone: true, mode: 'string' }),
	installedBy: uuid("installed_by").references(() => users.id, { onDelete: "set null" }),
	installedAt: timestamp("installed_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	uninstalledAt: timestamp("uninstalled_at", { withTimezone: true, mode: 'string' }),
	/** seller | payment_failed | retired */
	uninstallReason: text("uninstall_reason"),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_app_installs_live_once").using("btree", table.storeId, table.appKey).where(sql`uninstalled_at IS NULL`),
	index("store_app_installs_seller_idx").using("btree", table.sellerId),
	index("store_app_installs_renewal_idx").using("btree", table.currentPeriodEnd).where(sql`uninstalled_at IS NULL AND pricing_model = 'monthly'`),
	index("store_app_installs_grace_idx").using("btree", table.graceUntil).where(sql`uninstalled_at IS NULL AND grace_until IS NOT NULL`),
	check("store_app_installs_pricing_model_check", sql`pricing_model IN ('free', 'one_time', 'monthly', 'per_order', 'usage')`),
	check("store_app_installs_usage_unit_check", sql`usage_unit IS NULL OR usage_unit IN ('action', 'message', 'minute', 'hour', 'day')`),
	check("store_app_installs_uninstall_reason_check", sql`uninstall_reason IS NULL OR uninstall_reason IN ('seller', 'payment_failed', 'retired')`),
	check("store_app_installs_price_check", sql`(pricing_model = 'free' AND price_usd_cents = 0) OR (pricing_model <> 'free' AND price_usd_cents > 0)`),
	check("store_app_installs_price_piastres_check", sql`price_piastres IS NULL OR (pricing_model = 'free' AND price_piastres = 0) OR (pricing_model <> 'free' AND price_piastres > 0)`),
	check("store_app_installs_usage_unit_pair_check", sql`(pricing_model = 'usage') = (usage_unit IS NOT NULL)`),
	check("store_app_installs_period_check", sql`pricing_model <> 'monthly' OR (current_period_start IS NOT NULL AND current_period_end IS NOT NULL)`),
]);

/**
 * Size Chart app (0169, ROADMAP.md F-92): a store's size charts. `definition`
 * is `sizeChartDefinitionSchema` (packages/lib/src/size-charts). Server-only: RLS on, no policies.
 */
export const storeSizeCharts = pgTable("store_size_charts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
	/** {"ar": "...", "en": "..."} */
	name: jsonb().notNull(),
	definition: jsonb().notNull(),
	position: integer().default(0).notNull(),
	createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_size_charts_store_idx").using("btree", table.storeId, table.position),
	index("store_size_charts_seller_idx").using("btree", table.sellerId),
	unique("store_size_charts_id_store_key").on(table.id, table.storeId),
	check("store_size_charts_name_check", sql`jsonb_typeof(name) = 'object' AND octet_length(name::text) <= 1024`),
	check("store_size_charts_definition_check", sql`jsonb_typeof(definition) = 'object' AND octet_length(definition::text) <= 65536`),
]);

/** What a size chart is applied to (0169): one product or one store category per row; a product's own row beats its category's. */
export const storeSizeChartTargets = pgTable("store_size_chart_targets", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	chartId: uuid("chart_id").notNull(),
	storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	productId: uuid("product_id").references(() => products.id, { onDelete: "cascade" }),
	categoryId: uuid("category_id").references(() => sellerProductCategories.id, { onDelete: "cascade" }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({ columns: [table.chartId, table.storeId], foreignColumns: [storeSizeCharts.id, storeSizeCharts.storeId], name: "store_size_chart_targets_chart_fkey" }).onDelete("cascade"),
	uniqueIndex("store_size_chart_targets_product_key").using("btree", table.storeId, table.productId).where(sql`product_id IS NOT NULL`),
	uniqueIndex("store_size_chart_targets_category_key").using("btree", table.storeId, table.categoryId).where(sql`category_id IS NOT NULL`),
	index("store_size_chart_targets_chart_idx").using("btree", table.chartId),
	index("store_size_chart_targets_product_idx").using("btree", table.productId).where(sql`product_id IS NOT NULL`),
	index("store_size_chart_targets_category_idx").using("btree", table.categoryId).where(sql`category_id IS NOT NULL`),
	index("store_size_chart_targets_seller_idx").using("btree", table.sellerId),
	check("store_size_chart_targets_one_check", sql`num_nonnulls(product_id, category_id) = 1`),
]);

/**
 * What the seller (or an admin for the store) typed for an AI product fill
 * (0181): text and file counts only, never the files. `productId` is set when
 * the product is saved. Server-only: RLS on, no policies.
 * packages/lib/src/products/ai-prompts.server.ts.
 */
export const productAiPrompts = pgTable("product_ai_prompts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
	productId: uuid("product_id").references(() => products.id, { onDelete: "cascade" }),
	mode: text().notNull(),
	source: text().default('seller').notNull(),
	adminId: uuid("admin_id").references(() => users.id, { onDelete: "set null" }),
	promptText: text("prompt_text").notNull(),
	imageCount: integer("image_count").default(0).notNull(),
	hasPdf: boolean("has_pdf").default(false).notNull(),
	cached: boolean().default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	linkedAt: timestamp("linked_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("product_ai_prompts_unlinked_idx").using("btree", table.sellerId, table.storeId, table.createdAt.desc()).where(sql`product_id IS NULL`),
	index("product_ai_prompts_product_idx").using("btree", table.productId, table.createdAt).where(sql`product_id IS NOT NULL`),
	index("product_ai_prompts_store_idx").using("btree", table.storeId),
	check("product_ai_prompts_mode_check", sql`mode IN ('add', 'edit')`),
	check("product_ai_prompts_source_check", sql`source IN ('seller', 'admin')`),
	check("product_ai_prompts_text_check", sql`char_length(prompt_text) <= 1500`),
	check("product_ai_prompts_image_count_check", sql`image_count >= 0`),
]);

/**
 * Store setup reminder emails (0170, ROADMAP.md F-94): one row per (seller,
 * kind), claimed before sending; `opt_out` stops later reminders. Server-only:
 * RLS on, no policies. Rules in packages/lib/src/sellers/setup-reminders.lib.ts.
 */
export const sellerSetupReminders = pgTable("seller_setup_reminders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	/** 'day1' | 'day7' | 'opt_out' */
	kind: text().notNull(),
	/** 'sending' | 'sent' | 'failed' | 'opted_out' */
	status: text().default('sending').notNull(),
	attempts: smallint().default(1).notNull(),
	/** Opt-out link token (random hex); null on opt_out rows. */
	token: text(),
	resendId: text("resend_id"),
	error: text(),
	claimedAt: timestamp("claimed_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("seller_setup_reminders_seller_kind_key").on(table.sellerId, table.kind),
	uniqueIndex("seller_setup_reminders_token_key").using("btree", table.token).where(sql`token IS NOT NULL`),
	index("seller_setup_reminders_claimed_idx").using("btree", table.claimedAt).where(sql`kind <> 'opt_out'`),
	check("seller_setup_reminders_kind_check", sql`kind IN ('day1', 'day7', 'opt_out')`),
	check("seller_setup_reminders_status_check", sql`status IN ('sending', 'sent', 'failed', 'opted_out')`),
	check("seller_setup_reminders_attempts_check", sql`attempts BETWEEN 0 AND 100`),
	check("seller_setup_reminders_token_check", sql`token IS NULL OR token ~ '^[0-9a-f]{32,128}$'`),
	check("seller_setup_reminders_error_check", sql`error IS NULL OR char_length(error) <= 500`),
]);

/**
 * Seller email opt-outs (0183, ROADMAP.md F-113): one row per (seller, kind)
 * turned off with the email's one-click link. Server-only: RLS on, no policies.
 * Rules in packages/lib/src/emails/seller-insights.lib.ts.
 */
export const sellerEmailOptOuts = pgTable("seller_email_opt_outs", {
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	/** 'weekly_insights' */
	kind: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.sellerId, table.kind], name: "seller_email_opt_outs_pkey" }),
	check("seller_email_opt_outs_kind_check", sql`kind IN ('weekly_insights')`),
]);

/** Store-wallet top-ups, confirmed only by the provider webhook (0060, P6-09/P6-10). */
/** One AI credit balance per seller account (0137, ROADMAP.md F-57). Server-only: RLS on, no policies. */
export const sellerAiCredits = pgTable("seller_ai_credits", {
	sellerId: uuid("seller_id").primaryKey().notNull().references(() => sellers.id, { onDelete: "cascade" }),
	monthlyRemaining: integer("monthly_remaining").default(0).notNull(),
	monthlyPeriod: text("monthly_period"),
	purchasedRemaining: integer("purchased_remaining").default(0).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

/** AI credit history; the unique claim makes each entry happen once (0137). Server-only. */
export const aiCreditLedger = pgTable("ai_credit_ledger", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
	kind: text().notNull(),
	monthlyDelta: integer("monthly_delta").default(0).notNull(),
	purchasedDelta: integer("purchased_delta").default(0).notNull(),
	feature: text(),
	reference: text().notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("ai_credit_ledger_reference_once").on(table.sellerId, table.kind, table.reference),
	index("ai_credit_ledger_seller_idx").using("btree", table.sellerId, table.createdAt.desc()),
]);

/** Billing settings, one row (0136, ROADMAP.md F-56). Server-only: RLS on, no policies. */
export const billingSettings = pgTable("billing_settings", {
	id: boolean().default(true).primaryKey().notNull(),
	usdLive: boolean("usd_live").default(false).notNull(),
	usdLiveAt: timestamp("usd_live_at", { withTimezone: true, mode: 'string' }),
	conversionRate: numeric("conversion_rate", { precision: 12, scale: 4 }),
	marginBps: integer("margin_bps").default(200).notNull(),
	rateOverride: numeric("rate_override", { precision: 12, scale: 4 }),
	taxEnabled: boolean("tax_enabled").default(false).notNull(),
	taxRateBps: integer("tax_rate_bps").default(1400).notNull(),
	/** Billing is on (0217): what the code reads instead of usd_live, which stays as a legacy column. Backfilled once from usd_live. */
	billingLive: boolean("billing_live").default(false).notNull(),
	/** When billing_switch_to_egp ran (0217); NULL until then. One-way. */
	egpConvertedAt: timestamp("egp_converted_at", { withTimezone: true, mode: 'string' }),
	/** EGP per USD used by that conversion (0217). */
	egpConversionRate: numeric("egp_conversion_rate", { precision: 12, scale: 4 }),
	/** Tallaby Pay fee in basis points (0175, F-100; 300 = 3%, 0–2000). Snapshotted per order. */
	tallabyPayFeeBps: integer("tallaby_pay_fee_bps").default(300).notNull(),
	/** Days after delivery until a Tallaby Pay net becomes available (0175; owner 2026-11-18: 0). */
	tallabyPayHoldDays: integer("tallaby_pay_hold_days").default(0).notNull(),
	/** Minimum Tallaby Pay withdrawal, EGP (0175; owner 2026-11-18: 500). */
	tallabyPayMinPayout: numeric("tallaby_pay_min_payout", { precision: 10, scale: 2 }).default('500').notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedBy: uuid("updated_by"),
}, () => [
	check("billing_settings_tallaby_pay_fee_bps_check", sql`tallaby_pay_fee_bps BETWEEN 0 AND 2000`),
	check("billing_settings_tallaby_pay_hold_days_check", sql`tallaby_pay_hold_days BETWEEN 0 AND 60`),
	check("billing_settings_tallaby_pay_min_payout_check", sql`tallaby_pay_min_payout >= 1`),
]);

/**
 * One-way platform switches (0160, F-87): `stores_catalog_split` and
 * `stores_wallet_split`. Read fresh per request, never cached across requests
 * (packages/lib/src/stores/platform-switches.server.ts). Server-only: RLS on, no policies.
 */
export const platformSwitches = pgTable("platform_switches", {
	key: text().primaryKey().notNull(),
	enabled: boolean().default(false).notNull(),
	changedAt: timestamp("changed_at", { withTimezone: true, mode: 'string' }),
	changedBy: uuid("changed_by"),
});

/**
 * The catalog split map (0160, F-87; plan §2.1.2): old id → the id it has in
 * each store. 'kept' = the store that kept the original row (old_id = new_id),
 * 'copy' = a new row for another store, 'orphan' = kept by the primary store as
 * a draft (prev_status = its status before). Written by 0163 and "Copy to
 * store". Server-only: RLS on, no policies.
 */
export const productStoreSplit = pgTable("product_store_split", {
	entity: text().notNull(),
	oldId: uuid("old_id").notNull(),
	storeId: uuid("store_id").notNull(),
	newId: uuid("new_id").notNull(),
	kind: text().notNull(),
	prevStatus: text("prev_status"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.entity, table.oldId, table.storeId], name: "product_store_split_pkey" }),
	uniqueIndex("product_store_split_new_key").using("btree", table.entity, table.newId),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "product_store_split_store_id_fkey"
		}).onDelete("cascade"),
	check("product_store_split_entity_check", sql`entity IN ('product', 'variant', 'seller_category', 'seller_brand', 'cross_sell', 'quantity_offer', 'coupon', 'review', 'question')`),
	check("product_store_split_kind_check", sql`kind IN ('kept', 'copy', 'orphan')`),
]);

/** Daily EGP-per-USD market rates (0136). Server-only: RLS on, no policies. */
export const exchangeRates = pgTable("exchange_rates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	marketRate: numeric("market_rate", { precision: 12, scale: 4 }).notNull(),
	source: text().notNull(),
	fetchedAt: timestamp("fetched_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("exchange_rates_fetched_idx").using("btree", table.fetchedAt.desc()),
]);

export const sellerWalletTopUps = pgTable("seller_wallet_top_ups", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** The store whose wallet this top-up credits (0160, F-87); NULL until 0161 backfills it. Not read yet. */
	storeId: uuid("store_id"),
	/** The EGP paid. What the wallet receives is credit_amount when set (0136). */
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	creditAmount: numeric("credit_amount", { precision: 10, scale: 2 }),
	creditCurrency: text("credit_currency"),
	exchangeRate: numeric("exchange_rate", { precision: 12, scale: 4 }),
	taxAmount: numeric("tax_amount", { precision: 10, scale: 2 }),
	currency: text().default('EGP').notNull(),
	status: walletTopUpStatus().default('pending').notNull(),
	provider: text().default('kashier').notNull(),
	/** Kashier merchantOrderId "stopup_<uuid>". */
	providerReference: text("provider_reference"),
	providerTransactionId: text("provider_transaction_id"),
	transactionId: uuid("transaction_id"),
	failureReason: text("failure_reason"),
	metadata: jsonb(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("seller_wallet_top_ups_provider_txn").using("btree", table.provider, table.providerTransactionId).where(sql`provider_transaction_id IS NOT NULL`),
	uniqueIndex("seller_wallet_top_ups_provider_ref").using("btree", table.provider, table.providerReference).where(sql`provider_reference IS NOT NULL`),
	index("seller_wallet_top_ups_seller_idx").using("btree", table.sellerId, table.createdAt.desc()),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "seller_wallet_top_ups_seller_id_fkey"
		}).onDelete("cascade"),
	// NO ACTION: a store with top-up history is never hard-deleted on its own (0160).
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "seller_wallet_top_ups_store_id_fkey"
		}),
	foreignKey({
			columns: [table.transactionId],
			foreignColumns: [walletTransactions.id],
			name: "seller_wallet_top_ups_transaction_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "seller_wallet_top_ups_created_by_fkey"
		}).onDelete("set null"),
	check("seller_wallet_top_ups_amount_check", sql`amount > 0`),
	check("seller_wallet_top_ups_currency_check", sql`currency = 'EGP'`),
]);

/**
 * Append-only log of admin overrides on a seller account or store (0063, P9-02):
 * plan, store limit, fee plan, trial, exemption, negative limit, store
 * unpublish/suspend, wallet adjustments. Written in the same transaction as the
 * change. Never holds secrets or payment details.
 */
export const adminAuditLog = pgTable("admin_audit_log", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	actorId: uuid("actor_id"),
	/** Null only for platform-wide actions such as template changes (0069). */
	sellerId: uuid("seller_id"),
	storeId: uuid("store_id"),
	/** What a platform row changed, e.g. 'template' + template id (0069). */
	targetType: text("target_type"),
	targetId: text("target_id"),
	action: text().notNull(),
	before: jsonb().default({}).notNull(),
	after: jsonb().default({}).notNull(),
	reason: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("admin_audit_log_seller_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("admin_audit_log_store_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")).where(sql`store_id IS NOT NULL`),
	index("admin_audit_log_actor_idx").using("btree", table.actorId.asc().nullsLast().op("uuid_ops")).where(sql`actor_id IS NOT NULL`),
	foreignKey({
			columns: [table.actorId],
			foreignColumns: [users.id],
			name: "admin_audit_log_actor_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "admin_audit_log_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "admin_audit_log_store_id_fkey"
		}).onDelete("set null"),
	check("admin_audit_log_action_check", sql`action ~ '^[a-z][a-z_]{2,63}$'`),
	check("admin_audit_log_reason_check", sql`char_length(btrim(reason)) BETWEEN 3 AND 1000`),
	check("admin_audit_log_target_check", sql`seller_id IS NOT NULL OR (store_id IS NULL AND target_type IS NOT NULL AND target_id IS NOT NULL)`),
	check("admin_audit_log_target_type_check", sql`target_type IS NULL OR target_type ~ '^[a-z][a-z_]{2,31}
`),
	index("admin_audit_log_created_idx").using("btree", table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
]);

/** tallaby.com newsletter sign-ups (0072). Server-only: RLS on, no policies. Emails are stored lowercased. */
export const newsletterSubscribers = pgTable("newsletter_subscribers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	email: text().notNull(),
	locale: text().default('ar').notNull(),
	source: text().default('blog').notNull(),
	/** 'subscribed' | 'unsubscribed' */
	status: text().default('subscribed').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	uniqueIndex("newsletter_subscribers_email_key").using("btree", table.email.asc().nullsLast().op("text_ops")),
	index("newsletter_subscribers_created_idx").using("btree", table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	check("newsletter_subscribers_email_check", sql`length(email) BETWEEN 3 AND 200 AND email = lower(email)`),
	check("newsletter_subscribers_locale_check", sql`locale IN ('ar', 'en')`),
	check("newsletter_subscribers_source_check", sql`source ~ '^[a-z][a-z_-]{1,31}$'`),
	check("newsletter_subscribers_status_check", sql`status IN ('subscribed', 'unsubscribed')`),
]);

/**
 * tallaby.com blog posts written in the admin app (0073). Platform content, not
 * a store blog. One row holds both languages; live when status = 'published'
 * and published_at <= now(). Server-only: RLS on, no policies.
 */
export const platformBlogPosts = pgTable("platform_blog_posts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	slug: text().notNull(),
	/** 'guides' | 'growth' | 'stories' | 'payments' | 'product' */
	category: text().default('guides').notNull(),
	titleAr: text("title_ar").default('').notNull(),
	titleEn: text("title_en").default('').notNull(),
	excerptAr: text("excerpt_ar").default('').notNull(),
	excerptEn: text("excerpt_en").default('').notNull(),
	/** Sanitized rich-text HTML (sanitized again on render). */
	bodyAr: text("body_ar").default('').notNull(),
	bodyEn: text("body_en").default('').notNull(),
	/** `platform-blog` bucket path or absolute URL. */
	coverImage: text("cover_image"),
	authorName: text("author_name"),
	tags: text().array().default([]).notNull(),
	readingMinutes: integer("reading_minutes"),
	/** { titleAr, titleEn, descriptionAr, descriptionEn, ogImage, noindex } */
	seo: jsonb().default({}).notNull(),
	/** 'draft' | 'published' */
	status: text().default('draft').notNull(),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("platform_blog_posts_slug_key").using("btree", table.slug.asc().nullsLast().op("text_ops")),
	index("platform_blog_posts_published_idx").using("btree", table.status.asc().nullsLast().op("text_ops"), table.publishedAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "platform_blog_posts_created_by_fkey"
		}).onDelete("set null"),
	check("platform_blog_posts_slug_check", sql`slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 200`),
	check("platform_blog_posts_category_check", sql`category IN ('guides', 'growth', 'stories', 'payments', 'product')`),
	check("platform_blog_posts_status_check", sql`status IN ('draft', 'published')`),
	check("platform_blog_posts_published_check", sql`status = 'draft' OR (published_at IS NOT NULL AND (title_ar <> '' OR title_en <> ''))`),
	check("platform_blog_posts_reading_minutes_check", sql`reading_minutes IS NULL OR reading_minutes BETWEEN 1 AND 600`),
	check("platform_blog_posts_seo_check", sql`jsonb_typeof(seo) = 'object'`),
	pgPolicy("platform_blog_posts: admins manage", { as: "permissive", for: "all", to: ["authenticated"], using: sql`(SELECT public.is_platform_admin())`, withCheck: sql`(SELECT public.is_platform_admin())` }),
]);

export const adminNotifications = pgTable("admin_notifications", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** seller_created | store_created | store_published | top_up_requested | … (full list: ADMIN_NOTIFICATION_TYPES in @workspace/lib/notifications) | tallaby_pay_payout_requested, tallaby_pay_kyc_submitted, tallaby_pay_refund_requested (0176, F-100g; written by triggers) */
	type: text().notNull(),
	data: jsonb().$type<Record<string, unknown>>().default({}).notNull(),
	sellerId: uuid("seller_id"),
	storeId: uuid("store_id"),
	dedupeKey: text("dedupe_key").notNull(),
	readAt: timestamp("read_at", { withTimezone: true, mode: 'string' }),
	readBy: uuid("read_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** Admin push dispatcher claim (0131, F-06e): set once the row was handled (sent, no device, or too old). */
	pushedAt: timestamp("pushed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	unique("admin_notifications_dedupe_key").on(table.dedupeKey),
	index("admin_notifications_created_idx").using("btree", table.createdAt.desc()),
	index("admin_notifications_unread_idx").using("btree", table.createdAt.desc()).where(sql`read_at IS NULL`),
	index("admin_notifications_type_created_idx").using("btree", table.type, table.createdAt.desc()),
	index("admin_notifications_push_pending_idx").using("btree", table.createdAt).where(sql`pushed_at IS NULL`),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "admin_notifications_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "admin_notifications_store_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.readBy],
			foreignColumns: [users.id],
			name: "admin_notifications_read_by_fkey"
		}).onDelete("set null"),
	check("admin_notifications_type_check", sql`type IN ('seller_created', 'store_created', 'store_published', 'top_up_requested', 'feature_request_created', 'product_created', 'first_order_received', 'integration_connected', 'store_unpublished', 'store_deleted', 'referral_payout_requested', 'top_up_paid', 'referral_signup', 'partner_identity_submitted', 'talent_identity_submitted')`),
]);

/**
 * The seller dashboard's header bell (0098). Written by triggers on the source
 * tables, one row per (seller_id, dedupe_key). Server-only (RLS on, no policies).
 */
export const sellerNotifications = pgTable("seller_notifications", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id"),
	/** order_created | top_up_approved | top_up_rejected | question_received | review_received | carrier_shipment_failed | carrier_needs_attention | referral_commission_earned | referral_payout_paid | referral_payout_rejected (0117) | welcome_gift_granted | welcome_gift_expiring | welcome_gift_expired (0119) | low_stock (0125) | admin_message (0131: `data` = { title, body, link? }, sent from Admin) | agent_connected (0133, F-29d) | theme_request_updated (0156, F-77: `data` = { requestId, status, storeId? }) | first_order_top_up (0159, F-84: `data` = { orderId, orderNumber }) | deposit_reported, deposit_paid (0166, F-21: `data` = { orderId, orderNumber }) | top_up_reminder (0172: `data` = {}, the 24-hour top-up reminder) | tallaby_pay_sale_credited, tallaby_pay_earnings_available, tallaby_pay_refunded, tallaby_pay_refund_declined (0176, F-100g: `data` = { saleId, orderId, orderNumber, amount, currency, purpose, storeId }) | tallaby_pay_payout_paid, tallaby_pay_payout_rejected (0176: `data` = { payoutId, amount, currency, storeId }) | tallaby_pay_kyc_verified, tallaby_pay_kyc_rejected (0176: `data` = { storeId? }); rows written by 0176's triggers | whatsapp_order_confirmed, whatsapp_order_cancelled (0180, F-109: the shopper confirmed or cancelled by WhatsApp button) */
	type: text().notNull(),
	data: jsonb().$type<Record<string, unknown>>().default({}).notNull(),
	dedupeKey: text("dedupe_key").notNull(),
	readAt: timestamp("read_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** Push dispatcher claim (0124, F-06): set once the row was handled (sent, skipped or too old). */
	pushedAt: timestamp("pushed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	unique("seller_notifications_dedupe_key").on(table.sellerId, table.dedupeKey),
	index("seller_notifications_seller_created_idx").using("btree", table.sellerId, table.createdAt.desc()),
	index("seller_notifications_seller_unread_idx").using("btree", table.sellerId).where(sql`read_at IS NULL`),
	index("seller_notifications_push_pending_idx").using("btree", table.createdAt).where(sql`pushed_at IS NULL`),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "seller_notifications_seller_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.storeId],
			foreignColumns: [stores.id],
			name: "seller_notifications_store_id_fkey"
		}).onDelete("set null"),
	check("seller_notifications_type_check", sql`type IN ('order_created', 'top_up_approved', 'top_up_rejected', 'question_received', 'review_received', 'carrier_shipment_failed', 'carrier_needs_attention', 'referral_commission_earned', 'referral_payout_paid', 'referral_payout_rejected', 'welcome_gift_granted', 'welcome_gift_expiring', 'welcome_gift_expired', 'low_stock', 'admin_message', 'agent_connected', 'plan_renewed', 'plan_renewal_failed', 'plan_ended', 'app_renewed', 'app_renewal_failed', 'app_ended', 'deposit_reported', 'deposit_paid', 'top_up_reminder', 'whatsapp_order_confirmed', 'whatsapp_order_cancelled', 'supplier_price_low', 'supplier_disconnected')`),
]);

/** A carrier's status history for a shipment (0106). One row per (shipment, state, time). Server-only. */
export const shipmentCarrierEvents = pgTable("shipment_carrier_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	shipmentId: uuid("shipment_id").notNull(),
	carrier: text().notNull(),
	stateCode: smallint("state_code").notNull(),
	stateText: text("state_text"),
	exceptionCode: smallint("exception_code"),
	exceptionReason: text("exception_reason"),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'string' }).notNull(),
	payload: jsonb().$type<Record<string, unknown>>().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("shipment_carrier_events_dedupe_key").on(table.shipmentId, table.stateCode, table.occurredAt),
	index("shipment_carrier_events_shipment_idx").using("btree", table.shipmentId, table.occurredAt.desc()),
	foreignKey({
			columns: [table.shipmentId],
			foreignColumns: [shipments.id],
			name: "shipment_carrier_events_shipment_id_fkey"
		}).onDelete("cascade"),
]);

/** One row per AI model call (0110): daily caps now, credits and cost views later. Server-only. */
export const aiUsageLogs = pgTable("ai_usage_logs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** The seller, or null when the call is for another product's own account (0259). */
	sellerId: uuid("seller_id"),
	/** That account, for example an outside account of Tallaby Chat. Exactly one of the two is set. */
	ownerRef: uuid("owner_ref"),
	feature: text().notNull(),
	model: text().notNull(),
	inputTokens: integer("input_tokens"),
	cachedInputTokens: integer("cached_input_tokens"),
	outputTokens: integer("output_tokens"),
	costMicroUsd: bigint("cost_micro_usd", { mode: "number" }).default(0).notNull(),
	latencyMs: integer("latency_ms"),
	/** ok | error | blocked */
	status: text().notNull(),
	errorCode: text("error_code"),
	/** What the call was for, e.g. the store build id (0157), so spend is summed per build. */
	refId: uuid("ref_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("ai_usage_logs_seller_feature_created_idx").using("btree", table.sellerId, table.feature, table.createdAt.desc()),
	/** The AI daily dollar cap's sum per seller and day (0209, F-142r). */
	index("ai_usage_logs_seller_created_idx").using("btree", table.sellerId, table.createdAt.desc()),
	index("ai_usage_logs_ref_idx").using("btree", table.refId).where(sql`ref_id IS NOT NULL`),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "ai_usage_logs_seller_id_fkey"
		}).onDelete("cascade"),
	check("ai_usage_logs_status_check", sql`status IN ('ok', 'error', 'blocked')`),
	check("ai_usage_logs_owner_check", sql`num_nonnulls(seller_id, owner_ref) = 1`),
	index("ai_usage_logs_owner_created_idx").using("btree", table.ownerRef, table.createdAt.desc()).where(sql`owner_ref IS NOT NULL`),
]);

/**
 * What sellers ask the AI and what it answers (0225, ROADMAP.md F-187), for
 * Admin › AI › Messages. Text only (photos and PDFs are counted), kept 90
 * days. Mate keeps its own log (`mate_questions`). Server-only: RLS on, no policies.
 */
export const aiMessages = pgTable("ai_messages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id"),
	feature: text().notNull(),
	refId: uuid("ref_id"),
	model: text(),
	/** ok | error */
	status: text().default('ok').notNull(),
	errorCode: text("error_code"),
	request: text().notNull(),
	response: text(),
	mediaCount: integer("media_count").default(0).notNull(),
	cached: boolean().default(false).notNull(),
	/** -1, 0 or 1. */
	feedback: smallint().default(0).notNull(),
	feedbackAt: timestamp("feedback_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("ai_messages_created_idx").using("btree", table.createdAt),
	index("ai_messages_seller_created_idx").using("btree", table.sellerId, table.createdAt),
	index("ai_messages_store_idx").using("btree", table.storeId),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "ai_messages_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "ai_messages_store_id_fkey" }).onDelete("set null"),
	check("ai_messages_status_check", sql`status IN ('ok', 'error')`),
	check("ai_messages_feedback_check", sql`feedback IN (-1, 0, 1)`),
	check("ai_messages_media_count_check", sql`media_count >= 0`),
	check("ai_messages_text_length", sql`char_length(request) <= 4000 AND (response IS NULL OR char_length(response) <= 8000)`),
]);

/** 0115: public seller roadmap cards (team items and seller suggestions). Server-only. */
export const featureRequests = pgTable("feature_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** waiting | planned | in_progress | launched */
	status: text().default('waiting').notNull(),
	/** orders | payments | shipping | products | marketing | website | reports | other */
	category: text().notNull(),
	title: text().notNull(),
	description: text().default('').notNull(),
	titleEn: text("title_en"),
	descriptionEn: text("description_en"),
	/** NULL = added by the Tallaby team. */
	sellerId: uuid("seller_id"),
	roadmapRef: text("roadmap_ref"),
	launchedAt: date("launched_at", { mode: 'string' }),
	hiddenAt: timestamp("hidden_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("feature_requests_status_idx").using("btree", table.status, table.createdAt.desc()).where(sql`hidden_at IS NULL`),
	index("feature_requests_seller_created_idx").using("btree", table.sellerId, table.createdAt.desc()).where(sql`seller_id IS NOT NULL`),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "feature_requests_seller_id_fkey"
		}).onDelete("set null"),
	unique("feature_requests_roadmap_ref_key").on(table.roadmapRef),
	check("feature_requests_status_check", sql`status IN ('waiting', 'planned', 'in_progress', 'launched')`),
	check("feature_requests_category_check", sql`category IN ('orders', 'payments', 'shipping', 'products', 'marketing', 'website', 'reports', 'other')`),
	check("feature_requests_title_check", sql`char_length(title) BETWEEN 3 AND 120`),
	check("feature_requests_description_check", sql`char_length(description) <= 2000`),
]);

/** 0115: one roadmap vote per seller per card. Server-only. */
export const featureRequestVotes = pgTable("feature_request_votes", {
	requestId: uuid("request_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.requestId, table.sellerId], name: "feature_request_votes_pkey" }),
	index("feature_request_votes_seller_idx").using("btree", table.sellerId),
	foreignKey({
			columns: [table.requestId],
			foreignColumns: [featureRequests.id],
			name: "feature_request_votes_request_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sellerId],
			foreignColumns: [sellers.id],
			name: "feature_request_votes_seller_id_fkey"
		}).onDelete("cascade"),
]);

/**
 * Affiliate program commissions (0117, F-37): a share of each succeeded store-wallet
 * top-up of a referred seller (kind 'percent', one row per top-up), or since 0168
 * the EGP 100 sign-up bonus (kind 'signup_bonus', one per referred seller). Its own ledger; paid in cash
 * through referral_payouts. Kept when the merchant's account is deleted (0242).
 * Server-only (RLS on, no policies).
 */
export const referralCommissions = pgTable("referral_commissions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** `partners.id`: the referrer's login id, seller or not (0242). */
	referrerSellerId: uuid("referrer_seller_id").notNull(),
	/** NULL once the merchant's account is deleted; `merchantAccountId` keeps the id. */
	referredSellerId: uuid("referred_seller_id"),
	topUpId: uuid("top_up_id"),
	/** The merchant's store name when the commission was earned (0242). */
	merchantName: text("merchant_name"),
	/** The merchant's login id (0242). No foreign key: it outlives the account. */
	merchantAccountId: uuid("merchant_account_id"),
	topUpAmount: numeric("top_up_amount", { precision: 10, scale: 2 }).notNull(),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	/** earned | reversed */
	status: text().default('earned').notNull(),
	/** percent (a share of one top-up) | signup_bonus (EGP 100 once per referred seller, 0168) */
	kind: text().default('percent').notNull(),
	reversedAt: timestamp("reversed_at", { withTimezone: true, mode: 'string' }),
	reversedBy: uuid("reversed_by"),
	reversalReason: text("reversal_reason"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("referral_commissions_top_up_key").on(table.topUpId),
	index("referral_commissions_referrer_idx").using("btree", table.referrerSellerId, table.createdAt.desc()),
	index("referral_commissions_referred_idx").using("btree", table.referredSellerId),
	uniqueIndex("referral_commissions_one_signup_bonus").using("btree", table.referredSellerId).where(sql`kind = 'signup_bonus'`),
	foreignKey({ columns: [table.referrerSellerId], foreignColumns: [partners.id], name: "referral_commissions_referrer_seller_id_partner_fkey" }).onDelete("restrict"),
	foreignKey({ columns: [table.referredSellerId], foreignColumns: [sellers.id], name: "referral_commissions_referred_seller_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.topUpId], foreignColumns: [sellerWalletTopUps.id], name: "referral_commissions_top_up_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.reversedBy], foreignColumns: [users.id], name: "referral_commissions_reversed_by_fkey" }).onDelete("set null"),
	check("referral_commissions_status_check", sql`status IN ('earned', 'reversed')`),
	check("referral_commissions_amount_check", sql`amount >= 0 AND top_up_amount > 0`),
	check("referral_commissions_not_self", sql`referrer_seller_id <> referred_seller_id`),
	check("referral_commissions_reversed_check", sql`status <> 'reversed' OR reversed_at IS NOT NULL`),
	check("referral_commissions_kind_check", sql`kind IN ('percent', 'signup_bonus')`),
]);

/**
 * Missed orders (0120, ROADMAP.md F-03): a store-website checkout that got a
 * shipping address but no order yet. One open lead per (store, phone); an
 * order on the store from the same cart, user or phone converts it (trigger).
 * Server-only (RLS on, no policies).
 */
export const storeCheckoutLeads = pgTable("store_checkout_leads", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	userId: uuid("user_id"),
	cartId: uuid("cart_id"),
	fullName: text("full_name").notNull(),
	/** Normalised 01XXXXXXXXX. */
	phone: text().notNull(),
	/** The account's real email, else the one typed at checkout (F-158). Never the guest placeholder. */
	email: text(),
	governorate: text(),
	city: text(),
	/** CheckoutLeadItem[] snapshot of the cart. */
	items: jsonb().$type<Array<Record<string, unknown>>>().default([]).notNull(),
	subtotal: numeric({ precision: 10, scale: 2 }).default('0').notNull(),
	shipping: numeric({ precision: 10, scale: 2 }),
	total: numeric({ precision: 10, scale: 2 }),
	orderId: uuid("order_id"),
	convertedAt: timestamp("converted_at", { withTimezone: true, mode: 'string' }),
	contactedAt: timestamp("contacted_at", { withTimezone: true, mode: 'string' }),
	contactedBy: uuid("contacted_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_checkout_leads_open_phone_key").using("btree", table.storeId, table.phone).where(sql`order_id IS NULL`),
	index("store_checkout_leads_seller_open_idx").using("btree", table.sellerId, table.updatedAt.desc()).where(sql`order_id IS NULL`),
	index("store_checkout_leads_store_open_idx").using("btree", table.storeId).where(sql`order_id IS NULL`),
	index("store_checkout_leads_created_idx").using("btree", table.createdAt),
	index("store_checkout_leads_cart_idx").using("btree", table.cartId).where(sql`cart_id IS NOT NULL`),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_checkout_leads_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_checkout_leads_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "store_checkout_leads_user_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.cartId], foreignColumns: [carts.id], name: "store_checkout_leads_cart_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.orderId], foreignColumns: [orders.id], name: "store_checkout_leads_order_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.contactedBy], foreignColumns: [users.id], name: "store_checkout_leads_contacted_by_fkey" }).onDelete("set null"),
	check("store_checkout_leads_phone_format", sql`phone ~ '^(01[0125][0-9]{8}|\+[1-9][0-9]{7,14})$'`),
	check("store_checkout_leads_items_array", sql`jsonb_typeof(items) = 'array'`),
	check("store_checkout_leads_amounts", sql`subtotal >= 0 AND (shipping IS NULL OR shipping >= 0) AND (total IS NULL OR total >= 0)`),
]);

/**
 * The EGP 100 welcome gift (0119): one row per seller (the primary key is the
 * one-gift guarantee). The money is two store-wallet `adjustment` entries
 * (claims welcome_gift:<seller> and welcome_gift_expiry:<seller>). Server-only.
 */
export const sellerWelcomeGifts = pgTable("seller_welcome_gifts", {
	sellerId: uuid("seller_id").primaryKey().notNull(),
	storeId: uuid("store_id"),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	/** Debt the gift cleared at grant time, max(0, -balance_before). */
	debtCleared: numeric("debt_cleared", { precision: 10, scale: 2 }).default('0').notNull(),
	grantedAt: timestamp("granted_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	walletEntryId: uuid("wallet_entry_id"),
	remindedAt: timestamp("reminded_at", { withTimezone: true, mode: 'string' }),
	expiredAt: timestamp("expired_at", { withTimezone: true, mode: 'string' }),
	expiredAmount: numeric("expired_amount", { precision: 10, scale: 2 }),
	expiryEntryId: uuid("expiry_entry_id"),
	popupSeenAt: timestamp("popup_seen_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("seller_welcome_gifts_open_idx").using("btree", table.expiresAt).where(sql`expired_at IS NULL`),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "seller_welcome_gifts_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "seller_welcome_gifts_store_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.walletEntryId], foreignColumns: [walletTransactions.id], name: "seller_welcome_gifts_wallet_entry_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.expiryEntryId], foreignColumns: [walletTransactions.id], name: "seller_welcome_gifts_expiry_entry_id_fkey" }).onDelete("set null"),
	check("seller_welcome_gifts_amount_positive", sql`amount > 0`),
	check("seller_welcome_gifts_debt_range", sql`debt_cleared >= 0 AND debt_cleared <= amount`),
	check("seller_welcome_gifts_expiry_after_grant", sql`expires_at > granted_at`),
	check("seller_welcome_gifts_expired_amount", sql`expired_amount IS NULL OR (expired_amount >= 0 AND expired_amount <= amount)`),
]);

/**
 * Affiliate withdrawals (0117, F-37): the referrer asks, an admin pays by hand
 * and records the reference. One requested row per referrer. Server-only.
 */
export const referralPayouts = pgTable("referral_payouts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** `partners.id`: the referrer's login id, seller or not (0242). */
	referrerSellerId: uuid("referrer_seller_id").notNull(),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	/** bank | vodafone_cash */
	method: text().notNull(),
	/** Full PayoutDestination (@workspace/lib/referrals), `{}` once its partner closed the account. Never sent to the client unmasked. */
	destination: jsonb().$type<Record<string, unknown>>().notNull(),
	/** requested | paid | rejected */
	status: text().default('requested').notNull(),
	reference: text(),
	rejectionReason: text("rejection_reason"),
	reviewedBy: uuid("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("referral_payouts_one_open").using("btree", table.referrerSellerId).where(sql`status = 'requested'`),
	index("referral_payouts_referrer_idx").using("btree", table.referrerSellerId, table.createdAt.desc()),
	index("referral_payouts_status_idx").using("btree", table.status, table.createdAt.desc()),
	foreignKey({ columns: [table.referrerSellerId], foreignColumns: [partners.id], name: "referral_payouts_referrer_seller_id_partner_fkey" }).onDelete("restrict"),
	foreignKey({ columns: [table.reviewedBy], foreignColumns: [users.id], name: "referral_payouts_reviewed_by_fkey" }).onDelete("set null"),
	check("referral_payouts_amount_check", sql`amount >= 500`),
	check("referral_payouts_method_check", sql`method IN ('bank', 'vodafone_cash')`),
	check("referral_payouts_status_check", sql`status IN ('requested', 'paid', 'rejected')`),
	check("referral_payouts_paid_check", sql`status <> 'paid' OR (reference IS NOT NULL AND reviewed_at IS NOT NULL)`),
	check("referral_payouts_rejected_check", sql`status <> 'rejected' OR (rejection_reason IS NOT NULL AND reviewed_at IS NOT NULL)`),
]);

/**
 * Tallaby Partners (0242, F-202a): who refers merchants, seller or not. Closed,
 * never deleted: `close_partner_account` clears the personal data and the money
 * rows stay. Server-only (RLS on, no policies).
 */
export const partners = pgTable("partners", {
	/** The login id. No foreign key: the row outlives the login. */
	id: uuid().primaryKey().notNull(),
	name: text().notNull(),
	phone: text(),
	/** ar | en */
	locale: text().default('ar').notNull(),
	/** active | suspended | closed */
	status: text().default('active').notNull(),
	statusReason: text("status_reason"),
	/** The code in tallaby.com/?ref=<code>. A seller's is the same as `sellers.referral_code`. */
	referralCode: text("referral_code").notNull(),
	termsVersion: text("terms_version"),
	/** NULL: a seller who never joined Tallaby Partners, or a closed account. */
	termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true, mode: 'string' }),
	emailMerchants: boolean("email_merchants").default(true).notNull(),
	emailPayouts: boolean("email_payouts").default(true).notNull(),
	/** Full PayoutDestination (@workspace/lib/referrals). Never sent to the client unmasked. */
	payoutDestination: jsonb("payout_destination").$type<Record<string, unknown>>(),
	/** The balance given up each time the account was closed, EGP. */
	forfeited: numeric({ precision: 10, scale: 2 }).default('0').notNull(),
	whatsappPromptSeenAt: timestamp("whatsapp_prompt_seen_at", { withTimezone: true, mode: 'string' }),
	closedAt: timestamp("closed_at", { withTimezone: true, mode: 'string' }),
	reopenedAt: timestamp("reopened_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("partners_referral_code_key").on(table.referralCode),
	check("partners_name_check", sql`char_length(name) BETWEEN 1 AND 100`),
	check("partners_phone_check", sql`phone IS NULL OR char_length(phone) <= 32`),
	check("partners_locale_check", sql`locale IN ('ar', 'en')`),
	check("partners_status_check", sql`status IN ('active', 'suspended', 'closed')`),
	check("partners_status_reason_check", sql`status_reason IS NULL OR char_length(status_reason) <= 500`),
	check("partners_referral_code_format", sql`referral_code ~ '^[A-HJ-NP-Z2-9]{7}$'`),
	check("partners_forfeited_check", sql`forfeited >= 0`),
]);

/**
 * A partner's ID check (0242), one row per partner, deleted when the account
 * closes. The number never leaves the server unmasked, except in Admin.
 */
export const partnerIdentities = pgTable("partner_identities", {
	partnerId: uuid("partner_id").primaryKey().notNull(),
	legalName: text("legal_name").notNull(),
	/** national_id | passport */
	idType: text("id_type").notNull(),
	idNumber: text("id_number").notNull(),
	/** submitted | verified | rejected */
	status: text().default('submitted').notNull(),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	reviewedBy: uuid("reviewed_by"),
	rejectionReason: text("rejection_reason"),
}, (table) => [
	index("partner_identities_submitted_idx").using("btree", table.submittedAt).where(sql`status = 'submitted'`),
	foreignKey({ columns: [table.partnerId], foreignColumns: [partners.id], name: "partner_identities_partner_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.reviewedBy], foreignColumns: [users.id], name: "partner_identities_reviewed_by_fkey" }).onDelete("set null"),
	check("partner_identities_legal_name_check", sql`char_length(legal_name) BETWEEN 2 AND 200`),
	check("partner_identities_id_type_check", sql`id_type IN ('national_id', 'passport')`),
	check("partner_identities_id_number_check", sql`(id_type = 'national_id' AND id_number ~ '^[0-9]{14}$') OR (id_type = 'passport' AND id_number ~ '^[A-Z0-9]{6,20}$')`),
	check("partner_identities_status_check", sql`status IN ('submitted', 'verified', 'rejected')`),
]);

/**
 * ID checks with photos (0268, ROADMAP.md F-217): one row per submission, for
 * Partners, Tallaby Pay and Talent. Server-only: RLS on, no policies. Triggers
 * also copy `partner_identities` and `tallaby_pay_kyc` into it (`legacy`), ring
 * the admin bell and forget a person's checks with their last account.
 */
export const identityChecks = pgTable("identity_checks", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	/** partners | tallaby_pay | talent: where it was sent */
	source: text().notNull(),
	/** national_id | passport | commercial_register */
	idType: text("id_type").notNull(),
	legalName: text("legal_name").notNull(),
	/** Typed by the admin from the photo; a copied row has what the person typed. */
	idNumber: text("id_number"),
	/** In the private `identity-documents` bucket. */
	frontPath: text("front_path"),
	backPath: text("back_path"),
	/** submitted | verified | rejected */
	status: text().default('submitted').notNull(),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	reviewedBy: uuid("reviewed_by"),
	rejectionReason: text("rejection_reason"),
	/** partner | seller: copied from the old table, without photos */
	legacy: text(),
}, (table) => [
	index("identity_checks_user_idx").using("btree", table.userId),
	index("identity_checks_submitted_idx").using("btree", table.submittedAt).where(sql`status = 'submitted'`),
	index("identity_checks_reviewed_idx").using("btree", table.reviewedAt.desc().nullsFirst()).where(sql`status <> 'submitted'`),
	index("identity_checks_number_idx").using("btree", table.idNumber).where(sql`id_number IS NOT NULL`),
	uniqueIndex("identity_checks_legacy_key").using("btree", table.userId, table.legacy).where(sql`legacy IS NOT NULL`),
	uniqueIndex("identity_checks_waiting_key").using("btree", table.userId, sql`(id_type = 'commercial_register')`).where(sql`status = 'submitted' AND legacy IS NULL`),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "identity_checks_user_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.reviewedBy], foreignColumns: [users.id], name: "identity_checks_reviewed_by_fkey" }).onDelete("set null"),
	check("identity_checks_source_check", sql`source IN ('partners', 'tallaby_pay', 'talent')`),
	check("identity_checks_id_type_check", sql`id_type IN ('national_id', 'passport', 'commercial_register')`),
	check("identity_checks_business_check", sql`id_type <> 'commercial_register' OR source = 'tallaby_pay'`),
	check("identity_checks_legal_name_check", sql`char_length(btrim(legal_name)) BETWEEN 2 AND 200`),
	check("identity_checks_id_number_check", sql`CASE id_type WHEN 'national_id' THEN id_number ~ '^[0-9]{14}$' WHEN 'passport' THEN id_number ~ '^[A-Z0-9]{6,20}$' ELSE char_length(btrim(id_number)) BETWEEN 1 AND 40 END`),
	check("identity_checks_paths_check", sql`char_length(front_path) <= 200 AND char_length(back_path) <= 200`),
	check("identity_checks_photos_check", sql`legacy IS NOT NULL OR status = 'rejected' OR (front_path IS NOT NULL AND (id_type <> 'national_id' OR back_path IS NOT NULL))`),
	check("identity_checks_status_check", sql`status IN ('submitted', 'verified', 'rejected')`),
	check("identity_checks_verified_check", sql`status <> 'verified' OR id_number IS NOT NULL`),
	check("identity_checks_rejected_check", sql`status <> 'rejected' OR rejection_reason IS NOT NULL`),
	check("identity_checks_legacy_check", sql`legacy IN ('partner', 'seller')`),
]);

/** The partner's bell (0242), one row per (partner_id, dedupe_key), and when it was emailed. */
export const partnerNotifications = pgTable("partner_notifications", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	partnerId: uuid("partner_id").notNull(),
	storeId: uuid("store_id"),
	/** merchant_signed_up | first_payment | commission_earned | identity_verified | identity_rejected | payout_paid | payout_rejected | trial_ending (0254) | terms_changed (0264) */
	type: text().notNull(),
	data: jsonb().$type<Record<string, unknown>>().default({}).notNull(),
	dedupeKey: text("dedupe_key").notNull(),
	readAt: timestamp("read_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	pushedAt: timestamp("pushed_at", { withTimezone: true, mode: 'string' }),
	emailedAt: timestamp("emailed_at", { withTimezone: true, mode: 'string' }),
	emailAttempts: smallint("email_attempts").default(0).notNull(),
}, (table) => [
	unique("partner_notifications_dedupe_key").on(table.partnerId, table.dedupeKey),
	index("partner_notifications_partner_created_idx").using("btree", table.partnerId, table.createdAt.desc()),
	index("partner_notifications_partner_unread_idx").using("btree", table.partnerId).where(sql`read_at IS NULL`),
	/** The emails `takePartnerMail` can take (0243). The 3 is its MAIL_ATTEMPTS. */
	index("partner_notifications_mail_idx").using("btree", table.createdAt).where(sql`type <> 'commission_earned' AND email_attempts < 3 AND (emailed_at IS NULL OR email_attempts > 0)`),
	foreignKey({ columns: [table.partnerId], foreignColumns: [partners.id], name: "partner_notifications_partner_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "partner_notifications_store_id_fkey" }).onDelete("set null"),
	check("partner_notifications_type_check", sql`type IN ('merchant_signed_up', 'first_payment', 'commission_earned', 'identity_verified', 'identity_rejected', 'payout_paid', 'payout_rejected', 'trial_ending', 'terms_changed')`),
]);

/**
 * Visits a partner's link brought on a Cairo day, by the link's source name ('' = none) (0254).
 * Nothing about a visitor. Server-only: RLS on, no policies.
 */
export const partnerLinkClicks = pgTable("partner_link_clicks", {
	partnerId: uuid("partner_id").notNull(),
	source: text().default('').notNull(),
	day: date().notNull(),
	clicks: integer().default(1).notNull(),
}, (table) => [
	primaryKey({ columns: [table.partnerId, table.source, table.day], name: "partner_link_clicks_pkey" }),
	foreignKey({ columns: [table.partnerId], foreignColumns: [partners.id], name: "partner_link_clicks_partner_id_fkey" }).onDelete("cascade"),
	check("partner_link_clicks_source_check", sql`char_length(source) <= 30`),
	check("partner_link_clicks_clicks_check", sql`clicks > 0`),
]);

/**
 * A partner's own percentage and months, one row per change (0264). A trigger refuses
 * edits and deletes, except with the partner. Who reads which row: `merchantTermsSql`.
 * Server-only: RLS on, no policies.
 */
export const partnerTerms = pgTable("partner_terms", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	partnerId: uuid("partner_id").notNull(),
	percent: smallint().notNull(),
	months: smallint().notNull(),
	/** new (merchants who sign up from now on) | all (current merchants too) */
	appliesTo: text("applies_to").notNull(),
	effectiveFrom: timestamp("effective_from", { withTimezone: true, mode: 'string' }).default(sql`clock_timestamp()`).notNull(),
	/** No foreign key: a deleted admin would edit the row. */
	adminId: uuid("admin_id").notNull(),
	/** For admins only: the partner never reads it. */
	note: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("partner_terms_partner_from_idx").using("btree", table.partnerId, table.effectiveFrom.desc().nullsFirst()),
	foreignKey({ columns: [table.partnerId], foreignColumns: [partners.id], name: "partner_terms_partner_id_fkey" }).onDelete("cascade"),
	check("partner_terms_percent_check", sql`percent BETWEEN 1 AND 100`),
	check("partner_terms_months_check", sql`months BETWEEN 1 AND 120`),
	check("partner_terms_applies_to_check", sql`applies_to IN ('new', 'all')`),
	check("partner_terms_note_check", sql`char_length(note) BETWEEN 3 AND 500`),
]);

/** The codes that confirm closing a partner account (0242), as `sellerAccountDeletionCodes`. */
export const partnerCloseCodes = pgTable("partner_close_codes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	partnerId: uuid("partner_id").notNull(),
	codeHash: text("code_hash").notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	attempts: smallint().default(0).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("partner_close_codes_partner_idx").using("btree", table.partnerId, table.createdAt.desc()),
	foreignKey({ columns: [table.partnerId], foreignColumns: [partners.id], name: "partner_close_codes_partner_id_fkey" }).onDelete("cascade"),
	check("partner_close_codes_attempts_check", sql`attempts BETWEEN 0 AND 100`),
	check("partner_close_codes_hash_length", sql`char_length(code_hash) BETWEEN 1 AND 200`),
]);

/**
 * Store phone blocklist (0118, ROADMAP.md F-02): the store's website checkout
 * refuses orders whose shipping phone is listed. `phone` is `01XXXXXXXXX`
 * (normalizeBlockedPhone). Server-only (RLS on, no policies).
 */
export const storeBlockedPhones = pgTable("store_blocked_phones", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	phone: text().notNull(),
	reason: text(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("store_blocked_phones_store_phone_key").on(table.storeId, table.phone),
	index("store_blocked_phones_store_created_idx").using("btree", table.storeId, table.createdAt.desc()),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_blocked_phones_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.createdBy], foreignColumns: [users.id], name: "store_blocked_phones_created_by_fkey" }).onDelete("set null"),
	check("store_blocked_phones_phone_check", sql`phone ~ '^(01[0-9]{9}|\+[1-9][0-9]{7,14})$'`),
	check("store_blocked_phones_reason_check", sql`reason IS NULL OR char_length(reason) <= 300`),
]);

/**
 * What a seller writes about one of a store's customers (0121, ROADMAP.md
 * F-01c). customer_key is the Customers page key: 'p:<phone>' or 'u:<user id>'.
 * Server-only (RLS on, no policies).
 */
export const storeCustomerNotes = pgTable("store_customer_notes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	customerKey: text("customer_key").notNull(),
	note: text(),
	tags: text().array().default([]).notNull(),
	updatedBy: uuid("updated_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_customer_notes_store_key").using("btree", table.storeId, table.customerKey),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_customer_notes_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.updatedBy], foreignColumns: [users.id], name: "store_customer_notes_updated_by_fkey" }).onDelete("set null"),
	check("store_customer_notes_key_format", sql`customer_key ~ '^p:[0-9]{6,20}$' OR customer_key ~ '^u:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'`),
	check("store_customer_notes_note_length", sql`note IS NULL OR char_length(note) <= 2000`),
	check("store_customer_notes_tags_count", sql`cardinality(tags) <= 10`),
]);

/**
 * A browser/device that turned on seller push alerts (0124, ROADMAP.md F-06).
 * One row per Web Push endpoint. Server-only (RLS on, no policies).
 */
export const sellerPushSubscriptions = pgTable("seller_push_subscriptions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	endpoint: text().notNull(),
	p256dh: text().notNull(),
	auth: text().notNull(),
	userAgent: text("user_agent"),
	/** 'ar' | 'en': the dashboard language when the device subscribed. */
	locale: text().default('ar').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lastSuccessAt: timestamp("last_success_at", { withTimezone: true, mode: 'string' }),
	/** "Android · Chrome", from the user agent on save (0206). Null for older rows. */
	deviceLabel: text("device_label"),
	/** The last time this device saved or re-saved its subscription (0206). */
	lastSeenAt: timestamp("last_seen_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	unique("seller_push_subscriptions_endpoint_key").on(table.endpoint),
	index("seller_push_subscriptions_seller_idx").using("btree", table.sellerId),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "seller_push_subscriptions_seller_id_fkey" }).onDelete("cascade"),
	check("seller_push_subscriptions_endpoint_https", sql`endpoint ~ '^https://' AND char_length(endpoint) <= 1000`),
	check("seller_push_subscriptions_keys_length", sql`char_length(p256dh) <= 200 AND char_length(auth) <= 100`),
	check("seller_push_subscriptions_user_agent_length", sql`user_agent IS NULL OR char_length(user_agent) <= 300`),
	check("seller_push_subscriptions_locale_check", sql`locale IN ('ar', 'en')`),
	check("seller_push_subscriptions_device_label_length", sql`device_label IS NULL OR char_length(device_label) <= 80`),
]);

/** The seller's push alert switches per type (0124, F-06). No row = all on. Server-only. */
export const sellerPushSettings = pgTable("seller_push_settings", {
	sellerId: uuid("seller_id").primaryKey().notNull(),
	newOrder: boolean("new_order").default(true).notNull(),
	orderProblem: boolean("order_problem").default(true).notNull(),
	lowStock: boolean("low_stock").default(true).notNull(),
	/** Wallet, reviews and questions, affiliate and welcome gift alerts (0131, F-06d). */
	account: boolean().default(true).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "seller_push_settings_seller_id_fkey" }).onDelete("cascade"),
]);

/**
 * An admin browser/device that turned on push alerts for the admin bell
 * (0131, F-06e). The dispatcher only sends to users who are still verified,
 * unsuspended admins. Server-only (RLS on, no policies).
 */
export const adminPushSubscriptions = pgTable("admin_push_subscriptions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	endpoint: text().notNull(),
	p256dh: text().notNull(),
	auth: text().notNull(),
	userAgent: text("user_agent"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lastSuccessAt: timestamp("last_success_at", { withTimezone: true, mode: 'string' }),
	/** Topics this device is not alerted about (0267, F-215; AdminNotificationTopic in @workspace/lib/notifications). */
	mutedTopics: text("muted_topics").array().default(sql`'{shoppers}'::text[]`).notNull(),
}, (table) => [
	unique("admin_push_subscriptions_endpoint_key").on(table.endpoint),
	index("admin_push_subscriptions_user_idx").using("btree", table.userId),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "admin_push_subscriptions_user_id_fkey" }).onDelete("cascade"),
	check("admin_push_subscriptions_endpoint_https", sql`endpoint ~ '^https://' AND char_length(endpoint) <= 1000`),
	check("admin_push_subscriptions_keys_length", sql`char_length(p256dh) <= 200 AND char_length(auth) <= 100`),
	check("admin_push_subscriptions_user_agent_length", sql`user_agent IS NULL OR char_length(user_agent) <= 300`),
]);

/**
 * Stock history (0125, ROADMAP.md F-10): one row per change of a product's own
 * stock (`products.quantity`, products without variants) or a tracked variant's
 * stock. Written only by DB triggers; the reason/actor/order come from
 * transaction-local settings (`setStockContext` in @workspace/db/inventory).
 * `variant_id` has no foreign key so the history outlives a removed variant.
 * Server-only (RLS on, no policies).
 */
export const stockMovements = pgTable("stock_movements", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id"),
	productId: uuid("product_id").notNull(),
	variantId: uuid("variant_id"),
	delta: integer().notNull(),
	stockAfter: integer("stock_after").notNull(),
	/** 'order' | 'cancel' | 'return' | 'edit' | 'bulk_edit' | 'import' | 'other' | 'copy' (0160, F-87 catalog split) */
	reason: text().notNull(),
	orderId: uuid("order_id"),
	actorUserId: uuid("actor_user_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("stock_movements_product_created_idx").using("btree", table.productId, table.createdAt.desc()),
	index("stock_movements_seller_created_idx").using("btree", table.sellerId, table.createdAt.desc()),
	index("stock_movements_order_link_idx").using("btree", table.productId, table.createdAt).where(sql`reason = 'order' AND order_id IS NULL`),
	index("stock_movements_order_idx").using("btree", table.orderId).where(sql`order_id IS NOT NULL`),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "stock_movements_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "stock_movements_store_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "stock_movements_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.orderId], foreignColumns: [orders.id], name: "stock_movements_order_id_fkey" }).onDelete("set null"),
	check("stock_movements_reason_check", sql`reason IN ('order', 'cancel', 'return', 'edit', 'bulk_edit', 'import', 'other', 'copy')`),
	check("stock_movements_delta_check", sql`delta <> 0`),
]);

/**
 * Back-in-stock alerts (0126, ROADMAP.md F-23a): a store-website visitor's
 * email for an out-of-stock product (variant_id NULL) or variant. The daily
 * stock-alerts cron claims open rows whose stock is back (notified_at), sends
 * one store-branded email each and clears the claim when a send fails.
 * One open row per store + product + variant + email. Email only for now.
 * Server-only (RLS on, no policies).
 */
export const storeStockSubscriptions = pgTable("store_stock_subscriptions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	productId: uuid("product_id").notNull(),
	variantId: uuid("variant_id"),
	/** Lower-cased. */
	email: text().notNull(),
	/** 'ar' | 'en' */
	locale: text().default('ar').notNull(),
	unsubscribeToken: text("unsubscribe_token").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	notifiedAt: timestamp("notified_at", { withTimezone: true, mode: 'string' }),
	cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	uniqueIndex("store_stock_subscriptions_token_key").using("btree", table.unsubscribeToken),
	uniqueIndex("store_stock_subscriptions_open_key").using("btree", table.storeId, table.productId, sql`coalesce(${table.variantId}, '00000000-0000-0000-0000-000000000000'::uuid)`, table.email).where(sql`notified_at IS NULL AND cancelled_at IS NULL`),
	index("store_stock_subscriptions_open_product_idx").using("btree", table.productId, table.variantId).where(sql`notified_at IS NULL AND cancelled_at IS NULL`),
	index("store_stock_subscriptions_seller_open_idx").using("btree", table.sellerId).where(sql`notified_at IS NULL AND cancelled_at IS NULL`),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_stock_subscriptions_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_stock_subscriptions_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "store_stock_subscriptions_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.variantId], foreignColumns: [productVariants.id], name: "store_stock_subscriptions_variant_id_fkey" }).onDelete("cascade"),
	check("store_stock_subscriptions_locale_check", sql`locale IN ('ar', 'en')`),
	check("store_stock_subscriptions_email_check", sql`char_length(email) BETWEEN 3 AND 254 AND email = lower(email) AND position('@' IN email) > 1`),
	check("store_stock_subscriptions_token_check", sql`char_length(unsubscribe_token) >= 32`),
]);

/**
 * Manual product order inside a seller category (0128, ROADMAP.md F-24d): the
 * store's category pages sort by it by default ("Featured"). Written only by
 * the dashboard action after an ownership check. Server-only (RLS on, no policies).
 */
export const sellerCategoryProductPositions = pgTable("seller_category_product_positions", {
	sellerCategoryId: uuid("seller_category_id").notNull(),
	productId: uuid("product_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	position: integer().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.sellerCategoryId, table.productId], name: "seller_category_product_positions_pkey" }),
	index("seller_category_product_positions_product_idx").using("btree", table.productId),
	index("seller_category_product_positions_seller_idx").using("btree", table.sellerId),
	foreignKey({ columns: [table.sellerCategoryId], foreignColumns: [sellerProductCategories.id], name: "seller_category_product_positions_seller_category_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "seller_category_product_positions_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "seller_category_product_positions_seller_id_fkey" }).onDelete("cascade"),
	check("seller_category_product_positions_position_check", sql`position >= 0`),
]);

/**
 * Store email campaigns (0129, ROADMAP.md F-16a). A seller's email to one
 * audience of their store's customers: subject + plain-text body (tiny
 * markdown subset, never HTML), up to 4 featured products. "Send now"
 * snapshots the recipients and queues it (status 'scheduled'); the
 * email-campaigns cron sends it. Server-only (RLS on, no policies).
 */
export const sellerEmailCredits = pgTable("seller_email_credits", {
	sellerId: uuid("seller_id").primaryKey().notNull().references(() => sellers.id, { onDelete: "cascade" }),
	purchasedRemaining: integer("purchased_remaining").default(0).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, () => [
	check("seller_email_credits_purchased_remaining_check", sql`purchased_remaining >= 0`),
]);

export const storeEmailCampaigns = pgTable("store_email_campaigns", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	subject: text().default('').notNull(),
	body: text().default('').notNull(),
	ctaLabel: text("cta_label"),
	productIds: uuid("product_ids").array().default(sql`'{}'::uuid[]`).notNull(),
	/** The email's blocks and look (0236), @workspace/lib/email-campaigns; null = made before the editor. */
	design: jsonb(),
	/** 'subscribers' | 'buyers' | 'all' | 'inactive' */
	audience: text().default('subscribers').notNull(),
	inactiveDays: integer("inactive_days"),
	/** 'ar' | 'en' */
	locale: text().default('ar').notNull(),
	/** 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled' */
	status: text().default('draft').notNull(),
	scheduledAt: timestamp("scheduled_at", { withTimezone: true, mode: 'string' }),
	queuedAt: timestamp("queued_at", { withTimezone: true, mode: 'string' }),
	startedAt: timestamp("started_at", { withTimezone: true, mode: 'string' }),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: 'string' }),
	recipientCount: integer("recipient_count").default(0).notNull(),
	sentCount: integer("sent_count").default(0).notNull(),
	failedCount: integer("failed_count").default(0).notNull(),
	skippedCount: integer("skipped_count").default(0).notNull(),
	testSendCount: integer("test_send_count").default(0).notNull(),
	lastTestAt: timestamp("last_test_at", { withTimezone: true, mode: 'string' }),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_email_campaigns_store_created_idx").using("btree", table.storeId, table.createdAt.desc()),
	index("store_email_campaigns_store_queued_idx").using("btree", table.storeId, table.queuedAt).where(sql`queued_at IS NOT NULL`),
	index("store_email_campaigns_active_idx").using("btree", table.scheduledAt).where(sql`status IN ('scheduled', 'sending')`),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_email_campaigns_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_email_campaigns_seller_id_fkey" }).onDelete("cascade"),
	check("store_email_campaigns_subject_check", sql`char_length(subject) <= 150`),
	check("store_email_campaigns_body_check", sql`char_length(body) <= 5000`),
	check("store_email_campaigns_cta_check", sql`cta_label IS NULL OR char_length(cta_label) <= 40`),
	check("store_email_campaigns_products_check", sql`cardinality(product_ids) <= 10`),
	check("store_email_campaigns_design_check", sql`design IS NULL OR (jsonb_typeof(design) = 'object' AND pg_column_size(design) <= 65536)`),
	check("store_email_campaigns_audience_check", sql`audience IN ('subscribers', 'buyers', 'all', 'inactive')`),
	check("store_email_campaigns_inactive_days_check", sql`inactive_days IS NULL OR inactive_days BETWEEN 7 AND 730`),
	check("store_email_campaigns_locale_check", sql`locale IN ('ar', 'en')`),
	check("store_email_campaigns_status_check", sql`status IN ('draft', 'scheduled', 'sending', 'sent', 'cancelled')`),
	check("store_email_campaigns_counts_check", sql`recipient_count >= 0 AND sent_count >= 0 AND failed_count >= 0 AND skipped_count >= 0 AND test_send_count >= 0`),
]);

/**
 * One recipient of a queued campaign (0129). Lower-cased email, unique per
 * campaign. The cron claims 'pending' rows ('sending' + claimed_at, FOR
 * UPDATE SKIP LOCKED) and marks them 'sent' / 'skipped', or gives them back
 * ('failed' after 3 tries). Server-only (RLS on, no policies).
 */
export const storeEmailCampaignRecipients = pgTable("store_email_campaign_recipients", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	campaignId: uuid("campaign_id").notNull(),
	storeId: uuid("store_id").notNull(),
	email: text().notNull(),
	/** 'pending' | 'sending' | 'sent' | 'failed' | 'skipped' */
	status: text().default('pending').notNull(),
	attempts: integer().default(0).notNull(),
	unsubscribeToken: text("unsubscribe_token").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	claimedAt: timestamp("claimed_at", { withTimezone: true, mode: 'string' }),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	unique("store_email_campaign_recipients_campaign_email_key").on(table.campaignId, table.email),
	uniqueIndex("store_email_campaign_recipients_token_key").using("btree", table.unsubscribeToken),
	index("store_email_campaign_recipients_open_idx").using("btree", table.campaignId, table.createdAt).where(sql`status IN ('pending', 'sending')`),
	index("store_email_campaign_recipients_campaign_status_idx").using("btree", table.campaignId, table.status),
	foreignKey({ columns: [table.campaignId], foreignColumns: [storeEmailCampaigns.id], name: "store_email_campaign_recipients_campaign_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_email_campaign_recipients_store_id_fkey" }).onDelete("cascade"),
	check("store_email_campaign_recipients_status_check", sql`status IN ('pending', 'sending', 'sent', 'failed', 'skipped')`),
	check("store_email_campaign_recipients_email_check", sql`char_length(email) BETWEEN 3 AND 254 AND email = lower(email) AND position('@' IN email) > 1`),
	check("store_email_campaign_recipients_token_check", sql`char_length(unsubscribe_token) >= 32`),
	check("store_email_campaign_recipients_attempts_check", sql`attempts >= 0`),
]);

/**
 * Per-store email opt-out list (0129), honoured by every campaign and
 * win-back email. Server-only (RLS on, no policies).
 */
export const storeEmailUnsubscribes = pgTable("store_email_unsubscribes", {
	storeId: uuid("store_id").notNull(),
	email: text().notNull(),
	/** 'link' | 'seller' */
	source: text().default('link').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.storeId, table.email], name: "store_email_unsubscribes_pkey" }),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_email_unsubscribes_store_id_fkey" }).onDelete("cascade"),
	check("store_email_unsubscribes_source_check", sql`source IN ('link', 'seller')`),
	check("store_email_unsubscribes_email_check", sql`char_length(email) BETWEEN 3 AND 254 AND email = lower(email) AND position('@' IN email) > 1`),
]);

/**
 * Win-back emails (0129, ROADMAP.md F-16e): one row per customer email and
 * inactivity period (unique store + email + last_order_at). Planned and sent
 * by the email-campaigns cron. Server-only (RLS on, no policies).
 */
export const storeWinbackSends = pgTable("store_winback_sends", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	email: text().notNull(),
	lastOrderAt: timestamp("last_order_at", { withTimezone: true, mode: 'string' }).notNull(),
	/** 'ar' | 'en' */
	locale: text().default('ar').notNull(),
	/** 'pending' | 'sending' | 'sent' | 'failed' | 'skipped' */
	status: text().default('pending').notNull(),
	attempts: integer().default(0).notNull(),
	unsubscribeToken: text("unsubscribe_token").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	claimedAt: timestamp("claimed_at", { withTimezone: true, mode: 'string' }),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	unique("store_winback_sends_period_key").on(table.storeId, table.email, table.lastOrderAt),
	uniqueIndex("store_winback_sends_token_key").using("btree", table.unsubscribeToken),
	index("store_winback_sends_open_idx").using("btree", table.createdAt).where(sql`status IN ('pending', 'sending')`),
	index("store_winback_sends_store_created_idx").using("btree", table.storeId, table.createdAt.desc()),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_winback_sends_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_winback_sends_seller_id_fkey" }).onDelete("cascade"),
	check("store_winback_sends_status_check", sql`status IN ('pending', 'sending', 'sent', 'failed', 'skipped')`),
	check("store_winback_sends_locale_check", sql`locale IN ('ar', 'en')`),
	check("store_winback_sends_email_check", sql`char_length(email) BETWEEN 3 AND 254 AND email = lower(email) AND position('@' IN email) > 1`),
	check("store_winback_sends_token_check", sql`char_length(unsubscribe_token) >= 32`),
	check("store_winback_sends_attempts_check", sql`attempts >= 0`),
]);

/**
 * What a seller chose for a paid cart reminder app (0221, ROADMAP.md F-158),
 * per store and channel. No row = the defaults. Server-only (RLS on, no policies).
 */
export const storeCartReminderSettings = pgTable("store_cart_reminder_settings", {
	storeId: uuid("store_id").notNull(),
	/** 'whatsapp' | 'email' */
	channel: text().notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** 1 | 2 | 3 | 6 | 12 | 24: before the first reminder and between reminders. */
	delayHours: integer("delay_hours").default(3).notNull(),
	maxPerCart: integer("max_per_cart").default(1).notNull(),
	/** Messages per Cairo day. */
	dailyLimit: integer("daily_limit").default(20).notNull(),
	/** Messages since the app was first used; null = no overall limit. */
	totalLimit: integer("total_limit"),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.storeId, table.channel], name: "store_cart_reminder_settings_pkey" }),
	index("store_cart_reminder_settings_seller_idx").using("btree", table.sellerId),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_cart_reminder_settings_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_cart_reminder_settings_seller_id_fkey" }).onDelete("cascade"),
	check("store_cart_reminder_settings_channel_check", sql`channel IN ('whatsapp', 'email')`),
	check("store_cart_reminder_settings_delay_check", sql`delay_hours IN (1, 2, 3, 6, 12, 24)`),
	check("store_cart_reminder_settings_max_per_cart_check", sql`max_per_cart BETWEEN 1 AND 3`),
	check("store_cart_reminder_settings_daily_limit_check", sql`daily_limit BETWEEN 1 AND 500`),
	check("store_cart_reminder_settings_total_limit_check", sql`total_limit IS NULL OR total_limit BETWEEN 1 AND 100000`),
]);

/**
 * Cart reminders (0221, F-158): one row per lead, channel and attempt. A row
 * outlives its lead, because the limits and results count it. WhatsApp state is
 * the `whatsapp_messages` row; an email row keeps its own. Server-only (RLS on, no policies).
 */
export const storeCartReminderSends = pgTable("store_cart_reminder_sends", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** 'whatsapp' | 'email' */
	channel: text().notNull(),
	/** Null once the lead is deleted (30 days). */
	leadId: uuid("lead_id"),
	attempt: integer().notNull(),
	/** The phone in international digits, or the lower-cased email. */
	recipient: text().notNull(),
	/** 'ar' | 'en' */
	locale: text().default('ar').notNull(),
	/** WhatsApp only. */
	messageId: uuid("message_id"),
	/** Email only: 'pending' | 'sent' | 'failed' | 'skipped' */
	status: text(),
	/** Email only. */
	unsubscribeToken: text("unsubscribe_token"),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
	/** The order that closed the lead after this reminder. */
	orderId: uuid("order_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("store_cart_reminder_sends_attempt_key").on(table.leadId, table.channel, table.attempt),
	index("store_cart_reminder_sends_store_created_idx").using("btree", table.storeId, table.channel, table.createdAt.desc()),
	index("store_cart_reminder_sends_recipient_idx").using("btree", table.storeId, table.channel, table.recipient, table.createdAt.desc()),
	uniqueIndex("store_cart_reminder_sends_token_key").using("btree", table.unsubscribeToken).where(sql`unsubscribe_token IS NOT NULL`),
	uniqueIndex("store_cart_reminder_sends_message_key").using("btree", table.messageId).where(sql`message_id IS NOT NULL`),
	index("store_cart_reminder_sends_order_idx").using("btree", table.orderId).where(sql`order_id IS NOT NULL`),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_cart_reminder_sends_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_cart_reminder_sends_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.leadId], foreignColumns: [storeCheckoutLeads.id], name: "store_cart_reminder_sends_lead_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.messageId], foreignColumns: [whatsappMessages.id], name: "store_cart_reminder_sends_message_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.orderId], foreignColumns: [orders.id], name: "store_cart_reminder_sends_order_id_fkey" }).onDelete("set null"),
	check("store_cart_reminder_sends_attempt_check", sql`attempt BETWEEN 1 AND 3`),
	check("store_cart_reminder_sends_locale_check", sql`locale IN ('ar', 'en')`),
	check("store_cart_reminder_sends_channel_check", sql`(channel = 'whatsapp' AND recipient ~ '^[1-9][0-9]{7,14}$' AND status IS NULL AND unsubscribe_token IS NULL) OR (channel = 'email' AND message_id IS NULL AND char_length(recipient) BETWEEN 3 AND 254 AND recipient = lower(recipient) AND position('@' IN recipient) > 1 AND status IS NOT NULL AND status IN ('pending', 'sent', 'failed', 'skipped') AND unsubscribe_token IS NOT NULL AND char_length(unsubscribe_token) >= 32)`),
]);

/**
 * AI assistant apps that may ask for MCP access (0133, ROADMAP.md F-29b).
 * `client_id` is a DCR random id, a Client ID Metadata Document URL (cimd,
 * cached copy) or the built-in personal-token client (pat). Server-only.
 */
export const oauthClients = pgTable("oauth_clients", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	clientId: text("client_id").notNull(),
	/** 'dcr' | 'cimd' | 'pat' */
	kind: text().notNull(),
	name: text().notNull(),
	redirectUris: text("redirect_uris").array().default([]).notNull(),
	clientUri: text("client_uri"),
	logoUrl: text("logo_url"),
	softwareId: text("software_id"),
	/** CIMD: when the metadata document was last fetched. */
	metadataFetchedAt: timestamp("metadata_fetched_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lastUsedAt: timestamp("last_used_at", { withTimezone: true, mode: 'string' }),
	disabledAt: timestamp("disabled_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	unique("oauth_clients_client_id_key").on(table.clientId),
	check("oauth_clients_kind_check", sql`kind IN ('dcr', 'cimd', 'pat')`),
	check("oauth_clients_client_id_length", sql`char_length(client_id) BETWEEN 8 AND 2000`),
	check("oauth_clients_name_length", sql`char_length(name) BETWEEN 1 AND 200`),
	check("oauth_clients_redirect_uris_count", sql`cardinality(redirect_uris) <= 20`),
	check("oauth_clients_urls_length", sql`(client_uri IS NULL OR char_length(client_uri) <= 2000) AND (logo_url IS NULL OR char_length(logo_url) <= 2000) AND (software_id IS NULL OR char_length(software_id) <= 200)`),
]);

/**
 * One "Allow" on the MCP consent page (0133, F-29b): seller, approving user,
 * stores (or all) and scopes. Revoking it kills every token under it. Server-only.
 */
export const agentGrants = pgTable("agent_grants", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	userId: uuid("user_id").notNull(),
	clientId: uuid("client_id").notNull(),
	clientLabel: text("client_label").notNull(),
	allStores: boolean("all_stores").default(false).notNull(),
	storeIds: uuid("store_ids").array().default(sql`'{}'::uuid[]`).notNull(),
	scopes: text().array().notNull(),
	resource: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lastUsedAt: timestamp("last_used_at", { withTimezone: true, mode: 'string' }),
	revokedAt: timestamp("revoked_at", { withTimezone: true, mode: 'string' }),
	/** 'seller' | 'client' | 'code_reuse' | 'refresh_reuse' | 'seller_blocked' | 'password_changed' | 'admin' */
	revokedReason: text("revoked_reason"),
}, (table) => [
	index("agent_grants_seller_idx").using("btree", table.sellerId, table.createdAt.desc()),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "agent_grants_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "agent_grants_user_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.clientId], foreignColumns: [oauthClients.id], name: "agent_grants_client_id_fkey" }).onDelete("cascade"),
	check("agent_grants_scopes_check", sql`cardinality(scopes) BETWEEN 1 AND 20 AND 'store.read' = ANY (scopes) AND scopes <@ ARRAY['store.read', 'customers.read', 'products.write', 'orders.write', 'orders.refund', 'website.write', 'website.publish', 'settings.write', 'products.purge', 'stores.create']::text[]`),
	check("agent_grants_stores_check", sql`all_stores OR cardinality(store_ids) BETWEEN 1 AND 100`),
	check("agent_grants_client_label_length", sql`char_length(client_label) BETWEEN 1 AND 200`),
	check("agent_grants_resource_length", sql`resource IS NULL OR char_length(resource) <= 2000`),
	check("agent_grants_revoked_reason_check", sql`revoked_reason IS NULL OR revoked_reason IN ('seller', 'client', 'code_reuse', 'refresh_reuse', 'seller_blocked', 'password_changed', 'admin')`),
]);

/** One-time OAuth authorization codes (0133, F-29b): sha256 only, 60 s, PKCE S256. Server-only. */
export const oauthAuthCodes = pgTable("oauth_auth_codes", {
	codeHash: text("code_hash").primaryKey().notNull(),
	grantId: uuid("grant_id").notNull(),
	redirectUri: text("redirect_uri").notNull(),
	codeChallenge: text("code_challenge").notNull(),
	resource: text(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("oauth_auth_codes_grant_idx").using("btree", table.grantId),
	foreignKey({ columns: [table.grantId], foreignColumns: [agentGrants.id], name: "oauth_auth_codes_grant_id_fkey" }).onDelete("cascade"),
	check("oauth_auth_codes_hash_length", sql`char_length(code_hash) = 64`),
	check("oauth_auth_codes_challenge_length", sql`char_length(code_challenge) BETWEEN 43 AND 128`),
	check("oauth_auth_codes_redirect_length", sql`char_length(redirect_uri) <= 2000`),
]);

/**
 * MCP access, refresh and personal tokens (0133, F-29b): sha256 only.
 * Refresh tokens rotate on every use; `family_id` links a chain so a reused
 * refresh token revokes the grant. Server-only.
 */
export const agentTokens = pgTable("agent_tokens", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	grantId: uuid("grant_id").notNull(),
	/** 'access' | 'refresh' | 'pat' */
	kind: text().notNull(),
	tokenHash: text("token_hash").notNull(),
	familyId: uuid("family_id").notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }),
	/** Refresh tokens: set when exchanged (rotated). */
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'string' }),
	revokedAt: timestamp("revoked_at", { withTimezone: true, mode: 'string' }),
	name: text(),
	lastUsedAt: timestamp("last_used_at", { withTimezone: true, mode: 'string' }),
	lastUsedIp: text("last_used_ip"),
	lastUsedUa: text("last_used_ua"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("agent_tokens_token_hash_key").on(table.tokenHash),
	index("agent_tokens_grant_idx").using("btree", table.grantId),
	index("agent_tokens_family_idx").using("btree", table.familyId),
	foreignKey({ columns: [table.grantId], foreignColumns: [agentGrants.id], name: "agent_tokens_grant_id_fkey" }).onDelete("cascade"),
	check("agent_tokens_kind_check", sql`kind IN ('access', 'refresh', 'pat')`),
	check("agent_tokens_hash_length", sql`char_length(token_hash) = 64`),
	check("agent_tokens_expiry_check", sql`kind = 'pat' OR expires_at IS NOT NULL`),
	check("agent_tokens_text_length", sql`(name IS NULL OR char_length(name) <= 100) AND (last_used_ip IS NULL OR char_length(last_used_ip) <= 100) AND (last_used_ua IS NULL OR char_length(last_used_ua) <= 300)`),
]);

/** MCP activity log + idempotency store (0133, F-29b/c). Kept 90 days. Server-only. */
export const agentToolCalls = pgTable("agent_tool_calls", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** Null for in-app and builder runs (0158); MCP rows always have it. */
	grantId: uuid("grant_id"),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id"),
	/** 'mcp' | 'in_app' | 'builder' (0158) | 'api' (0198) */
	source: text().default("mcp").notNull(),
	tool: text().notNull(),
	argsSummary: jsonb("args_summary").$type<Record<string, unknown>>().default({}).notNull(),
	/** 'ok' | 'error' | 'denied' | 'rate_limited' */
	status: text().notNull(),
	errorCode: text("error_code"),
	idempotencyKey: text("idempotency_key"),
	resultRef: jsonb("result_ref").$type<Record<string, unknown>>(),
	durationMs: integer("duration_ms"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("agent_tool_calls_idempotency_key").using("btree", table.grantId, table.idempotencyKey).where(sql`idempotency_key IS NOT NULL`),
	index("agent_tool_calls_seller_created_idx").using("btree", table.sellerId, table.createdAt.desc()),
	index("agent_tool_calls_created_idx").using("btree", table.createdAt),
	foreignKey({ columns: [table.grantId], foreignColumns: [agentGrants.id], name: "agent_tool_calls_grant_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "agent_tool_calls_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "agent_tool_calls_store_id_fkey" }).onDelete("cascade"),
	check("agent_tool_calls_status_check", sql`status IN ('ok', 'error', 'denied', 'rate_limited')`),
	check("agent_tool_calls_tool_length", sql`char_length(tool) BETWEEN 1 AND 100`),
	check("agent_tool_calls_error_code_length", sql`error_code IS NULL OR char_length(error_code) <= 100`),
	check("agent_tool_calls_idempotency_key_length", sql`idempotency_key IS NULL OR char_length(idempotency_key) BETWEEN 1 AND 200`),
	check("agent_tool_calls_duration_check", sql`duration_ms IS NULL OR duration_ms >= 0`),
	check("agent_tool_calls_source_check", sql`source IN ('mcp', 'in_app', 'builder', 'api')`),
	check("agent_tool_calls_mcp_grant_check", sql`source <> 'mcp' OR grant_id IS NOT NULL`),
	check("agent_tool_calls_api_grant_check", sql`source <> 'api' OR grant_id IS NOT NULL`),
]);

/** Durable per-grant MCP rate-limit counters (0133, F-29c). Server-only. */
export const agentRateWindows = pgTable("agent_rate_windows", {
	grantId: uuid("grant_id").notNull(),
	bucket: text().notNull(),
	windowStart: timestamp("window_start", { withTimezone: true, mode: 'string' }).notNull(),
	count: integer().default(0).notNull(),
}, (table) => [
	primaryKey({ columns: [table.grantId, table.bucket, table.windowStart], name: "agent_rate_windows_pkey" }),
	index("agent_rate_windows_window_idx").using("btree", table.windowStart),
	foreignKey({ columns: [table.grantId], foreignColumns: [agentGrants.id], name: "agent_rate_windows_grant_id_fkey" }).onDelete("cascade"),
	check("agent_rate_windows_bucket_length", sql`char_length(bucket) BETWEEN 1 AND 50`),
	check("agent_rate_windows_count_check", sql`count >= 0`),
]);

/** A proposed agent write waiting for the seller's Confirm (0158, F-83a). Server-only. */
export const agentPendingActions = pgTable("agent_pending_actions", {
	/** Opaque `act_…` id. */
	id: text().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	userId: uuid("user_id"),
	/** 'mcp' | 'in_app' | 'builder' */
	source: text().notNull(),
	tool: text().notNull(),
	input: jsonb().default({}).notNull(),
	card: jsonb().default({}).notNull(),
	credits: integer().default(0).notNull(),
	/** pending | running | done | failed | cancelled | expired */
	status: text().default("pending").notNull(),
	result: jsonb(),
	errorCode: text("error_code"),
	creditClaimId: text("credit_claim_id"),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("agent_pending_actions_seller_created_idx").using("btree", table.sellerId, table.createdAt.desc()),
	index("agent_pending_actions_expires_idx").using("btree", table.expiresAt),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "agent_pending_actions_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "agent_pending_actions_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "agent_pending_actions_user_id_fkey" }).onDelete("set null"),
	check("agent_pending_actions_id_check", sql`id ~ '^act_[A-Za-z0-9_-]{24}$'`),
	check("agent_pending_actions_status_check", sql`status IN ('pending', 'running', 'done', 'failed', 'cancelled', 'expired')`),
	check("agent_pending_actions_source_check", sql`source IN ('mcp', 'in_app', 'builder')`),
	check("agent_pending_actions_tool_length", sql`char_length(tool) BETWEEN 1 AND 100`),
	check("agent_pending_actions_credits_check", sql`credits BETWEEN 0 AND 100`),
	check("agent_pending_actions_error_code_length", sql`error_code IS NULL OR char_length(error_code) <= 100`),
	check("agent_pending_actions_credit_claim_length", sql`credit_claim_id IS NULL OR char_length(credit_claim_id) <= 2000`),
]);

/** Direct agent reads per seller per Cairo day (0158, F-83a read cap). Server-only. */
export const agentReadCounts = pgTable("agent_read_counts", {
	sellerId: uuid("seller_id").notNull(),
	day: date().notNull(),
	count: integer().default(0).notNull(),
}, (table) => [
	primaryKey({ columns: [table.sellerId, table.day], name: "agent_read_counts_pkey" }),
	index("agent_read_counts_day_idx").using("btree", table.day),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "agent_read_counts_seller_id_fkey" }).onDelete("cascade"),
	check("agent_read_counts_count_check", sql`count >= 0`),
]);

/** A guest's hero-composer input kept 48 h before signup (0157, ROADMAP.md F-82). Server-only. */
export const storeBuildIntakes = pgTable("store_build_intakes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	tokenHash: text("token_hash").notNull(),
	prompt: text().default("").notNull(),
	primaryColor: text("primary_color"),
	logoPath: text("logo_path"),
	filePath: text("file_path"),
	fileSummary: jsonb("file_summary").default({}).notNull(),
	/** ar | en */
	locale: text().default("ar").notNull(),
	ipHash: text("ip_hash"),
	sellerId: uuid("seller_id"),
	storeId: uuid("store_id"),
	claimedAt: timestamp("claimed_at", { withTimezone: true, mode: 'string' }),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).default(sql`(now() + interval '48 hours')`).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("store_build_intakes_token_hash_key").on(table.tokenHash),
	index("store_build_intakes_expires_idx").using("btree", table.expiresAt),
	index("store_build_intakes_seller_idx").using("btree", table.sellerId),
	index("store_build_intakes_ip_idx").using("btree", table.ipHash, table.createdAt),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_build_intakes_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_build_intakes_store_id_fkey" }).onDelete("set null"),
	check("store_build_intakes_prompt_check", sql`char_length(prompt) <= 1000`),
	check("store_build_intakes_primary_color_check", sql`primary_color IS NULL OR primary_color ~ '^#[0-9a-fA-F]{6}$'`),
	check("store_build_intakes_locale_check", sql`locale IN ('ar', 'en')`),
]);

/** The AI Store Builder's conversation and build (0141, ROADMAP.md F-54). Server-only. */
export const storeBuilds = pgTable("store_builds", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id"),
	/** collecting | building | review | abandoned */
	status: text().default("collecting").notNull(),
	free: boolean().default(false).notNull(),
	state: jsonb().default({}).notNull(),
	chatTurns: integer("chat_turns").default(0).notNull(),
	siteCopyRuns: integer("site_copy_runs").default(0).notNull(),
	stopReason: text("stop_reason"),
	lockUntil: timestamp("lock_until", { withTimezone: true, mode: 'string' }),
	/** The hero intake this build came from (0157). */
	intakeId: uuid("intake_id"),
	/** The store this build is bound to (0157); replaces the v1 pristine-store guess. */
	targetStoreId: uuid("target_store_id"),
	/** hero | dashboard (0157) */
	source: text().default("dashboard").notNull(),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_builds_seller_idx").using("btree", table.sellerId, table.createdAt.desc()),
	uniqueIndex("store_builds_one_open_idx").using("btree", table.sellerId).where(sql`status IN ('collecting', 'building')`),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_builds_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_builds_store_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.intakeId], foreignColumns: [storeBuildIntakes.id], name: "store_builds_intake_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.targetStoreId], foreignColumns: [stores.id], name: "store_builds_target_store_id_fkey" }).onDelete("set null"),
	check("store_builds_source_check", sql`source IN ('hero', 'dashboard')`),
	check("store_builds_status_check", sql`status IN ('collecting', 'building', 'review', 'abandoned')`),
	check("store_builds_chat_turns_check", sql`chat_turns >= 0`),
	check("store_builds_site_copy_runs_check", sql`site_copy_runs >= 0`),
]);

/** One build step (0141): a step that is done is never run again. */
export const storeBuildItems = pgTable("store_build_items", {
	buildId: uuid("build_id").notNull(),
	key: text().notNull(),
	/** pending | done | failed | skipped */
	status: text().default("pending").notNull(),
	attempts: integer().default(0).notNull(),
	data: jsonb().default({}).notNull(),
	productId: uuid("product_id"),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.buildId, table.key], name: "store_build_items_pkey" }),
	foreignKey({ columns: [table.buildId], foreignColumns: [storeBuilds.id], name: "store_build_items_build_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "store_build_items_product_id_fkey" }).onDelete("set null"),
	check("store_build_items_key_check", sql`char_length(key) BETWEEN 1 AND 80`),
	check("store_build_items_status_check", sql`status IN ('pending', 'done', 'failed', 'skipped')`),
	check("store_build_items_attempts_check", sql`attempts >= 0`),
]);

/** The free build (0141): one per seller, ever, and one per phone number. */
export const storeBuildClaims = pgTable("store_build_claims", {
	sellerId: uuid("seller_id").primaryKey().notNull(),
	buildId: uuid("build_id"),
	phoneKey: text("phone_key"),
	ipHash: text("ip_hash"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_build_claims_phone_idx").using("btree", table.phoneKey).where(sql`phone_key IS NOT NULL`),
	index("store_build_claims_ip_idx").using("btree", table.ipHash, table.createdAt.desc()).where(sql`ip_hash IS NOT NULL`),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_build_claims_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.buildId], foreignColumns: [storeBuilds.id], name: "store_build_claims_build_id_fkey" }).onDelete("set null"),
]);

/** Automatic store discounts (0148, ROADMAP.md F-13a). Server-only: RLS on, no policies. */
export const storeDiscountRules = pgTable("store_discount_rules", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	name: text().notNull(),
	/** 'percent_off' | 'buy_x_get_y' | 'free_gift' */
	ruleType: text("rule_type").notNull(),
	/** 'all' | 'categories' */
	scope: text().default("all").notNull(),
	/** seller_product_categories ids. */
	categoryIds: uuid("category_ids").array().default(sql`'{}'`).notNull(),
	discountPercent: numeric("discount_percent", { precision: 5, scale: 2 }),
	buyQuantity: integer("buy_quantity"),
	getQuantity: integer("get_quantity"),
	minSubtotal: numeric("min_subtotal", { precision: 10, scale: 2 }),
	giftProductIds: uuid("gift_product_ids").array().default(sql`'{}'`).notNull(),
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	endsAt: timestamp("ends_at", { withTimezone: true, mode: 'string' }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_discount_rules_store_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops")).where(sql`is_active`),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_discount_rules_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_discount_rules_store_id_fkey" }).onDelete("cascade"),
	check("store_discount_rules_window", sql`ends_at IS NULL OR ends_at > starts_at`),
]);

/** Quantity offers (0147, ROADMAP.md F-07): "buy 2, save 10%". Server-only: RLS on, no policies. */
export const productQuantityOffers = pgTable("product_quantity_offers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	productId: uuid("product_id").notNull(),
	minQuantity: integer("min_quantity").notNull(),
	discountType: text("discount_type").notNull(),
	discountValue: numeric("discount_value", { precision: 10, scale: 2 }).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("product_quantity_offers_unique").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.productId.asc().nullsLast().op("uuid_ops"), table.minQuantity.asc().nullsLast().op("int4_ops")),
	index("product_quantity_offers_product_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")).where(sql`is_active`),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "product_quantity_offers_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "product_quantity_offers_product_id_fkey" }).onDelete("cascade"),
	check("product_quantity_offers_percent", sql`discount_type <> 'percent' OR discount_value BETWEEN 1 AND 90`),
]);

/** What a product costs its seller, per Cairo day it changed (0224, F-183b). Server-only: `products` is public. */
export const productCosts = pgTable("product_costs", {
	productId: uuid("product_id").notNull(),
	/** The Cairo day the cost starts; the earliest one also covers older orders. */
	effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
	/** Null: the seller emptied the field that day. */
	cost: numeric({ precision: 10, scale: 2 }),
	/** The store's currency when it was saved. */
	currency: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.productId, table.effectiveFrom], name: "product_costs_pkey" }),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "product_costs_product_id_fkey" }).onDelete("cascade"),
	check("product_costs_cost_check", sql`cost >= 0`),
	check("product_costs_currency_check", sql`currency ~ '^[A-Z]{3}$'`),
]);

/**
 * Which supplier product a store's product (or one of its options) comes from
 * (0239, F-99). Server-only: RLS on, no policies. Never read by a storefront:
 * it holds the seller's cost.
 */
export const supplierProducts = pgTable("supplier_products", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	provider: text().notNull(),
	supplierProductId: text("supplier_product_id").notNull(),
	productId: uuid("product_id").notNull(),
	/** Null: the product has no options. */
	variantId: uuid("variant_id"),
	/** The supplier's price less the profit it already holds. */
	cost: numeric({ precision: 10, scale: 2 }).notNull(),
	/** The lowest price the supplier accepts for one piece. */
	minPrice: numeric("min_price", { precision: 10, scale: 2 }).notNull(),
	currency: text().notNull(),
	available: boolean().default(true).notNull(),
	/** Set when the seller unlinks it: an ordinary product from then on. */
	unlinkedAt: timestamp("unlinked_at", { withTimezone: true, mode: 'string' }),
	lastSyncedAt: timestamp("last_synced_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("supplier_products_store_supplier_key").on(table.storeId, table.provider, table.supplierProductId),
	uniqueIndex("supplier_products_product_variant_key").using("btree", table.productId, sql`coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid)`),
	index("supplier_products_variant_idx").using("btree", table.variantId).where(sql`variant_id IS NOT NULL`),
	index("supplier_products_seller_idx").using("btree", table.sellerId),
	index("supplier_products_sync_idx").using("btree", table.lastSyncedAt).where(sql`unlinked_at IS NULL`),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "supplier_products_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "supplier_products_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "supplier_products_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.variantId], foreignColumns: [productVariants.id], name: "supplier_products_variant_id_fkey" }).onDelete("cascade"),
	check("supplier_products_cost_check", sql`cost >= 0`),
	check("supplier_products_min_price_check", sql`min_price >= 0`),
	check("supplier_products_currency_check", sql`currency ~ '^[A-Z]{3}$'`),
]);

/** What a store spends besides its product costs, typed in by its owner (0235, F-197). Server-only: RLS on, no policies. */
export const storeExpenses = pgTable("store_expenses", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	/** A Cairo day. */
	spentOn: date("spent_on", { mode: "string" }).notNull(),
	category: text().$type<'ads' | 'shipping' | 'packaging' | 'salaries' | 'rent' | 'tools' | 'other'>().notNull(),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	/** The store's currency when it was saved. */
	currency: text().notNull(),
	note: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_expenses_store_day_idx").using("btree", table.storeId.asc().nullsLast().op("uuid_ops"), table.spentOn.desc().nullsFirst().op("date_ops")),
	index("store_expenses_seller_day_idx").using("btree", table.sellerId.asc().nullsLast().op("uuid_ops"), table.spentOn.desc().nullsFirst().op("date_ops")),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_expenses_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_expenses_store_id_fkey" }).onDelete("cascade"),
	check("store_expenses_amount_check", sql`amount > 0`),
	check("store_expenses_currency_check", sql`currency ~ '^[A-Z]{3}$'`),
	check("store_expenses_category_check", sql`category IN ('ads', 'shipping', 'packaging', 'salaries', 'rent', 'tools', 'other')`),
	check("store_expenses_note_check", sql`char_length(note) <= 200`),
]);

/**
 * A store's own affiliates (0237, ROADMAP.md F-199): people who share its links for a commission.
 * Not the marketplace's `affiliates`, nor the seller referrals of F-37. This table and the five
 * after it are server-only: RLS on, no policies.
 */
export const storeAffiliates = pgTable("store_affiliates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	name: text().notNull(),
	/** Lowercase: also how they sign in to affiliate.tallaby.com. */
	email: text().notNull(),
	phone: text(),
	/** The end of their link: `?aff=<code>`. */
	code: text().notNull(),
	commissionType: text("commission_type").$type<'percent' | 'fixed'>().notNull(),
	commissionValue: numeric("commission_value", { precision: 10, scale: 2 }).notNull(),
	/** The store's currency when the commission was typed. */
	currency: text().notNull(),
	/** How long after a click an order still counts. */
	cookieDays: integer("cookie_days").default(30).notNull(),
	status: text().$type<'active' | 'inactive'>().default('active').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_affiliates_store_code_key").on(table.storeId, table.code),
	uniqueIndex("store_affiliates_store_email_key").on(table.storeId, table.email),
	index("store_affiliates_email_idx").on(table.email),
	index("store_affiliates_seller_id_idx").on(table.sellerId),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_affiliates_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_affiliates_store_id_fkey" }).onDelete("cascade"),
	check("store_affiliates_name_check", sql`char_length(name) BETWEEN 1 AND 100`),
	check("store_affiliates_email_check", sql`email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 320`),
	check("store_affiliates_phone_check", sql`char_length(phone) <= 32`),
	check("store_affiliates_code_check", sql`code ~ '^[a-z0-9][a-z0-9-]{2,39}$'`),
	check("store_affiliates_commission_type_check", sql`commission_type IN ('percent', 'fixed')`),
	check("store_affiliates_commission_value_check", sql`commission_value > 0 AND (commission_type <> 'percent' OR commission_value <= 100)`),
	check("store_affiliates_currency_check", sql`currency ~ '^[A-Z]{3}$'`),
	check("store_affiliates_cookie_days_check", sql`cookie_days BETWEEN 1 AND 365`),
	check("store_affiliates_status_check", sql`status IN ('active', 'inactive')`),
]);

/** Visits per affiliate and Cairo day (0237). No visitor data. */
export const storeAffiliateClicks = pgTable("store_affiliate_clicks", {
	affiliateId: uuid("affiliate_id").notNull(),
	day: date({ mode: "string" }).notNull(),
	clicks: integer().default(0).notNull(),
}, (table) => [
	primaryKey({ columns: [table.affiliateId, table.day], name: "store_affiliate_clicks_pkey" }),
	foreignKey({ columns: [table.affiliateId], foreignColumns: [storeAffiliates.id], name: "store_affiliate_clicks_affiliate_id_fkey" }).onDelete("cascade"),
	check("store_affiliate_clicks_clicks_check", sql`clicks >= 0`),
]);

/** The order an affiliate brought and the commission of that day (0237). Earned or cancelled is read from the order. */
export const storeAffiliateOrders = pgTable("store_affiliate_orders", {
	orderId: uuid("order_id").primaryKey().notNull(),
	affiliateId: uuid("affiliate_id").notNull(),
	commissionType: text("commission_type").$type<'percent' | 'fixed'>().notNull(),
	commissionValue: numeric("commission_value", { precision: 10, scale: 2 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_affiliate_orders_affiliate_idx").on(table.affiliateId, table.createdAt.desc()),
	foreignKey({ columns: [table.orderId], foreignColumns: [orders.id], name: "store_affiliate_orders_order_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.affiliateId], foreignColumns: [storeAffiliates.id], name: "store_affiliate_orders_affiliate_id_fkey" }).onDelete("cascade"),
	check("store_affiliate_orders_commission_type_check", sql`commission_type IN ('percent', 'fixed')`),
	check("store_affiliate_orders_commission_value_check", sql`commission_value > 0`),
]);

/** What the seller says they paid an affiliate (0237). A record only: no wallet is involved. */
export const storeAffiliatePayouts = pgTable("store_affiliate_payouts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	affiliateId: uuid("affiliate_id").notNull(),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	currency: text().notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_affiliate_payouts_affiliate_idx").on(table.affiliateId, table.createdAt.desc()),
	foreignKey({ columns: [table.affiliateId], foreignColumns: [storeAffiliates.id], name: "store_affiliate_payouts_affiliate_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.createdBy], foreignColumns: [users.id], name: "store_affiliate_payouts_created_by_fkey" }).onDelete("set null"),
	check("store_affiliate_payouts_amount_check", sql`amount > 0`),
	check("store_affiliate_payouts_currency_check", sql`currency ~ '^[A-Z]{3}$'`),
]);

/** Codes emailed to sign in to affiliate.tallaby.com (0237). Only an HMAC of the code is stored. */
export const affiliateSignInCodes = pgTable("affiliate_sign_in_codes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	email: text().notNull(),
	codeHash: text("code_hash").notNull(),
	attempts: smallint().default(0).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("affiliate_sign_in_codes_email_idx").on(table.email, table.createdAt.desc()),
	index("affiliate_sign_in_codes_expires_idx").on(table.expiresAt),
	check("affiliate_sign_in_codes_email_check", sql`email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 320`),
	check("affiliate_sign_in_codes_attempts_check", sql`attempts BETWEEN 0 AND 100`),
]);

/** Who is signed in to affiliate.tallaby.com (0237). Only a hash of the cookie's token is stored. */
export const affiliateSessions = pgTable("affiliate_sessions", {
	tokenHash: text("token_hash").primaryKey().notNull(),
	email: text().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("affiliate_sessions_expires_idx").on(table.expiresAt),
	check("affiliate_sessions_email_check", sql`email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 320`),
]);

/** Cross-sell offers (0145, ROADMAP.md F-32). Server-only: RLS on, no policies. */
export const productCrossSells = pgTable("product_cross_sells", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** Null: every store of the seller. */
	storeId: uuid("store_id"),
	productId: uuid("product_id").notNull(),
	offerProductId: uuid("offer_product_id").notNull(),
	/** Null: any variant of the offer product. */
	offerVariantId: uuid("offer_variant_id"),
	discountType: text("discount_type").notNull(),
	discountValue: numeric("discount_value", { precision: 10, scale: 2 }).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("product_cross_sells_product_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")).where(sql`is_active`),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "product_cross_sells_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "product_cross_sells_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "product_cross_sells_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.offerProductId], foreignColumns: [products.id], name: "product_cross_sells_offer_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.offerVariantId], foreignColumns: [productVariants.id], name: "product_cross_sells_offer_variant_id_fkey" }).onDelete("cascade"),
]);

/**
 * Downsell offers (0185, ROADMAP.md F-116): one per product per store, shown when a
 * shopper tries to leave the store website's checkout. Exactly one of
 * `offerProductId` (a cheaper product) and `couponId`. Server-only: RLS on, no policies.
 */
export const productDownsells = pgTable("product_downsells", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	productId: uuid("product_id").notNull(),
	offerProductId: uuid("offer_product_id"),
	couponId: uuid("coupon_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("product_downsells_store_product_key").using("btree", table.storeId, table.productId),
	index("product_downsells_seller_store_idx").using("btree", table.sellerId, table.storeId),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "product_downsells_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "product_downsells_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "product_downsells_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.offerProductId], foreignColumns: [products.id], name: "product_downsells_offer_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.couponId], foreignColumns: [coupons.id], name: "product_downsells_coupon_id_fkey" }).onDelete("cascade"),
	check("product_downsells_one_offer", sql`num_nonnulls(offer_product_id, coupon_id) = 1`),
	check("product_downsells_not_self", sql`offer_product_id IS NULL OR offer_product_id <> product_id`),
]);

/**
 * Bundle items (0188, ROADMAP.md F-07f; docs/plans/bundles.md §1): the products a
 * bundle (`products.is_bundle`) is made of. Guard triggers keep the bundle and
 * every item in the row's seller and store. Server-only: RLS on, no policies.
 */
export const productBundleItems = pgTable("product_bundle_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	bundleProductId: uuid("bundle_product_id").notNull(),
	itemProductId: uuid("item_product_id").notNull(),
	/** Required when the item has variants (trigger). */
	itemVariantId: uuid("item_variant_id"),
	quantity: integer().notNull(),
	position: integer().default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("product_bundle_items_bundle_item_key").using("btree", table.bundleProductId, table.itemProductId, sql`coalesce(item_variant_id, '00000000-0000-0000-0000-000000000000'::uuid)`),
	index("product_bundle_items_bundle_idx").using("btree", table.bundleProductId, table.position),
	index("product_bundle_items_item_idx").using("btree", table.itemProductId),
	index("product_bundle_items_variant_idx").using("btree", table.itemVariantId).where(sql`item_variant_id IS NOT NULL`),
	index("product_bundle_items_store_idx").using("btree", table.storeId),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "product_bundle_items_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "product_bundle_items_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.bundleProductId], foreignColumns: [products.id], name: "product_bundle_items_bundle_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.itemProductId], foreignColumns: [products.id], name: "product_bundle_items_item_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.itemVariantId], foreignColumns: [productVariants.id], name: "product_bundle_items_item_variant_id_fkey" }).onDelete("cascade"),
	check("product_bundle_items_quantity_check", sql`quantity BETWEEN 1 AND 99`),
	check("product_bundle_items_not_self", sql`item_product_id <> bundle_product_id`),
]);

// ---------------------------------------------------------------------------
// Tallaby Pay (0175, ROADMAP.md F-100; docs/superpowers/specs/2026-11-18-tallaby-pay-design.md §4).
// A per-store earnings ledger in EGP, separate from the store wallet and from
// user_wallets. Balances move ONLY through postTallabyPayEntry
// (@workspace/lib/tallaby-pay/server). All server-only: RLS on, no policies.
// ---------------------------------------------------------------------------

/** One earnings wallet per store. `available` may go negative only after a refund or an adjustment. */
export const tallabyPayWallets = pgTable("tallaby_pay_wallets", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	currency: text().default('EGP').notNull(),
	pending: numeric({ precision: 10, scale: 2 }).default('0').notNull(),
	available: numeric({ precision: 10, scale: 2 }).default('0').notNull(),
	reserved: numeric({ precision: 10, scale: 2 }).default('0').notNull(),
	/** active | frozen (frozen blocks withdrawals only) */
	status: text().default('active').notNull(),
	frozenReason: text("frozen_reason"),
	frozenBy: uuid("frozen_by"),
	frozenAt: timestamp("frozen_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("tallaby_pay_wallets_store_key").on(table.storeId),
	unique("tallaby_pay_wallets_id_store_key").on(table.id, table.storeId),
	index("tallaby_pay_wallets_seller_idx").using("btree", table.sellerId),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "tallaby_pay_wallets_store_id_fkey" }).onDelete("no action"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "tallaby_pay_wallets_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.frozenBy], foreignColumns: [users.id], name: "tallaby_pay_wallets_frozen_by_fkey" }).onDelete("set null"),
	check("tallaby_pay_wallets_currency_check", sql`currency = 'EGP'`),
	check("tallaby_pay_wallets_pending_check", sql`pending >= 0`),
	check("tallaby_pay_wallets_reserved_check", sql`reserved >= 0`),
	check("tallaby_pay_wallets_status_check", sql`status IN ('active', 'frozen')`),
	check("tallaby_pay_wallets_frozen_check", sql`status <> 'frozen' OR (frozen_reason IS NOT NULL AND frozen_at IS NOT NULL)`),
]);

/** One row per paid order and purpose: the idempotency claim, the sales list and the Fees box. */
export const tallabyPaySales = pgTable("tallaby_pay_sales", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	walletId: uuid("wallet_id").notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	/** Always set on insert; NULL only after the order row was deleted (SET NULL). */
	orderId: uuid("order_id"),
	/** order | deposit */
	purpose: text().default('order').notNull(),
	easykashRef: text("easykash_ref").notNull(),
	customerReference: text("customer_reference"),
	paymentMethod: text("payment_method"),
	gross: numeric({ precision: 10, scale: 2 }).notNull(),
	fee: numeric({ precision: 10, scale: 2 }).notNull(),
	net: numeric({ precision: 10, scale: 2 }).notNull(),
	feeBps: integer("fee_bps").notNull(),
	holdDays: integer("hold_days").notNull(),
	/** pending | available | refunded */
	status: text().default('pending').notNull(),
	paidAt: timestamp("paid_at", { withTimezone: true, mode: 'string' }).notNull(),
	releaseAt: timestamp("release_at", { withTimezone: true, mode: 'string' }),
	releasedAt: timestamp("released_at", { withTimezone: true, mode: 'string' }),
	/** NULL | requested | declined */
	refundState: text("refund_state"),
	refundRequestedAt: timestamp("refund_requested_at", { withTimezone: true, mode: 'string' }),
	refundRequestedBy: uuid("refund_requested_by"),
	refundReason: text("refund_reason"),
	refundedAt: timestamp("refunded_at", { withTimezone: true, mode: 'string' }),
	refundedBy: uuid("refunded_by"),
	refundReference: text("refund_reference"),
	refundReasonAdmin: text("refund_reason_admin"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("tallaby_pay_sales_order_purpose_key").on(table.orderId, table.purpose),
	unique("tallaby_pay_sales_easykash_ref_key").on(table.easykashRef),
	unique("tallaby_pay_sales_id_wallet_key").on(table.id, table.walletId),
	index("tallaby_pay_sales_store_paid_idx").using("btree", table.storeId, table.paidAt.desc()),
	index("tallaby_pay_sales_wallet_idx").using("btree", table.walletId),
	index("tallaby_pay_sales_seller_idx").using("btree", table.sellerId),
	index("tallaby_pay_sales_pending_idx").using("btree", table.paidAt).where(sql`status = 'pending'`),
	index("tallaby_pay_sales_refund_requested_idx").using("btree", table.refundRequestedAt).where(sql`refund_state = 'requested'`),
	foreignKey({ columns: [table.walletId, table.storeId], foreignColumns: [tallabyPayWallets.id, tallabyPayWallets.storeId], name: "tallaby_pay_sales_wallet_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "tallaby_pay_sales_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.orderId], foreignColumns: [orders.id], name: "tallaby_pay_sales_order_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.refundRequestedBy], foreignColumns: [users.id], name: "tallaby_pay_sales_refund_requested_by_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.refundedBy], foreignColumns: [users.id], name: "tallaby_pay_sales_refunded_by_fkey" }).onDelete("set null"),
	check("tallaby_pay_sales_purpose_check", sql`purpose IN ('order', 'deposit')`),
	check("tallaby_pay_sales_ref_check", sql`length(easykash_ref) BETWEEN 1 AND 200`),
	check("tallaby_pay_sales_amounts_check", sql`gross = fee + net AND fee >= 0 AND net >= 0 AND gross > 0`),
	check("tallaby_pay_sales_fee_bps_check", sql`fee_bps BETWEEN 0 AND 2000`),
	check("tallaby_pay_sales_hold_days_check", sql`hold_days BETWEEN 0 AND 60`),
	check("tallaby_pay_sales_status_check", sql`status IN ('pending', 'available', 'refunded')`),
	check("tallaby_pay_sales_refund_state_check", sql`refund_state IS NULL OR refund_state IN ('requested', 'declined')`),
	check("tallaby_pay_sales_released_check", sql`status <> 'available' OR released_at IS NOT NULL`),
	check("tallaby_pay_sales_refunded_check", sql`status <> 'refunded' OR refunded_at IS NOT NULL`),
]);

/** Withdrawal requests (0117 shape, per store; one open request per store). Logic: F-100e. */
export const tallabyPayPayouts = pgTable("tallaby_pay_payouts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	walletId: uuid("wallet_id").notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	/** instapay | bank | mobile_wallet */
	method: text().notNull(),
	/** Full destination. Server-only; never sent to the client unmasked. */
	destination: jsonb().$type<Record<string, unknown>>().notNull(),
	/** requested | paid | rejected | cancelled | reversed */
	status: text().default('requested').notNull(),
	reference: text(),
	rejectionReason: text("rejection_reason"),
	reviewedBy: uuid("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	reversedAt: timestamp("reversed_at", { withTimezone: true, mode: 'string' }),
	reversalReason: text("reversal_reason"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("tallaby_pay_payouts_id_wallet_key").on(table.id, table.walletId),
	uniqueIndex("tallaby_pay_payouts_one_open").using("btree", table.storeId).where(sql`status = 'requested'`),
	index("tallaby_pay_payouts_store_idx").using("btree", table.storeId, table.createdAt.desc()),
	index("tallaby_pay_payouts_status_idx").using("btree", table.status, table.createdAt),
	index("tallaby_pay_payouts_wallet_idx").using("btree", table.walletId),
	index("tallaby_pay_payouts_seller_idx").using("btree", table.sellerId),
	foreignKey({ columns: [table.walletId, table.storeId], foreignColumns: [tallabyPayWallets.id, tallabyPayWallets.storeId], name: "tallaby_pay_payouts_wallet_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "tallaby_pay_payouts_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.reviewedBy], foreignColumns: [users.id], name: "tallaby_pay_payouts_reviewed_by_fkey" }).onDelete("set null"),
	check("tallaby_pay_payouts_amount_check", sql`amount >= 1`),
	check("tallaby_pay_payouts_method_check", sql`method IN ('instapay', 'bank', 'mobile_wallet')`),
	check("tallaby_pay_payouts_destination_check", sql`jsonb_typeof(destination) = 'object'`),
	check("tallaby_pay_payouts_status_check", sql`status IN ('requested', 'paid', 'rejected', 'cancelled', 'reversed')`),
	check("tallaby_pay_payouts_paid_check", sql`status NOT IN ('paid', 'reversed') OR (reference IS NOT NULL AND reviewed_at IS NOT NULL)`),
	check("tallaby_pay_payouts_rejected_check", sql`status <> 'rejected' OR (rejection_reason IS NOT NULL AND reviewed_at IS NOT NULL)`),
	check("tallaby_pay_payouts_reversed_check", sql`status <> 'reversed' OR (reversed_at IS NOT NULL AND reversal_reason IS NOT NULL)`),
]);

/**
 * The append-only Tallaby Pay ledger (a trigger rejects UPDATE and DELETE).
 * Deltas are signed; the *_after columns come from the balance UPDATE … RETURNING.
 */
export const tallabyPayEntries = pgTable("tallaby_pay_entries", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	walletId: uuid("wallet_id").notNull(),
	storeId: uuid("store_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	saleId: uuid("sale_id"),
	payoutId: uuid("payout_id"),
	/** sale | release | refund | payout_reserve | payout_unreserve | payout | payout_reversal | adjustment */
	kind: text().notNull(),
	pendingDelta: numeric("pending_delta", { precision: 10, scale: 2 }).default('0').notNull(),
	availableDelta: numeric("available_delta", { precision: 10, scale: 2 }).default('0').notNull(),
	reservedDelta: numeric("reserved_delta", { precision: 10, scale: 2 }).default('0').notNull(),
	pendingAfter: numeric("pending_after", { precision: 10, scale: 2 }).notNull(),
	availableAfter: numeric("available_after", { precision: 10, scale: 2 }).notNull(),
	reservedAfter: numeric("reserved_after", { precision: 10, scale: 2 }).notNull(),
	referenceType: text("reference_type").notNull(),
	referenceId: text("reference_id").notNull(),
	description: text(),
	metadata: jsonb().$type<Record<string, unknown>>(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("tallaby_pay_entries_reference_key").on(table.kind, table.referenceType, table.referenceId),
	index("tallaby_pay_entries_wallet_created_idx").using("btree", table.walletId, table.createdAt.desc()),
	index("tallaby_pay_entries_seller_idx").using("btree", table.sellerId),
	index("tallaby_pay_entries_sale_idx").using("btree", table.saleId).where(sql`sale_id IS NOT NULL`),
	index("tallaby_pay_entries_payout_idx").using("btree", table.payoutId).where(sql`payout_id IS NOT NULL`),
	foreignKey({ columns: [table.walletId, table.storeId], foreignColumns: [tallabyPayWallets.id, tallabyPayWallets.storeId], name: "tallaby_pay_entries_wallet_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "tallaby_pay_entries_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.saleId, table.walletId], foreignColumns: [tallabyPaySales.id, tallabyPaySales.walletId], name: "tallaby_pay_entries_sale_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.payoutId, table.walletId], foreignColumns: [tallabyPayPayouts.id, tallabyPayPayouts.walletId], name: "tallaby_pay_entries_payout_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.createdBy], foreignColumns: [users.id], name: "tallaby_pay_entries_created_by_fkey" }).onDelete("set null"),
	check("tallaby_pay_entries_kind_check", sql`kind IN ('sale', 'release', 'refund', 'payout_reserve', 'payout_unreserve', 'payout', 'payout_reversal', 'adjustment')`),
	check("tallaby_pay_entries_deltas_check", sql`(kind = 'sale' AND pending_delta > 0 AND available_delta = 0 AND reserved_delta = 0) OR (kind = 'release' AND pending_delta < 0 AND available_delta = -pending_delta AND reserved_delta = 0) OR (kind = 'refund' AND reserved_delta = 0 AND ((pending_delta < 0 AND available_delta = 0) OR (pending_delta = 0 AND available_delta < 0))) OR (kind = 'payout_reserve' AND pending_delta = 0 AND available_delta = 0 AND reserved_delta > 0) OR (kind = 'payout_unreserve' AND pending_delta = 0 AND available_delta = 0 AND reserved_delta < 0) OR (kind = 'payout' AND pending_delta = 0 AND available_delta < 0 AND reserved_delta = available_delta) OR (kind = 'payout_reversal' AND pending_delta = 0 AND available_delta > 0 AND reserved_delta = 0) OR (kind = 'adjustment' AND reserved_delta = 0 AND (pending_delta <> 0 OR available_delta <> 0))`),
	check("tallaby_pay_entries_sale_ref_check", sql`kind NOT IN ('sale', 'release', 'refund') OR sale_id IS NOT NULL`),
	check("tallaby_pay_entries_payout_ref_check", sql`kind NOT IN ('payout_reserve', 'payout_unreserve', 'payout', 'payout_reversal') OR payout_id IS NOT NULL`),
	check("tallaby_pay_entries_adjustment_reason_check", sql`kind <> 'adjustment' OR length(btrim(coalesce(metadata->>'reason', ''))) > 0`),
	check("tallaby_pay_entries_after_check", sql`pending_after >= 0 AND reserved_after >= 0`),
	check("tallaby_pay_entries_reference_check", sql`length(reference_type) > 0 AND length(reference_id) > 0`),
]);

/** The account's legal identity for Tallaby Pay withdrawals (owner 2026-11-18). One per seller account. */
export const tallabyPayKyc = pgTable("tallaby_pay_kyc", {
	sellerId: uuid("seller_id").primaryKey().notNull(),
	legalName: text("legal_name").notNull(),
	/** national_id | commercial_register */
	idType: text("id_type").notNull(),
	idNumber: text("id_number").notNull(),
	/** submitted | verified | rejected */
	status: text().default('submitted').notNull(),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	verifiedAt: timestamp("verified_at", { withTimezone: true, mode: 'string' }),
	verifiedBy: uuid("verified_by"),
	rejectionReason: text("rejection_reason"),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("tallaby_pay_kyc_submitted_idx").using("btree", table.submittedAt).where(sql`status = 'submitted'`),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "tallaby_pay_kyc_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.verifiedBy], foreignColumns: [users.id], name: "tallaby_pay_kyc_verified_by_fkey" }).onDelete("set null"),
	check("tallaby_pay_kyc_legal_name_check", sql`length(btrim(legal_name)) BETWEEN 2 AND 200`),
	check("tallaby_pay_kyc_id_type_check", sql`id_type IN ('national_id', 'commercial_register')`),
	check("tallaby_pay_kyc_id_number_check", sql`CASE id_type WHEN 'national_id' THEN id_number ~ '^[0-9]{14}$' ELSE length(btrim(id_number)) BETWEEN 1 AND 40 END`),
	check("tallaby_pay_kyc_status_check", sql`status IN ('submitted', 'verified', 'rejected')`),
	check("tallaby_pay_kyc_verified_check", sql`status <> 'verified' OR verified_at IS NOT NULL`),
	check("tallaby_pay_kyc_rejected_check", sql`status <> 'rejected' OR rejection_reason IS NOT NULL`),
]);

// ---------------------------------------------------------------------------
// WhatsApp order notifications (0180, ROADMAP.md F-109, docs/whatsapp.md §3).
// All server-only: RLS on, no policies. Pure rules in @workspace/lib/whatsapp.
// ---------------------------------------------------------------------------

/** The admin's WhatsApp settings: a single row (id = 1). Server-only: RLS on, no policies. */
export const whatsappSettings = pgTable("whatsapp_settings", {
	id: integer().default(1).primaryKey().notNull(),
	enabled: boolean().default(false).notNull(),
	storesDefaultOn: boolean("stores_default_on").default(true).notNull(),
	/** What a seller pays per message, in US cents. 0 = free (D3). */
	sellerPriceUsdCents: integer("seller_price_usd_cents").default(0).notNull(),
	/** Micro-USD per message by Meta pricing category: { utility, authentication, marketing, service }. */
	metaRateMicros: jsonb("meta_rate_micros").$type<Record<string, number>>().default({ utility: 3600, authentication: 3600, marketing: 64400, service: 3600 }).notNull(),
	/** Global per-event switch (WHATSAPP_EVENTS). */
	eventsEnabled: text("events_enabled").array().default(["order_placed"]).notNull(),
	/** The active sending provider: 'meta' | 'twilio' (0194). */
	provider: text().default('twilio').notNull(),
	/** Twilio's per-message fee in micro-USD (0194, default $0.005). */
	twilioFeeMicros: integer("twilio_fee_micros").default(5000).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedBy: uuid("updated_by"),
}, (table) => [
	foreignKey({ columns: [table.updatedBy], foreignColumns: [users.id], name: "whatsapp_settings_updated_by_fkey" }).onDelete("set null"),
	check("whatsapp_settings_provider_check", sql`provider IN ('meta', 'twilio')`),
	check("whatsapp_settings_twilio_fee_check", sql`twilio_fee_micros >= 0`),
	check("whatsapp_settings_singleton_check", sql`id = 1`),
	check("whatsapp_settings_price_check", sql`seller_price_usd_cents >= 0`),
	check("whatsapp_settings_rates_check", sql`jsonb_typeof(meta_rate_micros) = 'object'`),
	check("whatsapp_settings_events_check", sql`events_enabled <@ ARRAY['order_placed', 'order_confirmed', 'order_shipped', 'order_out_for_delivery', 'order_delivered', 'order_cancelled']`),
]);

/** A store's WhatsApp on/off and chosen events. No row = the admin default. Server-only: RLS on, no policies. */
export const storeWhatsappSettings = pgTable("store_whatsapp_settings", {
	storeId: uuid("store_id").primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	enabled: boolean().default(false).notNull(),
	events: text().array().default(["order_placed", "order_confirmed", "order_shipped", "order_out_for_delivery", "order_delivered", "order_cancelled"]).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_whatsapp_settings_seller_idx").using("btree", table.sellerId),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_whatsapp_settings_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_whatsapp_settings_seller_id_fkey" }).onDelete("cascade"),
	check("store_whatsapp_settings_events_check", sql`events <@ ARRAY['order_placed', 'order_confirmed', 'order_shipped', 'order_out_for_delivery', 'order_delivered', 'order_cancelled']`),
]);

/**
 * The order emails app per store (0202, ROADMAP.md F-127). No row = installed,
 * confirmation on. Its paid status pack is a store_app_installs row.
 * Server-only: RLS on, no policies.
 */
export const storeOrderEmailSettings = pgTable("store_order_email_settings", {
	storeId: uuid("store_id").primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	enabled: boolean().default(true).notNull(),
	confirmation: boolean().default(true).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_order_email_settings_seller_idx").using("btree", table.sellerId),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_order_email_settings_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_order_email_settings_seller_id_fkey" }).onDelete("cascade"),
]);

/**
 * Customers of a store who get no order messages, by email or WhatsApp (0202).
 * Same customer_key as storeCustomerNotes. Server-only: RLS on, no policies.
 */
export const storeMessageMutes = pgTable("store_message_mutes", {
	storeId: uuid("store_id").notNull(),
	customerKey: text("customer_key").notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.storeId, table.customerKey], name: "store_message_mutes_pkey" }),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_message_mutes_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.createdBy], foreignColumns: [users.id], name: "store_message_mutes_created_by_fkey" }).onDelete("set null"),
	check("store_message_mutes_key_format", sql`customer_key ~ '^p:[0-9]{6,20}$' OR customer_key ~ '^u:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'`),
]);

/** Consent and opt-out per phone (E.164 digits, no '+'); opt-out is global. Server-only: RLS on, no policies. */
export const whatsappContacts = pgTable("whatsapp_contacts", {
	phone: text().primaryKey().notNull(),
	/** Meta business-scoped user id (BSUID). */
	waUserId: text("wa_user_id"),
	optedInAt: timestamp("opted_in_at", { withTimezone: true, mode: 'string' }),
	optedOutAt: timestamp("opted_out_at", { withTimezone: true, mode: 'string' }),
	/** 'checkout' */
	optInSource: text("opt_in_source"),
	consentVersion: text("consent_version"),
	lastStoreId: uuid("last_store_id"),
	/** Opens the 24 h service window. */
	lastInboundAt: timestamp("last_inbound_at", { withTimezone: true, mode: 'string' }),
	/** STOP sent to the reminder number (0221): no cart reminders; order messages go on. */
	marketingOptedOutAt: timestamp("marketing_opted_out_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("whatsapp_contacts_wa_user_id_idx").using("btree", table.waUserId).where(sql`wa_user_id IS NOT NULL`),
	index("whatsapp_contacts_last_store_idx").using("btree", table.lastStoreId).where(sql`last_store_id IS NOT NULL`),
	foreignKey({ columns: [table.lastStoreId], foreignColumns: [stores.id], name: "whatsapp_contacts_last_store_id_fkey" }).onDelete("set null"),
	check("whatsapp_contacts_phone_check", sql`phone ~ '^[1-9][0-9]{7,14}$'`),
	check("whatsapp_contacts_opt_in_source_check", sql`opt_in_source IS NULL OR opt_in_source IN ('checkout')`),
	check("whatsapp_contacts_wa_user_id_check", sql`wa_user_id IS NULL OR char_length(wa_user_id) BETWEEN 1 AND 200`),
	check("whatsapp_contacts_consent_version_check", sql`consent_version IS NULL OR char_length(consent_version) BETWEEN 1 AND 50`),
]);

/**
 * The WhatsApp outbox and history. `dedupe_key` = `order:<orderId>:<event>` or
 * `reply:<inboundWamid>`; status only moves forward (canAdvanceStatus).
 * Server-only: RLS on, no policies.
 */
export const whatsappMessages = pgTable("whatsapp_messages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** Set on every order event; may be null only on a `reply`. */
	sellerId: uuid("seller_id"),
	storeId: uuid("store_id"),
	orderId: uuid("order_id"),
	/** WhatsAppEvent | 'reply' */
	event: text().notNull(),
	dedupeKey: text("dedupe_key").notNull(),
	toPhone: text("to_phone").notNull(),
	/** 'ar' | 'en' */
	locale: text().default('ar').notNull(),
	/** 'template' | 'text' */
	kind: text().default('template').notNull(),
	templateName: text("template_name"),
	templateLanguage: text("template_language"),
	/** The rendered parameters (no secrets). */
	payload: jsonb().$type<Record<string, unknown>>().default({}).notNull(),
	/** queued | sending | sent | delivered | read | failed | skipped | unknown */
	status: text().default('queued').notNull(),
	attempts: integer().default(0).notNull(),
	nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	claimedAt: timestamp("claimed_at", { withTimezone: true, mode: 'string' }),
	wamid: text(),
	errorCode: integer("error_code"),
	errorTitle: text("error_title"),
	errorDetail: text("error_detail"),
	pricingCategory: text("pricing_category"),
	pricingType: text("pricing_type"),
	/** Meta's cost in micro-USD, set from a paid status webhook. */
	metaCostMicros: integer("meta_cost_micros"),
	/** What the seller was charged, in US cents (0 for now). */
	priceUsdCents: integer("price_usd_cents").default(0).notNull(),
	/** The provider that sent this row: 'meta' | 'twilio' (0194). */
	provider: text().default('meta').notNull(),
	/** That provider's own fee in micro-USD (0194; Twilio's fee, 0 for Meta). */
	providerFeeMicros: integer("provider_fee_micros").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
	deliveredAt: timestamp("delivered_at", { withTimezone: true, mode: 'string' }),
	readAt: timestamp("read_at", { withTimezone: true, mode: 'string' }),
	failedAt: timestamp("failed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	unique("whatsapp_messages_dedupe_key_key").on(table.dedupeKey),
	unique("whatsapp_messages_wamid_key").on(table.wamid),
	index("whatsapp_messages_queued_idx").using("btree", table.nextAttemptAt).where(sql`status = 'queued'`),
	index("whatsapp_messages_store_created_idx").using("btree", table.storeId, table.createdAt.desc()),
	index("whatsapp_messages_status_created_idx").using("btree", table.status, table.createdAt.desc()),
	index("whatsapp_messages_order_idx").using("btree", table.orderId).where(sql`order_id IS NOT NULL`),
	index("whatsapp_messages_seller_offline_created_idx").using("btree", table.createdAt).where(sql`event = 'seller_store_offline'`),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "whatsapp_messages_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "whatsapp_messages_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.orderId], foreignColumns: [orders.id], name: "whatsapp_messages_order_id_fkey" }).onDelete("cascade"),
	// 0205: the seller event (F-138) names its seller and no order. 0221: a cart reminder (F-158) names its seller and store and no order.
	check("whatsapp_messages_event_check", sql`event IN ('order_placed', 'order_confirmed', 'order_shipped', 'order_out_for_delivery', 'order_delivered', 'order_cancelled', 'reply', 'seller_store_offline', 'cart_reminder')`),
	check("whatsapp_messages_order_event_check", sql`event = 'reply' OR (event = 'seller_store_offline' AND seller_id IS NOT NULL AND order_id IS NULL) OR (event = 'cart_reminder' AND seller_id IS NOT NULL AND store_id IS NOT NULL AND order_id IS NULL) OR (event <> 'cart_reminder' AND seller_id IS NOT NULL AND store_id IS NOT NULL AND order_id IS NOT NULL)`),
	check("whatsapp_messages_dedupe_key_check", sql`char_length(dedupe_key) BETWEEN 1 AND 200`),
	check("whatsapp_messages_to_phone_check", sql`to_phone ~ '^[1-9][0-9]{7,14}$'`),
	check("whatsapp_messages_locale_check", sql`locale IN ('ar', 'en')`),
	check("whatsapp_messages_kind_check", sql`kind IN ('template', 'text')`),
	check("whatsapp_messages_template_check", sql`kind <> 'template' OR (template_name IS NOT NULL AND template_language IS NOT NULL)`),
	check("whatsapp_messages_payload_check", sql`jsonb_typeof(payload) = 'object' AND octet_length(payload::text) <= 16384`),
	check("whatsapp_messages_status_check", sql`status IN ('queued', 'sending', 'sent', 'delivered', 'read', 'failed', 'skipped', 'unknown')`),
	check("whatsapp_messages_attempts_check", sql`attempts BETWEEN 0 AND 100`),
	check("whatsapp_messages_error_title_check", sql`error_title IS NULL OR char_length(error_title) <= 500`),
	check("whatsapp_messages_error_detail_check", sql`error_detail IS NULL OR char_length(error_detail) <= 2000`),
	check("whatsapp_messages_meta_cost_check", sql`meta_cost_micros IS NULL OR meta_cost_micros >= 0`),
	check("whatsapp_messages_price_check", sql`price_usd_cents >= 0`),
	check("whatsapp_messages_provider_check", sql`provider IN ('meta', 'twilio')`),
	check("whatsapp_messages_provider_fee_check", sql`provider_fee_micros >= 0`),
]);

/** Inbound WhatsApp messages, deduped by Meta's wamid; kept 90 days. Server-only: RLS on, no policies. */
export const whatsappInbound = pgTable("whatsapp_inbound", {
	wamid: text().primaryKey().notNull(),
	fromPhone: text("from_phone"),
	waUserId: text("wa_user_id"),
	type: text().notNull(),
	contextWamid: text("context_wamid"),
	/** Capped at 1000 chars; data, never instructions or HTML. */
	body: text(),
	/** confirm | cancel | stop | other */
	action: text().default('other').notNull(),
	orderId: uuid("order_id"),
	/** confirmed | cancelled | already | refused | not_found | opted_out | ignored */
	result: text(),
	/** 'meta' | 'twilio' (0194) */
	provider: text().default('meta').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("whatsapp_inbound_created_idx").using("btree", table.createdAt),
	index("whatsapp_inbound_order_idx").using("btree", table.orderId).where(sql`order_id IS NOT NULL`),
	foreignKey({ columns: [table.orderId], foreignColumns: [orders.id], name: "whatsapp_inbound_order_id_fkey" }).onDelete("set null"),
	check("whatsapp_inbound_sender_check", sql`num_nonnulls(from_phone, wa_user_id) >= 1`),
	check("whatsapp_inbound_from_phone_check", sql`from_phone IS NULL OR from_phone ~ '^[1-9][0-9]{7,14}$'`),
	check("whatsapp_inbound_type_check", sql`char_length(type) BETWEEN 1 AND 50`),
	check("whatsapp_inbound_body_check", sql`body IS NULL OR char_length(body) <= 1000`),
	check("whatsapp_inbound_action_check", sql`action IN ('confirm', 'cancel', 'stop', 'other')`),
	check("whatsapp_inbound_result_check", sql`result IS NULL OR result IN ('confirmed', 'cancelled', 'already', 'refused', 'not_found', 'opted_out', 'ignored')`),
	check("whatsapp_inbound_provider_check", sql`provider IN ('meta', 'twilio')`),
]);

/** Meta's state of each code template × language, for Admin. Server-only: RLS on, no policies. */
export const whatsappTemplates = pgTable("whatsapp_templates", {
	/** 'meta' | 'twilio' (0194) */
	provider: text().default('meta').notNull(),
	name: text().notNull(),
	/** 'ar' | 'en' */
	language: text().notNull(),
	metaTemplateId: text("meta_template_id"),
	category: text(),
	/** not_submitted | pending | approved | rejected | paused | disabled */
	status: text().default('not_submitted').notNull(),
	rejectedReason: text("rejected_reason"),
	quality: text(),
	syncedAt: timestamp("synced_at", { withTimezone: true, mode: 'string' }),
	/** Twilio's Content SID (HX + 32 hex); null for Meta rows (0194). */
	contentSid: text("content_sid"),
}, (table) => [
	primaryKey({ columns: [table.provider, table.name, table.language], name: "whatsapp_templates_pkey" }),
	check("whatsapp_templates_provider_check", sql`provider IN ('meta', 'twilio')`),
	check("whatsapp_templates_content_sid_check", sql`content_sid IS NULL OR content_sid ~ '^HX[0-9a-fA-F]{32}$'`),
	check("whatsapp_templates_name_check", sql`name ~ '^[a-z0-9_]{1,512}$'`),
	check("whatsapp_templates_language_check", sql`language IN ('ar', 'en')`),
	check("whatsapp_templates_status_check", sql`status IN ('not_submitted', 'pending', 'approved', 'rejected', 'paused', 'disabled')`),
]);

/**
 * Tallaby Souq product exclusions (0195; docs/plans/souq-marketplace.md §8, D8).
 * Products are listed by default; a row hides one product of one store. `hiddenBy`
 * 'seller' = the seller's switch (they can turn it back on), 'admin' = Tallaby
 * hid it (the seller can't undo it). A trigger checks the product is in that
 * store of that seller. Server-only: RLS on, no policies.
 */
export const souqProductExclusions = pgTable("souq_product_exclusions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	productId: uuid("product_id").notNull(),
	/** 'seller' | 'admin' */
	hiddenBy: text("hidden_by").default('seller').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("souq_product_exclusions_store_product_key").using("btree", table.storeId, table.productId),
	index("souq_product_exclusions_product_idx").using("btree", table.productId),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "souq_product_exclusions_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "souq_product_exclusions_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "souq_product_exclusions_product_id_fkey" }).onDelete("cascade"),
	check("souq_product_exclusions_hidden_by_check", sql`hidden_by IN ('seller', 'admin')`),
]);

/**
 * Tallaby Souq store exclusions (0195; F-118h): Admin hid the whole store from
 * Souq. Only Admin writes it. Server-only: RLS on, no policies.
 */
export const souqStoreExclusions = pgTable("souq_store_exclusions", {
	storeId: uuid("store_id").primaryKey().notNull(),
	/** Always 'admin'. */
	hiddenBy: text("hidden_by").default('admin').notNull(),
	reason: text(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "souq_store_exclusions_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.createdBy], foreignColumns: [users.id], name: "souq_store_exclusions_created_by_fkey" }).onDelete("set null"),
	check("souq_store_exclusions_hidden_by_check", sql`hidden_by = 'admin'`),
	check("souq_store_exclusions_reason_check", sql`reason IS NULL OR char_length(reason) <= 500`),
]);

/**
 * What Tallaby Souq lists, as ids (0218; docs/plans/redis.md §3). The backend
 * rewrites both tables every 5 minutes; the catalog reads everything else about
 * a store or product live. Server-only: RLS on, no policies.
 */
export const souqListedStores = pgTable("souq_listed_stores", {
	storeId: uuid("store_id").primaryKey().notNull(),
}, (table) => [
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "souq_listed_stores_store_id_fkey" }).onDelete("cascade"),
]);

export const souqListedProducts = pgTable("souq_listed_products", {
	productId: uuid("product_id").primaryKey().notNull(),
	storeId: uuid("store_id").notNull(),
}, (table) => [
	index("souq_listed_products_store_idx").using("btree", table.storeId),
	foreignKey({ columns: [table.productId], foreignColumns: [products.id], name: "souq_listed_products_product_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "souq_listed_products_store_id_fkey" }).onDelete("cascade"),
]);

/** One row (id 1): when the two tables above were last written (0218). */
export const souqListingRefresh = pgTable("souq_listing_refresh", {
	id: smallint().default(1).primaryKey().notNull(),
	refreshedAt: timestamp("refreshed_at", { withTimezone: true, mode: 'string' }).notNull(),
}, () => [
	check("souq_listing_refresh_one_row", sql`id = 1`),
]);

/**
 * A store's webhooks (0198, ROADMAP.md F-17c): addresses Tallaby posts order
 * and product events to, up to 5 per store (in code). `secretEncrypted` is the
 * signing secret under INTEGRATIONS_ENCRYPTION_KEY. Server-only: RLS on, no policies.
 */
export const storeWebhooks = pgTable("store_webhooks", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	url: text().notNull(),
	/** 'order.created' | 'order.updated' | 'product.created' | 'product.updated' | 'product.deleted' */
	events: text().array().notNull(),
	/** Orders are sent with the customer's name, phone and address. */
	includeCustomer: boolean("include_customer").default(false).notNull(),
	secretEncrypted: text("secret_encrypted").notNull(),
	createdBy: uuid("created_by"),
	/** The API key's grant, when a key made it: revoking it turns the webhook off (trigger). */
	createdGrantId: uuid("created_grant_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** Off since; null = on. */
	disabledAt: timestamp("disabled_at", { withTimezone: true, mode: 'string' }),
	/** 'seller' | 'failures' (3 days of only failures) | 'key_stopped' (the API key that made it was stopped) */
	disabledReason: text("disabled_reason"),
	/** First failure since the last success. */
	failingSince: timestamp("failing_since", { withTimezone: true, mode: 'string' }),
	lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true, mode: 'string' }),
	lastSuccessAt: timestamp("last_success_at", { withTimezone: true, mode: 'string' }),
	lastStatus: integer("last_status"),
	lastError: text("last_error"),
}, (table) => [
	index("store_webhooks_store_idx").using("btree", table.storeId, table.createdAt),
	index("store_webhooks_seller_idx").using("btree", table.sellerId),
	index("store_webhooks_grant_idx").using("btree", table.createdGrantId).where(sql`created_grant_id IS NOT NULL`),
	foreignKey({ columns: [table.createdGrantId], foreignColumns: [agentGrants.id], name: "store_webhooks_created_grant_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_webhooks_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_webhooks_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.createdBy], foreignColumns: [users.id], name: "store_webhooks_created_by_fkey" }).onDelete("set null"),
	check("store_webhooks_url_check", sql`url LIKE 'https://%' AND char_length(url) <= 2000`),
	check("store_webhooks_events_check", sql`cardinality(events) BETWEEN 1 AND 5 AND events <@ ARRAY['order.created', 'order.updated', 'product.created', 'product.updated', 'product.deleted']::text[]`),
	check("store_webhooks_disabled_reason_check", sql`(disabled_at IS NULL AND disabled_reason IS NULL) OR (disabled_at IS NOT NULL AND disabled_reason IS NOT NULL AND disabled_reason IN ('seller', 'failures', 'key_stopped'))`),
	check("store_webhooks_last_error_length", sql`last_error IS NULL OR char_length(last_error) <= 200`),
]);

/**
 * Webhook outbox and delivery state (0198, F-17c): one row per webhook and
 * event, written by triggers on orders, order_items, shipments, products and
 * product_variants, sent by the backend's worker, kept 30 days. The payload is
 * built when it is sent, never stored. Server-only: RLS on, no policies.
 */
export const storeWebhookEvents = pgTable("store_webhook_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	webhookId: uuid("webhook_id").notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	/** One of the webhook's events, or 'webhook.test'. */
	type: text().notNull(),
	/** The order or product; no foreign key (the row outlives a deleted product). */
	resourceId: uuid("resource_id"),
	/** Only for product.deleted: { id, sku }. */
	data: jsonb().$type<Record<string, unknown>>(),
	dedupeKey: text("dedupe_key").notNull(),
	/** 'pending' | 'sending' | 'delivered' | 'failed' | 'skipped' */
	status: text().default('pending').notNull(),
	attempts: smallint().default(0).notNull(),
	nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	claimedAt: timestamp("claimed_at", { withTimezone: true, mode: 'string' }),
	lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true, mode: 'string' }),
	deliveredAt: timestamp("delivered_at", { withTimezone: true, mode: 'string' }),
	responseStatus: integer("response_status"),
	/** First 1 KB of the last answer. */
	responseBody: text("response_body"),
	error: text(),
	durationMs: integer("duration_ms"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_webhook_events_dedupe_key").using("btree", table.webhookId, table.dedupeKey),
	index("store_webhook_events_due_idx").using("btree", table.webhookId, sql`(type LIKE 'product.%')`, table.nextAttemptAt).where(sql`status = 'pending'`),
	index("store_webhook_events_waiting_idx").using("btree", table.webhookId, table.resourceId),
	index("store_webhook_events_sending_idx").using("btree", table.claimedAt).where(sql`status = 'sending'`),
	index("store_webhook_events_webhook_created_idx").using("btree", table.webhookId, table.createdAt.desc()),
	index("store_webhook_events_created_idx").using("btree", table.createdAt),
	index("store_webhook_events_store_idx").using("btree", table.storeId),
	index("store_webhook_events_seller_idx").using("btree", table.sellerId),
	foreignKey({ columns: [table.webhookId], foreignColumns: [storeWebhooks.id], name: "store_webhook_events_webhook_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_webhook_events_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_webhook_events_store_id_fkey" }).onDelete("cascade"),
	check("store_webhook_events_type_check", sql`type IN ('order.created', 'order.updated', 'product.created', 'product.updated', 'product.deleted', 'webhook.test')`),
	check("store_webhook_events_status_check", sql`status IN ('pending', 'sending', 'delivered', 'failed', 'skipped')`),
	check("store_webhook_events_attempts_check", sql`attempts >= 0`),
	check("store_webhook_events_text_length", sql`char_length(dedupe_key) BETWEEN 1 AND 200 AND (error IS NULL OR char_length(error) <= 200) AND (response_body IS NULL OR char_length(response_body) <= 1024)`),
]);

/**
 * Photos a seller's API keys and assistants made Tallaby download on a day
 * (0198, F-17a): the durable daily limit on count and bytes. Server-only: RLS on, no policies.
 */
export const sellerImageImports = pgTable("seller_image_imports", {
	sellerId: uuid("seller_id").notNull(),
	day: date({ mode: "string" }).notNull(),
	images: integer().default(0).notNull(),
	bytes: bigint({ mode: "number" }).default(0).notNull(),
}, (table) => [
	primaryKey({ columns: [table.sellerId, table.day], name: "seller_image_imports_pkey" }),
	index("seller_image_imports_day_idx").using("btree", table.day),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "seller_image_imports_seller_id_fkey" }).onDelete("cascade"),
	check("seller_image_imports_counts_check", sql`images >= 0 AND bytes >= 0`),
]);

/**
 * Tallaby Mate's question log (0204, ROADMAP.md F-135c, docs/plans/tallaby-mate.md
 * §5.4): one row per question, its intent, answer, docs pages, point and 👍/👎.
 * Kept 90 days. Server-only: RLS on, no policies.
 */
export const mateQuestions = pgTable("mate_questions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id"),
	userId: uuid("user_id"),
	/** 'ar' | 'en' */
	locale: text().notNull(),
	pagePath: text("page_path"),
	/** 'help' | 'health' | 'canned' | 'off_topic' */
	intent: text().notNull(),
	question: text().notNull(),
	answer: text(),
	docPaths: text("doc_paths").array().default([]).notNull(),
	charged: boolean().default(false).notNull(),
	cached: boolean().default(false).notNull(),
	/** -1, 0 or 1. */
	feedback: smallint().default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("mate_questions_created_idx").using("btree", table.createdAt),
	index("mate_questions_seller_created_idx").using("btree", table.sellerId, table.createdAt),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "mate_questions_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "mate_questions_store_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "mate_questions_user_id_fkey" }).onDelete("set null"),
	check("mate_questions_locale_check", sql`locale IN ('ar', 'en')`),
	check("mate_questions_intent_check", sql`intent IN ('help', 'health', 'canned', 'off_topic')`),
	check("mate_questions_feedback_check", sql`feedback IN (-1, 0, 1)`),
	check("mate_questions_text_length", sql`char_length(question) <= 500 AND (answer IS NULL OR char_length(answer) <= 2000) AND (page_path IS NULL OR char_length(page_path) <= 300)`),
]);

/**
 * Settings › Delete account (0207): one row per request. The account is
 * soft-deleted at once and its purge is due at `purge_after` (30 days later);
 * the purge itself is a later, owner-approved step. No foreign key on
 * seller_id, so the row outlives the purge. One `pending` row per seller.
 * Server-only: RLS on, no policies.
 */
export const sellerAccountDeletions = pgTable("seller_account_deletions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	email: text().notNull(),
	requestedAt: timestamp("requested_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	purgeAfter: timestamp("purge_after", { withTimezone: true, mode: 'string' }).notNull(),
	/** 'pending' | 'cancelled' | 'purged' */
	status: text().default('pending').notNull(),
	cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: 'string' }),
	purgedAt: timestamp("purged_at", { withTimezone: true, mode: 'string' }),
	/** The stores this request took offline, so a cancel restores exactly those. */
	storesUnpublished: uuid("stores_unpublished").array().default(sql`'{}'::uuid[]`).notNull(),
}, (table) => [
	uniqueIndex("seller_account_deletions_one_pending").using("btree", table.sellerId).where(sql`status = 'pending'`),
	index("seller_account_deletions_purge_after_idx").using("btree", table.purgeAfter).where(sql`status = 'pending'`),
	check("seller_account_deletions_status_check", sql`status IN ('pending', 'cancelled', 'purged')`),
	check("seller_account_deletions_email_length", sql`char_length(email) BETWEEN 1 AND 320`),
	check("seller_account_deletions_purge_after_check", sql`purge_after > requested_at`),
]);

/**
 * The codes that confirm Settings › Delete account (0207): only an HMAC of the
 * code, its expiry and the wrong tries. Server-only: RLS on, no policies.
 */
export const sellerAccountDeletionCodes = pgTable("seller_account_deletion_codes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	codeHash: text("code_hash").notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	attempts: smallint().default(0).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("seller_account_deletion_codes_seller_idx").using("btree", table.sellerId, table.createdAt.desc()),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "seller_account_deletion_codes_seller_id_fkey" }).onDelete("cascade"),
	check("seller_account_deletion_codes_attempts_check", sql`attempts BETWEEN 0 AND 100`),
	check("seller_account_deletion_codes_hash_length", sql`char_length(code_hash) BETWEEN 1 AND 200`),
]);

/**
 * Shared storefront UI words of each extra store language (0210, F-144a):
 * one row per language and message key, filled by AI or Admin. Platform data
 * (no seller or store); ar/en are code messages and never stored here.
 * Server-only: RLS on, no policies.
 */
export const storefrontUiTranslations = pgTable("storefront_ui_translations", {
	locale: text().notNull(),
	key: text().notNull(),
	value: text().notNull(),
	/** Hash of the source text the value was made from, so a changed source is filled again. */
	sourceHash: text("source_hash").notNull(),
	/** 'ai' | 'admin' */
	origin: text().default('ai').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.locale, table.key], name: "storefront_ui_translations_pkey" }),
	check("storefront_ui_translations_locale_check", sql`locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$' AND locale NOT IN ('ar', 'en')`),
	check("storefront_ui_translations_key_length", sql`char_length(key) BETWEEN 1 AND 200`),
	check("storefront_ui_translations_value_length", sql`char_length(value) <= 4000`),
	check("storefront_ui_translations_origin_check", sql`origin IN ('ai', 'admin')`),
]);

/**
 * Readiness of each extra store language's storefront UI words (0210,
 * F-144a) and the unique claim of the job that fills them; a language is
 * shown only once `ready`. Server-only: RLS on, no policies.
 */
export const storefrontUiLanguages = pgTable("storefront_ui_languages", {
	locale: text().primaryKey().notNull(),
	/** 'pending' | 'running' | 'ready' | 'failed' */
	status: text().default('pending').notNull(),
	sourceSetHash: text("source_set_hash"),
	keyCount: integer("key_count").default(0).notNull(),
	attempts: integer().default(0).notNull(),
	claimedAt: timestamp("claimed_at", { withTimezone: true, mode: 'string' }),
	readyAt: timestamp("ready_at", { withTimezone: true, mode: 'string' }),
	requestedBySellerId: uuid("requested_by_seller_id"),
	lastError: text("last_error"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({ columns: [table.requestedBySellerId], foreignColumns: [sellers.id], name: "storefront_ui_languages_requested_by_seller_id_fkey" }).onDelete("set null"),
	check("storefront_ui_languages_locale_check", sql`locale ~ '^[a-z]{2,3}$' AND locale NOT IN ('ar', 'en')`),
	check("storefront_ui_languages_status_check", sql`status IN ('pending', 'running', 'ready', 'failed')`),
	check("storefront_ui_languages_last_error_length", sql`char_length(last_error) <= 500`),
]);

/**
 * Per-store staff (0212, ROADMAP.md F-09b): one row per store and email. The
 * owner (seller_id = stores.seller_id, guard trigger) adds an email with a
 * role; user_id is set when that email's confirmed user is linked. Roles and
 * permissions live in @workspace/lib/staff. Ended rows ('removed' | 'left')
 * stay as history. Server-only: RLS on, no policies.
 */
export const storeStaff = pgTable("store_staff", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** The store owner's seller id. */
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id").notNull(),
	/** Lower-case, never changes on a row. */
	email: text().notNull(),
	/** NULL until the email's confirmed user is linked. */
	userId: uuid("user_id"),
	/** 'manager' | 'orders' | 'products' | 'website' | 'media_buyer' */
	role: text().notNull(),
	/** The switches the owner chose for this person (0234, F-196); NULL = the role's. */
	permissions: text().array(),
	/** 'pending' | 'active' | 'removed' | 'left' */
	status: text().default('pending').notNull(),
	addedBy: uuid("added_by"),
	linkedAt: timestamp("linked_at", { withTimezone: true, mode: 'string' }),
	endedAt: timestamp("ended_at", { withTimezone: true, mode: 'string' }),
	endedBy: uuid("ended_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_staff_store_email_open_key").using("btree", table.storeId, table.email).where(sql`status IN ('pending', 'active')`),
	uniqueIndex("store_staff_store_user_open_key").using("btree", table.storeId, table.userId).where(sql`status IN ('pending', 'active') AND user_id IS NOT NULL`),
	index("store_staff_user_active_idx").using("btree", table.userId).where(sql`status = 'active'`),
	index("store_staff_email_pending_idx").using("btree", table.email).where(sql`status = 'pending'`),
	index("store_staff_seller_idx").using("btree", table.sellerId),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "store_staff_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "store_staff_store_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "store_staff_user_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.addedBy], foreignColumns: [users.id], name: "store_staff_added_by_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.endedBy], foreignColumns: [users.id], name: "store_staff_ended_by_fkey" }).onDelete("set null"),
	check("store_staff_email_check", sql`email = lower(email) AND char_length(email) BETWEEN 3 AND 254`),
	check("store_staff_role_check", sql`role IN ('manager', 'orders', 'products', 'website', 'media_buyer')`),
	check("store_staff_permissions_size", sql`permissions IS NULL OR cardinality(permissions) <= 60`),
	check("store_staff_status_check", sql`status IN ('pending', 'active', 'removed', 'left')`),
	check("store_staff_active_has_user", sql`status <> 'active' OR user_id IS NOT NULL`),
	check("store_staff_not_owner", sql`user_id IS NULL OR user_id <> seller_id`),
]);

/**
 * Who did what in a seller's account (0212, F-09b): staff management now,
 * every staff write later. Written by server code in the same transaction as
 * the change; metadata is a small object, never tokens or secrets.
 * Server-only: RLS on, no policies.
 */
export const sellerAuditLog = pgTable("seller_audit_log", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").notNull(),
	storeId: uuid("store_id"),
	actorUserId: uuid("actor_user_id"),
	/** 'owner' | 'staff' | 'system' */
	actorKind: text("actor_kind").notNull(),
	action: text().notNull(),
	targetType: text("target_type"),
	targetId: text("target_id"),
	metadata: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("seller_audit_log_seller_created_idx").using("btree", table.sellerId, table.createdAt.desc()),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "seller_audit_log_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "seller_audit_log_store_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.actorUserId], foreignColumns: [users.id], name: "seller_audit_log_actor_user_id_fkey" }).onDelete("set null"),
	check("seller_audit_log_actor_kind_check", sql`actor_kind IN ('owner', 'staff', 'system')`),
	check("seller_audit_log_action_length", sql`char_length(action) BETWEEN 1 AND 80`),
	check("seller_audit_log_target_length", sql`(target_type IS NULL OR char_length(target_type) <= 40) AND (target_id IS NULL OR char_length(target_id) <= 80)`),
	check("seller_audit_log_metadata_check", sql`jsonb_typeof(metadata) = 'object' AND pg_column_size(metadata) <= 4096`),
]);

/**
 * Follow-up work written in the same transaction as the change it follows
 * (0219, docs/plans/redis-bullmq.md §8.1): an order's emails, WhatsApp message
 * and download links. Written and claimed only through `@workspace/db/outbox`.
 * Payloads hold ids and small options, never personal data. Server-only: RLS
 * on, no policies.
 */
export const jobOutbox = pgTable("job_outbox", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** An `OutboxKind`. */
	kind: text().notNull(),
	/** What the work is about, e.g. the order; no foreign key. */
	refId: uuid("ref_id").notNull(),
	sellerId: uuid("seller_id"),
	storeId: uuid("store_id"),
	payload: jsonb().$type<Record<string, unknown>>().default({}).notNull(),
	dedupeKey: text("dedupe_key").notNull(),
	/** 'pending' | 'queued' (handed to BullMQ) | 'running' | 'done' | 'failed' */
	status: text().default('pending').notNull(),
	attempts: smallint().default(0).notNull(),
	/** The token of the current claim. */
	claims: integer().default(0).notNull(),
	runAt: timestamp("run_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lockedUntil: timestamp("locked_until", { withTimezone: true, mode: 'string' }),
	/** Why finished work did nothing, e.g. 'no_email'. */
	result: text(),
	lastError: text("last_error"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	finishedAt: timestamp("finished_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	uniqueIndex("job_outbox_dedupe_key").using("btree", table.dedupeKey),
	index("job_outbox_due_idx").using("btree", table.runAt).where(sql`status = 'pending'`),
	index("job_outbox_locked_idx").using("btree", table.lockedUntil).where(sql`status IN ('queued', 'running')`),
	index("job_outbox_failed_idx").using("btree", table.finishedAt.desc()).where(sql`status = 'failed'`),
	index("job_outbox_finished_idx").using("btree", table.finishedAt).where(sql`finished_at IS NOT NULL`),
	check("job_outbox_status_check", sql`status IN ('pending', 'queued', 'running', 'done', 'failed')`),
	check("job_outbox_counts_check", sql`attempts >= 0 AND claims >= 0`),
	check("job_outbox_payload_check", sql`jsonb_typeof(payload) = 'object' AND pg_column_size(payload) <= 4096`),
	check("job_outbox_text_length", sql`char_length(kind) BETWEEN 1 AND 60 AND char_length(dedupe_key) BETWEEN 1 AND 200 AND (result IS NULL OR char_length(result) <= 200) AND (last_error IS NULL OR char_length(last_error) <= 300)`),
]);

/** Domains Tallaby registered at name.com for a seller, who is the registrant (0222, ROADMAP.md F-133). Server-only. */
export const registeredDomains = pgTable("registered_domains", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** SET NULL, not CASCADE: registration records are kept 7 years (Reseller Agreement §17). */
	sellerId: uuid("seller_id").references(() => sellers.id, { onDelete: "set null" }),
	storeId: uuid("store_id").references(() => stores.id, { onDelete: "set null" }),
	/** Lowercase ASCII, e.g. faster-eg.com. */
	domain: text().notNull(),
	/** namecom */
	registrar: text().default('namecom').notNull(),
	registrarOrderId: text("registrar_order_id"),
	registeredAt: timestamp("registered_at", { withTimezone: true, mode: 'string' }).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	/** The seller's switch: we renew from the wallet (name.com auto-renew stays off). */
	autoRenew: boolean("auto_renew").default(true).notNull(),
	renewalPricePiastres: integer("renewal_price_piastres"),
	renewalCostCents: integer("renewal_cost_cents"),
	locked: boolean().default(true).notNull(),
	privacy: boolean().default(true).notNull(),
	/** The registrant contact sent to name.com (snapshot). */
	contact: jsonb().notNull(),
	contactVerifiedAt: timestamp("contact_verified_at", { withTimezone: true, mode: 'string' }),
	/** active | expired | transferred_out | removed */
	status: text().default('active').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("registered_domains_domain_key").on(table.domain),
	index("registered_domains_seller_idx").using("btree", table.sellerId),
	index("registered_domains_expires_idx").using("btree", table.expiresAt).where(sql`status = 'active'`),
	check("registered_domains_domain_lower", sql`domain = lower(domain)`),
	check("registered_domains_registrar_check", sql`registrar IN ('namecom')`),
	check("registered_domains_status_check", sql`status IN ('active', 'expired', 'transferred_out', 'removed')`),
	check("registered_domains_contact_object", sql`jsonb_typeof(contact) = 'object'`),
	check("registered_domains_renewal_price_check", sql`renewal_price_piastres IS NULL OR renewal_price_piastres >= 0`),
	check("registered_domains_renewal_cost_check", sql`renewal_cost_cents IS NULL OR renewal_cost_cents >= 0`),
]);

/** Each domain purchase or renewal (0222, F-133). `id` is the name.com X-Idempotency-Key. Server-only. */
export const domainOrders = pgTable("domain_orders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id").references(() => sellers.id, { onDelete: "set null" }),
	storeId: uuid("store_id").references(() => stores.id, { onDelete: "set null" }),
	registeredDomainId: uuid("registered_domain_id").references(() => registeredDomains.id, { onDelete: "set null" }),
	/** register | renew */
	kind: text().notNull(),
	domain: text().notNull(),
	years: integer().default(1).notNull(),
	/** What the seller paid, in piastres. */
	pricePiastres: integer("price_piastres").notNull(),
	/** name.com's quote, USD cents before VAT. */
	costCents: integer("cost_cents").notNull(),
	/** What name.com took, USD cents with VAT, once known. */
	totalPaidCents: integer("total_paid_cents"),
	registrarOrderId: text("registrar_order_id"),
	/** charged | registering | unknown | registered | connecting | connected | connect_failed | failed | refunded */
	status: text().notNull(),
	errorCode: text("error_code"),
	errorMessage: text("error_message"),
	/** Renewals: the expiry date being renewed. */
	periodKey: date("period_key"),
	/** Registrations: the registrant contact. */
	contact: jsonb(),
	/** When the seller accepted the name.com Registration Agreement, and its URL. */
	agreementAcceptedAt: timestamp("agreement_accepted_at", { withTimezone: true, mode: 'string' }),
	agreementUrl: text("agreement_url"),
	attempts: integer().default(0).notNull(),
	nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("domain_orders_one_open_register").using("btree", table.sellerId).where(sql`kind = 'register' AND status IN ('charged', 'registering', 'unknown', 'registered', 'connecting')`),
	uniqueIndex("domain_orders_one_open_domain").using("btree", table.domain).where(sql`kind = 'register' AND status IN ('charged', 'registering', 'unknown', 'registered', 'connecting')`),
	uniqueIndex("domain_orders_one_renewal_per_period").using("btree", table.registeredDomainId, table.periodKey).where(sql`kind = 'renew' AND registered_domain_id IS NOT NULL`),
	index("domain_orders_open_idx").using("btree", table.nextAttemptAt).where(sql`status IN ('charged', 'registering', 'unknown', 'registered', 'connecting', 'connect_failed')`),
	index("domain_orders_seller_created_idx").using("btree", table.sellerId, table.createdAt.desc()),
	check("domain_orders_kind_check", sql`kind IN ('register', 'renew')`),
	check("domain_orders_status_check", sql`status IN ('charged', 'registering', 'unknown', 'registered', 'connecting', 'connected', 'connect_failed', 'failed', 'refunded')`),
	check("domain_orders_domain_lower", sql`domain = lower(domain)`),
	check("domain_orders_years_check", sql`years BETWEEN 1 AND 10`),
	check("domain_orders_price_check", sql`price_piastres > 0`),
	check("domain_orders_cost_check", sql`cost_cents >= 0`),
	check("domain_orders_total_paid_check", sql`total_paid_cents IS NULL OR total_paid_cents >= 0`),
	check("domain_orders_contact_object", sql`contact IS NULL OR jsonb_typeof(contact) = 'object'`),
	check("domain_orders_register_fields", sql`kind <> 'register' OR (contact IS NOT NULL AND agreement_accepted_at IS NOT NULL)`),
	check("domain_orders_renew_fields", sql`kind <> 'renew' OR (period_key IS NOT NULL AND registered_domain_id IS NOT NULL)`),
]);

/** name.com webhook event ids already handled (0222, F-133g; delivery is at-least-once). Server-only. */
export const namecomWebhookEvents = pgTable("namecom_webhook_events", {
	eventId: text("event_id").primaryKey().notNull(),
	eventName: text("event_name").notNull(),
	receivedAt: timestamp("received_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

/* Tallaby Careers (0244, F-203): hiring at Tallaby itself, on careers.tallaby.com. Server-only (RLS on, no policies). */

const hrTime = (name: string) => timestamp(name, { withTimezone: true, mode: 'string' });

/** Who works on hiring, and their roles: admin | hr_manager | recruiter | hiring_manager | interviewer. */
export const hrMembers = pgTable("hr_members", {
	userId: uuid("user_id").primaryKey().notNull(),
	name: text().notNull(),
	roles: text().array().notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
	updatedAt: hrTime("updated_at").defaultNow().notNull(),
}, (table) => [
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "hr_members_user_id_fkey" }).onDelete("cascade"),
	check("hr_members_name_check", sql`char_length(name) BETWEEN 1 AND 100`),
	check("hr_members_roles_check", sql`roles <@ ARRAY['admin', 'hr_manager', 'recruiter', 'hiring_manager', 'interviewer']`),
]);

export const hrDepartments = pgTable("hr_departments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	parentId: uuid("parent_id"),
	/** Only on the departments that came with 0244. */
	key: text(),
	nameAr: text("name_ar").notNull(),
	nameEn: text("name_en").notNull(),
	archivedAt: hrTime("archived_at"),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_departments_key_key").on(table.key),
	index("hr_departments_parent_idx").using("btree", table.parentId),
	foreignKey({ columns: [table.parentId], foreignColumns: [table.id], name: "hr_departments_parent_id_fkey" }).onDelete("set null"),
	check("hr_departments_name_ar_check", sql`char_length(name_ar) BETWEEN 1 AND 80`),
	check("hr_departments_name_en_check", sql`char_length(name_en) BETWEEN 1 AND 80`),
	check("hr_departments_not_own_parent", sql`parent_id IS DISTINCT FROM id`),
]);

export const hrJobs = pgTable("hr_jobs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	slug: text().notNull(),
	departmentId: uuid("department_id"),
	/** One language is enough; the other falls back to it. */
	titleAr: text("title_ar").default('').notNull(),
	titleEn: text("title_en").default('').notNull(),
	/** Cleaned HTML (@workspace/tiptap/sanitize). */
	descriptionAr: text("description_ar").default('').notNull(),
	descriptionEn: text("description_en").default('').notNull(),
	/** full_time | part_time | contract | freelance | hourly | internship */
	employmentType: text("employment_type").default('full_time').notNull(),
	/** remote | hybrid | on_site */
	workplaceType: text("workplace_type").default('on_site').notNull(),
	location: text().default('').notNull(),
	country: text().default('EG').notNull(),
	vacancies: integer().default(1).notNull(),
	workingHours: text("working_hours").default('').notNull(),
	/** Private unless `salaryPublic`: only HR managers see it. */
	salaryMin: numeric("salary_min", { precision: 10, scale: 2 }),
	salaryMax: numeric("salary_max", { precision: 10, scale: 2 }),
	currency: text().default('EGP').notNull(),
	/** hour | day | month | year | project */
	salaryPeriod: text("salary_period").default('month').notNull(),
	salaryPublic: boolean("salary_public").default(false).notNull(),
	/** draft | pending_approval | published | paused | closed | archived. Public only from `publishAt` until `deadline`. */
	status: text().default('draft').notNull(),
	/** Open to whoever has the link, on no list and no search engine. */
	unlisted: boolean().default(false).notNull(),
	publishAt: hrTime("publish_at"),
	deadline: hrTime("deadline"),
	startsOn: date("starts_on"),
	/** The form being edited (FormDefinition, @workspace/lib/careers). Applicants get the newest `hr_form_versions`. */
	form: jsonb().$type<unknown>().notNull(),
	/** The scorecard being edited (Criterion[]). Reviews get the newest `hr_scorecard_versions`. */
	scorecard: jsonb().$type<unknown>().default([]).notNull(),
	/** Goes up with every save, so two people editing at once can't overwrite each other. */
	revision: integer().default(1).notNull(),
	createdBy: uuid("created_by"),
	createdAt: hrTime("created_at").defaultNow().notNull(),
	updatedAt: hrTime("updated_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_jobs_slug_key").on(table.slug),
	index("hr_jobs_public_idx").using("btree", table.publishAt.desc()).where(sql`status = 'published'`),
	index("hr_jobs_department_idx").using("btree", table.departmentId),
	foreignKey({ columns: [table.departmentId], foreignColumns: [hrDepartments.id], name: "hr_jobs_department_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.createdBy], foreignColumns: [users.id], name: "hr_jobs_created_by_fkey" }).onDelete("set null"),
	check("hr_jobs_slug_check", sql`slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 80`),
	check("hr_jobs_title_check", sql`char_length(title_ar) <= 120 AND char_length(title_en) <= 120`),
	check("hr_jobs_employment_type_check", sql`employment_type IN ('full_time', 'part_time', 'contract', 'freelance', 'hourly', 'internship')`),
	check("hr_jobs_workplace_type_check", sql`workplace_type IN ('remote', 'hybrid', 'on_site')`),
	check("hr_jobs_location_check", sql`char_length(location) <= 120`),
	check("hr_jobs_country_check", sql`country ~ '^[A-Z]{2}$'`),
	check("hr_jobs_vacancies_check", sql`vacancies BETWEEN 1 AND 999`),
	check("hr_jobs_working_hours_check", sql`char_length(working_hours) <= 120`),
	check("hr_jobs_currency_check", sql`currency ~ '^[A-Z]{3}$'`),
	check("hr_jobs_salary_period_check", sql`salary_period IN ('hour', 'day', 'month', 'year', 'project')`),
	check("hr_jobs_salary_check", sql`(salary_min IS NULL OR salary_min >= 0) AND (salary_max IS NULL OR salary_max >= coalesce(salary_min, 0))`),
	check("hr_jobs_status_check", sql`status IN ('draft', 'pending_approval', 'published', 'paused', 'closed', 'archived')`),
	check("hr_jobs_published_check", sql`status <> 'published' OR publish_at IS NOT NULL`),
]);

/** Who works on a job: role is recruiter | hiring_manager. */
export const hrJobMembers = pgTable("hr_job_members", {
	jobId: uuid("job_id").notNull(),
	userId: uuid("user_id").notNull(),
	role: text().notNull(),
}, (table) => [
	primaryKey({ columns: [table.jobId, table.userId, table.role], name: "hr_job_members_pkey" }),
	index("hr_job_members_user_idx").using("btree", table.userId, table.role),
	foreignKey({ columns: [table.jobId], foreignColumns: [hrJobs.id], name: "hr_job_members_job_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.userId], foreignColumns: [hrMembers.userId], name: "hr_job_members_user_id_fkey" }).onDelete("cascade"),
	check("hr_job_members_role_check", sql`role IN ('recruiter', 'hiring_manager')`),
]);

/** A job's own pipeline. `applied`, `hired`, `rejected` and `withdrawn` exist once in each. */
export const hrJobStages = pgTable("hr_job_stages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	jobId: uuid("job_id").notNull(),
	/** applied | review | shortlisted | interview | assessment | offer | hired | rejected | withdrawn */
	kind: text().notNull(),
	nameAr: text("name_ar").notNull(),
	nameEn: text("name_en").notNull(),
	position: integer().notNull(),
}, (table) => [
	unique("hr_job_stages_job_id_id_key").on(table.jobId, table.id),
	index("hr_job_stages_job_idx").using("btree", table.jobId, table.position),
	uniqueIndex("hr_job_stages_one_of_each_end").using("btree", table.jobId, table.kind).where(sql`kind IN ('applied', 'hired', 'rejected', 'withdrawn')`),
	foreignKey({ columns: [table.jobId], foreignColumns: [hrJobs.id], name: "hr_job_stages_job_id_fkey" }).onDelete("cascade"),
	check("hr_job_stages_kind_check", sql`kind IN ('applied', 'review', 'shortlisted', 'interview', 'assessment', 'offer', 'hired', 'rejected', 'withdrawn')`),
	check("hr_job_stages_name_ar_check", sql`char_length(name_ar) BETWEEN 1 AND 60`),
	check("hr_job_stages_name_en_check", sql`char_length(name_en) BETWEEN 1 AND 60`),
]);

/** A form as applicants saw it. A trigger refuses any change. */
export const hrFormVersions = pgTable("hr_form_versions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	jobId: uuid("job_id").notNull(),
	version: integer().notNull(),
	definition: jsonb().$type<unknown>().notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_form_versions_job_version_key").on(table.jobId, table.version),
	foreignKey({ columns: [table.jobId], foreignColumns: [hrJobs.id], name: "hr_form_versions_job_id_fkey" }).onDelete("cascade"),
]);

/** A scorecard as reviewers saw it. A trigger refuses any change. */
export const hrScorecardVersions = pgTable("hr_scorecard_versions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	jobId: uuid("job_id").notNull(),
	version: integer().notNull(),
	criteria: jsonb().$type<unknown>().notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_scorecard_versions_job_version_key").on(table.jobId, table.version),
	foreignKey({ columns: [table.jobId], foreignColumns: [hrJobs.id], name: "hr_scorecard_versions_job_id_fkey" }).onDelete("cascade"),
]);

/** One person, by email. Erasing one clears the email, the name and the phone and keeps the row. */
export const hrCandidates = pgTable("hr_candidates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	email: text(),
	fullName: text("full_name").notNull(),
	phone: text(),
	locale: text().default('ar').notNull(),
	erasedAt: hrTime("erased_at"),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_candidates_email_key").on(table.email),
	check("hr_candidates_full_name_check", sql`char_length(full_name) BETWEEN 1 AND 120`),
	check("hr_candidates_phone_check", sql`phone IS NULL OR char_length(phone) <= 32`),
	check("hr_candidates_locale_check", sql`locale IN ('ar', 'en')`),
	check("hr_candidates_email_check", sql`(email IS NULL) = (erased_at IS NOT NULL) AND (email IS NULL OR (email = lower(email) AND char_length(email) <= 254))`),
]);

export const hrApplications = pgTable("hr_applications", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	jobId: uuid("job_id").notNull(),
	candidateId: uuid("candidate_id").notNull(),
	formVersionId: uuid("form_version_id").notNull(),
	stageId: uuid("stage_id").notNull(),
	stageEnteredAt: hrTime("stage_entered_at").defaultNow().notNull(),
	recruiterId: uuid("recruiter_id"),
	/** As typed in this application. */
	fullName: text("full_name").notNull(),
	phone: text().notNull(),
	locale: text().default('ar').notNull(),
	/** From `?source=` in the job's link; `direct` without one. */
	source: text().default('direct').notNull(),
	tags: text().array().default(sql`'{}'::text[]`).notNull(),
	privacyVersion: text("privacy_version").notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_applications_once_per_job").on(table.jobId, table.candidateId),
	index("hr_applications_job_created_idx").using("btree", table.jobId, table.createdAt.desc(), table.id),
	index("hr_applications_stage_idx").using("btree", table.jobId, table.stageId, table.stageEnteredAt),
	index("hr_applications_candidate_idx").using("btree", table.candidateId),
	index("hr_applications_created_idx").using("btree", table.createdAt.desc(), table.id),
	index("hr_applications_tags_idx").using("gin", table.tags),
	foreignKey({ columns: [table.jobId], foreignColumns: [hrJobs.id], name: "hr_applications_job_id_fkey" }).onDelete("restrict"),
	foreignKey({ columns: [table.candidateId], foreignColumns: [hrCandidates.id], name: "hr_applications_candidate_id_fkey" }).onDelete("restrict"),
	foreignKey({ columns: [table.formVersionId], foreignColumns: [hrFormVersions.id], name: "hr_applications_form_version_id_fkey" }).onDelete("restrict"),
	foreignKey({ columns: [table.jobId, table.stageId], foreignColumns: [hrJobStages.jobId, hrJobStages.id], name: "hr_applications_stage_fkey" }),
	foreignKey({ columns: [table.recruiterId], foreignColumns: [hrMembers.userId], name: "hr_applications_recruiter_id_fkey" }).onDelete("set null"),
	check("hr_applications_source_check", sql`source ~ '^[a-z0-9_-]{1,40}$'`),
	check("hr_applications_tags_check", sql`cardinality(tags) <= 20`),
]);

/** Private files in the `careers` bucket. Without an application they are deleted after a day. */
export const hrFiles = pgTable("hr_files", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	applicationId: uuid("application_id"),
	jobId: uuid("job_id").notNull(),
	questionId: uuid("question_id").notNull(),
	path: text().notNull(),
	name: text().notNull(),
	type: text().notNull(),
	size: integer().notNull(),
	/** SHA-256 of what the uploader's page holds: only that page can attach the file. */
	secretHash: text("secret_hash").notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_files_path_key").on(table.path),
	index("hr_files_application_idx").using("btree", table.applicationId),
	index("hr_files_loose_idx").using("btree", table.createdAt).where(sql`application_id IS NULL`),
	foreignKey({ columns: [table.applicationId], foreignColumns: [hrApplications.id], name: "hr_files_application_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.jobId], foreignColumns: [hrJobs.id], name: "hr_files_job_id_fkey" }).onDelete("cascade"),
]);

/** One row per answered question, in the column of its kind. */
export const hrAnswers = pgTable("hr_answers", {
	applicationId: uuid("application_id").notNull(),
	questionId: uuid("question_id").notNull(),
	/** The standard field it fills (expected_salary, notice_period, …), the same on every job. */
	standard: text(),
	/** Typed text; for a choice, what was written under "Other". */
	textValue: text("text_value"),
	numberValue: numeric("number_value", { precision: 14, scale: 2 }),
	dateValue: date("date_value"),
	boolValue: boolean("bool_value"),
	optionIds: uuid("option_ids").array(),
	fileId: uuid("file_id"),
}, (table) => [
	primaryKey({ columns: [table.applicationId, table.questionId], name: "hr_answers_pkey" }),
	index("hr_answers_number_idx").using("btree", table.questionId, table.numberValue).where(sql`number_value IS NOT NULL`),
	index("hr_answers_date_idx").using("btree", table.questionId, table.dateValue).where(sql`date_value IS NOT NULL`),
	index("hr_answers_bool_idx").using("btree", table.questionId, table.boolValue).where(sql`bool_value IS NOT NULL`),
	index("hr_answers_options_idx").using("gin", table.optionIds).where(sql`option_ids IS NOT NULL`),
	index("hr_answers_standard_idx").using("btree", table.applicationId, table.standard).where(sql`standard IS NOT NULL`),
	foreignKey({ columns: [table.applicationId], foreignColumns: [hrApplications.id], name: "hr_answers_application_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.fileId], foreignColumns: [hrFiles.id], name: "hr_answers_file_id_fkey" }).onDelete("set null"),
]);

/** Who was asked to review an application. An interviewer sees only these. */
export const hrReviewers = pgTable("hr_reviewers", {
	applicationId: uuid("application_id").notNull(),
	userId: uuid("user_id").notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.applicationId, table.userId], name: "hr_reviewers_pkey" }),
	index("hr_reviewers_user_idx").using("btree", table.userId),
	foreignKey({ columns: [table.applicationId], foreignColumns: [hrApplications.id], name: "hr_reviewers_application_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.userId], foreignColumns: [hrMembers.userId], name: "hr_reviewers_user_id_fkey" }).onDelete("cascade"),
]);

/** One review of an application by one person. A draft has no score; a sent one never changes. */
export const hrEvaluations = pgTable("hr_evaluations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	applicationId: uuid("application_id").notNull(),
	reviewerId: uuid("reviewer_id"),
	reviewerName: text("reviewer_name").notNull(),
	scorecardVersionId: uuid("scorecard_version_id").notNull(),
	/** Criterion id → a rating from 1 to 5 and why. */
	ratings: jsonb().$type<Record<string, { rating: number | null; note: string }>>().default({}).notNull(),
	notes: text().default('').notNull(),
	/** 0 to 100. */
	score: numeric({ precision: 5, scale: 2 }),
	submittedAt: hrTime("submitted_at"),
	createdAt: hrTime("created_at").defaultNow().notNull(),
	updatedAt: hrTime("updated_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_evaluations_once").on(table.applicationId, table.reviewerId),
	foreignKey({ columns: [table.applicationId], foreignColumns: [hrApplications.id], name: "hr_evaluations_application_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.reviewerId], foreignColumns: [users.id], name: "hr_evaluations_reviewer_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.scorecardVersionId], foreignColumns: [hrScorecardVersions.id], name: "hr_evaluations_scorecard_version_id_fkey" }).onDelete("restrict"),
	check("hr_evaluations_notes_check", sql`char_length(notes) <= 4000`),
	check("hr_evaluations_score_check", sql`(score IS NULL) = (submitted_at IS NULL) AND (score IS NULL OR score BETWEEN 0 AND 100)`),
]);

/** The team's own notes. Never shown to the candidate. */
export const hrNotes = pgTable("hr_notes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	applicationId: uuid("application_id").notNull(),
	authorId: uuid("author_id"),
	authorName: text("author_name").notNull(),
	body: text().notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	index("hr_notes_application_idx").using("btree", table.applicationId, table.createdAt.desc()),
	foreignKey({ columns: [table.applicationId], foreignColumns: [hrApplications.id], name: "hr_notes_application_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.authorId], foreignColumns: [users.id], name: "hr_notes_author_id_fkey" }).onDelete("set null"),
	check("hr_notes_body_check", sql`char_length(body) BETWEEN 1 AND 4000`),
]);

/** What happened, append-only: the audit trail, and an application's timeline. */
export const hrEvents = pgTable("hr_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	type: text().notNull(),
	jobId: uuid("job_id"),
	applicationId: uuid("application_id"),
	/** NULL: the applicant, or a login that is gone. */
	actorId: uuid("actor_id"),
	actorName: text("actor_name"),
	data: jsonb().$type<Record<string, unknown>>().default({}).notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	index("hr_events_application_idx").using("btree", table.applicationId, table.createdAt.desc()).where(sql`application_id IS NOT NULL`),
	index("hr_events_job_idx").using("btree", table.jobId, table.createdAt.desc()).where(sql`job_id IS NOT NULL`),
	foreignKey({ columns: [table.jobId], foreignColumns: [hrJobs.id], name: "hr_events_job_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.applicationId], foreignColumns: [hrApplications.id], name: "hr_events_application_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.actorId], foreignColumns: [users.id], name: "hr_events_actor_id_fkey" }).onDelete("set null"),
]);

/** A person's own saved filters: the query string of the applications page. */
export const hrSavedViews = pgTable("hr_saved_views", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	name: text().notNull(),
	query: text().notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_saved_views_name_key").on(table.userId, table.name),
	foreignKey({ columns: [table.userId], foreignColumns: [hrMembers.userId], name: "hr_saved_views_user_id_fkey" }).onDelete("cascade"),
	check("hr_saved_views_name_check", sql`char_length(name) BETWEEN 1 AND 60`),
	check("hr_saved_views_query_check", sql`char_length(query) <= 4000`),
]);

/** Emailed codes that let a candidate in. Only the HMAC of a code is kept. */
export const hrSignInCodes = pgTable("hr_sign_in_codes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	candidateId: uuid("candidate_id").notNull(),
	codeHash: text("code_hash").notNull(),
	tries: integer().default(0).notNull(),
	usedAt: hrTime("used_at"),
	expiresAt: hrTime("expires_at").notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	index("hr_sign_in_codes_candidate_idx").using("btree", table.candidateId, table.createdAt.desc()),
	foreignKey({ columns: [table.candidateId], foreignColumns: [hrCandidates.id], name: "hr_sign_in_codes_candidate_id_fkey" }).onDelete("cascade"),
]);

export const hrCandidateSessions = pgTable("hr_candidate_sessions", {
	/** SHA-256 of the cookie. */
	tokenHash: text("token_hash").primaryKey().notNull(),
	candidateId: uuid("candidate_id").notNull(),
	expiresAt: hrTime("expires_at").notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	index("hr_candidate_sessions_candidate_idx").using("btree", table.candidateId),
	foreignKey({ columns: [table.candidateId], foreignColumns: [hrCandidates.id], name: "hr_candidate_sessions_candidate_id_fkey" }).onDelete("cascade"),
]);

/** Interviews with an applicant (0245). */
export const hrInterviews = pgTable("hr_interviews", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	applicationId: uuid("application_id").notNull(),
	/** hr, technical, manager, final, other */
	kind: text().notNull(),
	/** online, in_person, phone */
	mode: text().notNull(),
	startsAt: hrTime("starts_at").notNull(),
	minutes: integer().notNull(),
	/** The time zone the applicant reads the time in. */
	timezone: text().notNull(),
	/** The meeting link, or the address. */
	place: text().default('').notNull(),
	instructions: text().default('').notNull(),
	/** scheduled, cancelled, done, no_show */
	status: text().default('scheduled').notNull(),
	/** Goes up with every change, so calendars know which copy is newer. */
	sequence: integer().default(0).notNull(),
	/** What the applicant answered to this time: confirmed, change */
	reply: text(),
	replyNote: text("reply_note").default('').notNull(),
	repliedAt: hrTime("replied_at"),
	createdBy: uuid("created_by"),
	createdAt: hrTime("created_at").defaultNow().notNull(),
	updatedAt: hrTime("updated_at").defaultNow().notNull(),
}, (table) => [
	index("hr_interviews_application_idx").using("btree", table.applicationId, table.startsAt),
	index("hr_interviews_time_idx").using("btree", table.startsAt),
	foreignKey({ columns: [table.applicationId], foreignColumns: [hrApplications.id], name: "hr_interviews_application_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.createdBy], foreignColumns: [users.id], name: "hr_interviews_created_by_fkey" }).onDelete("set null"),
	check("hr_interviews_kind_check", sql`kind IN ('hr', 'technical', 'manager', 'final', 'other')`),
	check("hr_interviews_mode_check", sql`mode IN ('online', 'in_person', 'phone')`),
	check("hr_interviews_minutes_check", sql`minutes BETWEEN 10 AND 480`),
	check("hr_interviews_place_check", sql`char_length(place) <= 500`),
	check("hr_interviews_instructions_check", sql`char_length(instructions) <= 2000`),
	check("hr_interviews_status_check", sql`status IN ('scheduled', 'cancelled', 'done', 'no_show')`),
	check("hr_interviews_reply_check", sql`reply IN ('confirmed', 'change')`),
	check("hr_interviews_reply_note_check", sql`char_length(reply_note) <= 500`),
	check("hr_interviews_replied_check", sql`(reply IS NULL) = (replied_at IS NULL)`),
]);

export const hrInterviewers = pgTable("hr_interviewers", {
	interviewId: uuid("interview_id").notNull(),
	userId: uuid("user_id").notNull(),
}, (table) => [
	primaryKey({ columns: [table.interviewId, table.userId], name: "hr_interviewers_pkey" }),
	index("hr_interviewers_user_idx").using("btree", table.userId),
	foreignKey({ columns: [table.interviewId], foreignColumns: [hrInterviews.id], name: "hr_interviewers_interview_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.userId], foreignColumns: [hrMembers.userId], name: "hr_interviewers_user_id_fkey" }).onDelete("cascade"),
]);

/** Emails the backend sends for careers.tallaby.com, to applicants and to the team. */
export const hrEmails = pgTable("hr_emails", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** application_received, interview_*, message */
	kind: text().notNull(),
	applicationId: uuid("application_id").notNull(),
	interviewId: uuid("interview_id"),
	/** What someone of the team wrote (kind message). */
	messageId: uuid("message_id"),
	/** Someone of the team. Null: the applicant. */
	memberId: uuid("member_id"),
	/** When it should go; it is given up a day later. */
	dueAt: hrTime("due_at").defaultNow().notNull(),
	attempts: integer().default(0).notNull(),
	nextAttemptAt: hrTime("next_attempt_at").defaultNow().notNull(),
	sentAt: hrTime("sent_at"),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	uniqueIndex("hr_emails_received_once").using("btree", table.applicationId).where(sql`kind = 'application_received'`),
	uniqueIndex("hr_emails_message_once").using("btree", table.messageId).where(sql`message_id IS NOT NULL`),
	index("hr_emails_interview_idx").using("btree", table.interviewId).where(sql`interview_id IS NOT NULL`),
	index("hr_emails_waiting_idx").using("btree", table.nextAttemptAt).where(sql`sent_at IS NULL`),
	foreignKey({ columns: [table.applicationId], foreignColumns: [hrApplications.id], name: "hr_emails_application_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.interviewId], foreignColumns: [hrInterviews.id], name: "hr_emails_interview_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.memberId], foreignColumns: [hrMembers.userId], name: "hr_emails_member_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.messageId], foreignColumns: [hrMessages.id], name: "hr_emails_message_id_fkey" }).onDelete("cascade"),
	check("hr_emails_kind_check", sql`kind IN ('application_received', 'interview_scheduled', 'interview_changed', 'interview_cancelled', 'interview_reminder', 'interview_change_asked', 'message')`),
	check("hr_emails_message_check", sql`(kind = 'message') = (message_id IS NOT NULL)`),
]);

/** Message templates of careers.tallaby.com (0246). */
export const hrMessageTemplates = pgTable("hr_message_templates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** Only on the ones the migration made. */
	key: text(),
	channel: text().notNull(),
	category: text().notNull(),
	name: text().notNull(),
	/** For every job when both are null. Never both. */
	departmentId: uuid("department_id"),
	jobId: uuid("job_id"),
	/** The version in use. */
	version: integer().default(1).notNull(),
	archivedAt: hrTime("archived_at"),
	createdAt: hrTime("created_at").defaultNow().notNull(),
	updatedAt: hrTime("updated_at").defaultNow().notNull(),
}, (table) => [
	unique("hr_message_templates_key_key").on(table.key),
	index("hr_message_templates_department_idx").using("btree", table.departmentId).where(sql`department_id IS NOT NULL`),
	index("hr_message_templates_job_idx").using("btree", table.jobId).where(sql`job_id IS NOT NULL`),
	foreignKey({ columns: [table.departmentId], foreignColumns: [hrDepartments.id], name: "hr_message_templates_department_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.jobId], foreignColumns: [hrJobs.id], name: "hr_message_templates_job_id_fkey" }).onDelete("cascade"),
	check("hr_message_templates_channel_check", sql`channel IN ('email', 'whatsapp')`),
	check("hr_message_templates_category_check", sql`category IN ('first_contact', 'shortlist', 'interview', 'information', 'follow_up', 'rejection', 'hired', 'other')`),
	check("hr_message_templates_name_check", sql`char_length(name) BETWEEN 1 AND 80`),
	check("hr_message_templates_scope_check", sql`department_id IS NULL OR job_id IS NULL`),
]);

/** Each text a template has had. A row never changes (trigger). */
export const hrMessageTemplateVersions = pgTable("hr_message_template_versions", {
	templateId: uuid("template_id").notNull(),
	version: integer().notNull(),
	subjectAr: text("subject_ar").default('').notNull(),
	subjectEn: text("subject_en").default('').notNull(),
	bodyAr: text("body_ar").default('').notNull(),
	bodyEn: text("body_en").default('').notNull(),
	createdByName: text("created_by_name"),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.templateId, table.version], name: "hr_message_template_versions_pkey" }),
	foreignKey({ columns: [table.templateId], foreignColumns: [hrMessageTemplates.id], name: "hr_message_template_versions_template_id_fkey" }).onDelete("cascade"),
	check("hr_message_template_versions_subject_check", sql`char_length(subject_ar) <= 200 AND char_length(subject_en) <= 200`),
	check("hr_message_template_versions_body_check", sql`char_length(body_ar) <= 5000 AND char_length(body_en) <= 5000 AND body_ar || body_en <> ''`),
]);

/** What the hiring team wrote to an applicant (0246). */
export const hrMessages = pgTable("hr_messages", {
	/** Made by the page that sends it. */
	id: uuid().primaryKey().notNull(),
	applicationId: uuid("application_id").notNull(),
	/** whatsapp: the chat was opened with this text; it may not have been sent. */
	channel: text().notNull(),
	locale: text().notNull(),
	subject: text().default('').notNull(),
	body: text().notNull(),
	templateId: uuid("template_id"),
	templateVersion: integer("template_version"),
	sentBy: uuid("sent_by"),
	sentByName: text("sent_by_name").notNull(),
	createdAt: hrTime("created_at").defaultNow().notNull(),
}, (table) => [
	index("hr_messages_application_idx").using("btree", table.applicationId, table.createdAt),
	index("hr_messages_sent_by_idx").using("btree", table.sentBy, table.createdAt),
	foreignKey({ columns: [table.applicationId], foreignColumns: [hrApplications.id], name: "hr_messages_application_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.templateId], foreignColumns: [hrMessageTemplates.id], name: "hr_messages_template_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.sentBy], foreignColumns: [users.id], name: "hr_messages_sent_by_fkey" }).onDelete("set null"),
	check("hr_messages_channel_check", sql`channel IN ('email', 'whatsapp')`),
	check("hr_messages_locale_check", sql`locale IN ('ar', 'en')`),
	check("hr_messages_subject_check", sql`char_length(subject) <= 300`),
	check("hr_messages_body_check", sql`char_length(body) BETWEEN 1 AND 6000`),
]);

/**
 * Which admins run the sales team and which of them see pay (0247, F-202d).
 * sales.compensation includes sales.manage. Server-only, as every table below.
 */
export const adminGrants = pgTable("admin_grants", {
	userId: uuid("user_id").notNull(),
	/** sales.manage | sales.compensation */
	permission: text().notNull(),
	grantedBy: uuid("granted_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.userId, table.permission], name: "admin_grants_pkey" }),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "admin_grants_user_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.grantedBy], foreignColumns: [users.id], name: "admin_grants_granted_by_fkey" }).onDelete("set null"),
	check("admin_grants_permission_check", sql`permission IN ('sales.manage', 'sales.compensation')`),
]);

/** What a new employee starts from (0247). Changing one never changes anybody's plan. Its salary is in `sales_template_private`. */
export const salesTemplates = pgTable("sales_templates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	/** specialist | manager */
	role: text().notNull(),
	/** full_time | part_time | custom */
	employmentType: text("employment_type").notNull(),
	hoursPerDay: numeric("hours_per_day", { precision: 3, scale: 1 }).notNull(),
	/** PayRules (@workspace/lib/sales), amounts in piastres. */
	rules: jsonb().notNull(),
	archivedAt: timestamp("archived_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, () => [
	check("sales_templates_name_check", sql`char_length(name) BETWEEN 1 AND 80`),
	check("sales_templates_role_check", sql`role IN ('specialist', 'manager')`),
	check("sales_templates_employment_type_check", sql`employment_type IN ('full_time', 'part_time', 'custom')`),
	check("sales_templates_hours_check", sql`hours_per_day > 0 AND hours_per_day <= 24`),
	check("sales_templates_rules_check", sql`jsonb_typeof(rules) = 'object'`),
]);

/** PRIVATE (0247): only packages/lib/src/sales/private may use this table. */
export const salesTemplatePrivate = pgTable("sales_template_private", {
	templateId: uuid("template_id").primaryKey().notNull(),
	monthlySalary: numeric("monthly_salary", { precision: 10, scale: 2 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({ columns: [table.templateId], foreignColumns: [salesTemplates.id], name: "sales_template_private_template_id_fkey" }).onDelete("cascade"),
	check("sales_template_private_salary_check", sql`monthly_salary >= 0`),
]);

/** Tallaby's sales team (0247), one row per person for good. Pay is not here: see `sales_plan_private`. */
export const salesMembers = pgTable("sales_members", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** Empty until the person first signs in with `email`, confirmed. */
	userId: uuid("user_id"),
	/** When that happened. Outlives a deleted login, until an admin invites again. */
	linkedAt: timestamp("linked_at", { withTimezone: true, mode: 'string' }),
	email: text().notNull(),
	name: text().notNull(),
	phone: text(),
	avatarUrl: text("avatar_url"),
	employeeNumber: text("employee_number"),
	/** specialist | manager */
	role: text().notNull(),
	/** invited | active | paused | ended */
	status: text().default('invited').notNull(),
	managerId: uuid("manager_id"),
	/** full_time | part_time | custom */
	employmentType: text("employment_type").notNull(),
	hoursPerDay: numeric("hours_per_day", { precision: 3, scale: 1 }).notNull(),
	/** Cairo days, both worked. `ended_on` is set exactly while the status is `ended`; the day before `joined_on`: never started. */
	joinedOn: date("joined_on").notNull(),
	endedOn: date("ended_on"),
	currency: text().default('EGP').notNull(),
	/** E and six digits, one of them 0 or 1: never the code of a partner. */
	referralCode: text("referral_code").notNull(),
	/** ar | en */
	locale: text().default('ar').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("sales_members_user_id_key").on(table.userId),
	unique("sales_members_employee_number_key").on(table.employeeNumber),
	unique("sales_members_referral_code_key").on(table.referralCode),
	uniqueIndex("sales_members_email_key").using("btree", sql`lower(email)`),
	index("sales_members_manager_idx").using("btree", table.managerId).where(sql`manager_id IS NOT NULL`),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "sales_members_user_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.managerId], foreignColumns: [table.id], name: "sales_members_manager_id_fkey" }).onDelete("set null"),
	check("sales_members_email_check", sql`char_length(email) BETWEEN 3 AND 254`),
	check("sales_members_name_check", sql`char_length(name) BETWEEN 1 AND 100`),
	check("sales_members_phone_check", sql`phone IS NULL OR char_length(phone) <= 32`),
	check("sales_members_avatar_url_check", sql`avatar_url IS NULL OR char_length(avatar_url) <= 500`),
	check("sales_members_employee_number_check", sql`employee_number IS NULL OR char_length(employee_number) BETWEEN 1 AND 32`),
	check("sales_members_role_check", sql`role IN ('specialist', 'manager')`),
	check("sales_members_status_check", sql`status IN ('invited', 'active', 'paused', 'ended')`),
	check("sales_members_manager_check", sql`manager_id <> id`),
	check("sales_members_employment_type_check", sql`employment_type IN ('full_time', 'part_time', 'custom')`),
	check("sales_members_hours_check", sql`hours_per_day > 0 AND hours_per_day <= 24`),
	check("sales_members_linked_check", sql`user_id IS NULL OR linked_at IS NOT NULL`),
	check("sales_members_dates_check", sql`ended_on >= joined_on - 1`),
	check("sales_members_ended_check", sql`(status = 'ended') = (ended_on IS NOT NULL)`),
	check("sales_members_currency_check", sql`currency = 'EGP'`),
	check("sales_members_referral_code_format", sql`referral_code ~ '^E[0-9]{6}$' AND referral_code ~ '[01]'`),
	check("sales_members_locale_check", sql`locale IN ('ar', 'en')`),
]);

/** The earlier times of someone who left and came back (0247). The current one is on `sales_members`. */
export const salesMemberPeriods = pgTable("sales_member_periods", {
	memberId: uuid("member_id").notNull(),
	joinedOn: date("joined_on").notNull(),
	endedOn: date("ended_on").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.memberId, table.joinedOn], name: "sales_member_periods_pkey" }),
	foreignKey({ columns: [table.memberId], foreignColumns: [salesMembers.id], name: "sales_member_periods_member_id_fkey" }).onDelete("cascade"),
	check("sales_member_periods_dates_check", sql`ended_on >= joined_on`),
]);

/** The last invitation of a person, until they sign in (0250). The token itself is only in the email. */
export const salesInvitations = pgTable("sales_invitations", {
	memberId: uuid("member_id").primaryKey().notNull(),
	/** New for every try. */
	invitationId: uuid("invitation_id").notNull(),
	/** The address it was sent to. */
	email: text().notNull(),
	/** sending | sent | unknown | failed */
	status: text().default('sending').notNull(),
	/** SHA-256, hex. Empty until the backend makes the link. */
	tokenHash: text("token_hash"),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("sales_invitations_invitation_id_key").on(table.invitationId),
	unique("sales_invitations_token_hash_key").on(table.tokenHash),
	foreignKey({ columns: [table.memberId], foreignColumns: [salesMembers.id], name: "sales_invitations_member_id_fkey" }).onDelete("cascade"),
	check("sales_invitations_email_check", sql`char_length(email) BETWEEN 3 AND 254`),
	check("sales_invitations_status_check", sql`status IN ('sending', 'sent', 'unknown', 'failed')`),
	check("sales_invitations_token_check", sql`token_hash ~ '^[0-9a-f]{64}$' AND (token_hash IS NULL) = (expires_at IS NULL)`),
]);

/** A person's bonus rules from a month on (0247). A trigger gives a new version the pay of the one before. */
export const salesPlanVersions = pgTable("sales_plan_versions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	memberId: uuid("member_id").notNull(),
	/** YYYY-MM, Cairo. */
	effectiveMonth: text("effective_month").notNull(),
	/** PayRules (@workspace/lib/sales), amounts in piastres. */
	rules: jsonb().notNull(),
	templateId: uuid("template_id"),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("sales_plan_versions_member_month_key").on(table.memberId, table.effectiveMonth),
	foreignKey({ columns: [table.memberId], foreignColumns: [salesMembers.id], name: "sales_plan_versions_member_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.templateId], foreignColumns: [salesTemplates.id], name: "sales_plan_versions_template_id_fkey" }).onDelete("set null"),
	foreignKey({ columns: [table.createdBy], foreignColumns: [users.id], name: "sales_plan_versions_created_by_fkey" }).onDelete("set null"),
	check("sales_plan_versions_month_check", sql`effective_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
	check("sales_plan_versions_rules_check", sql`jsonb_typeof(rules) = 'object'`),
]);

/** PRIVATE (0247): only packages/lib/src/sales/private may use this table. */
export const salesPlanPrivate = pgTable("sales_plan_private", {
	versionId: uuid("version_id").primaryKey().notNull(),
	/** NULL: not set yet, which isn't 0. */
	monthlySalary: numeric("monthly_salary", { precision: 10, scale: 2 }),
	notes: text(),
	changeReason: text("change_reason"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({ columns: [table.versionId], foreignColumns: [salesPlanVersions.id], name: "sales_plan_private_version_id_fkey" }).onDelete("cascade"),
	check("sales_plan_private_salary_check", sql`monthly_salary >= 0`),
	check("sales_plan_private_notes_check", sql`char_length(notes) <= 2000`),
	check("sales_plan_private_reason_check", sql`char_length(change_reason) <= 500`),
]);

/**
 * PRIVATE (0247): every plan as it was before somebody replaced it. Append-only, and
 * written only by the database function `sales_plan_keep_history`. Ids are plain.
 */
export const salesPlanHistory = pgTable("sales_plan_history", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	versionId: uuid("version_id").notNull(),
	memberId: uuid("member_id").notNull(),
	/** YYYY-MM, Cairo. */
	effectiveMonth: text("effective_month").notNull(),
	rules: jsonb().notNull(),
	templateId: uuid("template_id"),
	monthlySalary: numeric("monthly_salary", { precision: 10, scale: 2 }),
	notes: text(),
	changeReason: text("change_reason"),
	/** Who had saved the rules, and when the version last changed. */
	savedBy: uuid("saved_by"),
	savedAt: timestamp("saved_at", { withTimezone: true, mode: 'string' }).notNull(),
	replacedBy: uuid("replaced_by"),
	replacedAt: timestamp("replaced_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("sales_plan_history_change_key").on(table.versionId, table.replacedAt),
	index("sales_plan_history_member_idx").using("btree", table.memberId, table.effectiveMonth),
]);

/**
 * Where a merchant came from and who owns them now (0248, F-202d). Every id is plain, with no
 * foreign key: it outlives the merchant, and a sign-up never waits for somebody else's row.
 */
export const merchantAcquisitions = pgTable("merchant_acquisitions", {
	/** sellers.id */
	merchantAccountId: uuid("merchant_account_id").primaryKey().notNull(),
	merchantName: text("merchant_name").notNull(),
	/** sellers.created_at */
	registeredAt: timestamp("registered_at", { withTimezone: true, mode: 'string' }).notNull(),
	/** AcquisitionSource (@workspace/lib/sales/origin) */
	source: text().notNull(),
	/** How the owner was found: code | link | invite | email | lead | admin. NULL: there was none. */
	method: text(),
	firstSeenAt: timestamp("first_seen_at", { withTimezone: true, mode: 'string' }),
	landingPath: text("landing_path"),
	utmSource: text("utm_source"),
	utmMedium: text("utm_medium"),
	utmCampaign: text("utm_campaign"),
	utmContent: text("utm_content"),
	utmTerm: text("utm_term"),
	/** The host only. */
	referringSite: text("referring_site"),
	/** google | meta | tiktok, from a click id that isn't kept. */
	adNetwork: text("ad_network"),
	/** partner | employee | none. A partner's commission follows `sellers.referred_by_seller_id`, never this. */
	ownerKind: text("owner_kind").default('none').notNull(),
	ownerPartnerId: uuid("owner_partner_id"),
	ownerMemberId: uuid("owner_member_id"),
	leadId: uuid("lead_id"),
	inviteId: uuid("invite_id"),
	/** A partner won and this employee had a claim too. Never shown to a partner. */
	conflictMemberId: uuid("conflict_member_id"),
	conflictSource: text("conflict_source"),
	conflictDecidedAt: timestamp("conflict_decided_at", { withTimezone: true, mode: 'string' }),
	conflictDecidedBy: uuid("conflict_decided_by"),
	conflictDecisionReason: text("conflict_decision_reason"),
	/** An admin approved crediting an employee although a partner earns from this merchant. */
	doubleRewardBy: uuid("double_reward_by"),
	doubleRewardReason: text("double_reward_reason"),
	doubleRewardAt: timestamp("double_reward_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("merchant_acquisitions_registered_idx").using("btree", table.registeredAt),
	index("merchant_acquisitions_member_idx").using("btree", table.ownerMemberId, table.registeredAt).where(sql`owner_member_id IS NOT NULL`),
	index("merchant_acquisitions_conflict_idx").using("btree", table.registeredAt).where(sql`conflict_member_id IS NOT NULL AND conflict_decided_at IS NULL`),
	check("merchant_acquisitions_source_check", sql`source IN ('partner_link', 'employee_link', 'employee_invite', 'partner_invite', 'paid_ads', 'organic_search', 'social', 'direct', 'admin', 'other', 'unknown')`),
	check("merchant_acquisitions_method_check", sql`method IN ('code', 'link', 'invite', 'email', 'lead', 'admin')`),
	check("merchant_acquisitions_ad_network_check", sql`ad_network IN ('google', 'meta', 'tiktok')`),
	check("merchant_acquisitions_owner_check", sql`(owner_kind = 'partner' AND owner_partner_id IS NOT NULL AND owner_member_id IS NULL) OR (owner_kind = 'employee' AND owner_member_id IS NOT NULL AND owner_partner_id IS NULL) OR (owner_kind = 'none' AND owner_partner_id IS NULL AND owner_member_id IS NULL)`),
	check("merchant_acquisitions_conflict_check", sql`(conflict_member_id IS NULL) = (conflict_source IS NULL) AND (conflict_decided_at IS NULL OR conflict_member_id IS NOT NULL) AND (conflict_decided_at IS NULL) = (conflict_decided_by IS NULL) AND (conflict_decided_at IS NULL) = (conflict_decision_reason IS NULL) AND char_length(conflict_decision_reason) <= 500`),
	check("merchant_acquisitions_double_reward_check", sql`(double_reward_at IS NULL) = (double_reward_by IS NULL) AND (double_reward_at IS NULL) = (double_reward_reason IS NULL) AND char_length(double_reward_reason) <= 500`),
]);

/** Every change of a merchant's owner (0248). Ids plain, as above. */
export const merchantAcquisitionEvents = pgTable("merchant_acquisition_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	merchantAccountId: uuid("merchant_account_id").notNull(),
	/** partner | employee | none */
	fromKind: text("from_kind").notNull(),
	fromPartnerId: uuid("from_partner_id"),
	fromMemberId: uuid("from_member_id"),
	toKind: text("to_kind").notNull(),
	toPartnerId: uuid("to_partner_id"),
	toMemberId: uuid("to_member_id"),
	/** What the change credited to the new owner: registered, paying, both or nothing. */
	credited: text().array().default([]).notNull(),
	/** admin | system: a move nobody made by hand (an invite, a lead). */
	madeBy: text("made_by").notNull(),
	/** Set exactly for an admin's move. */
	actorId: uuid("actor_id"),
	reason: text().notNull(),
	/** This change also approved crediting the new owner although a partner earns from this merchant: why. */
	doubleRewardReason: text("double_reward_reason"),
	/** The clock, not the start of the transaction, so moves are in order. */
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).default(sql`clock_timestamp()`).notNull(),
}, (table) => [
	index("merchant_acquisition_events_merchant_idx").using("btree", table.merchantAccountId, table.createdAt),
	check("merchant_acquisition_events_from_check", sql`from_kind IN ('partner', 'employee', 'none')`),
	check("merchant_acquisition_events_to_check", sql`to_kind IN ('partner', 'employee', 'none')`),
	check("merchant_acquisition_events_credited_check", sql`credited <@ ARRAY['registered', 'paying']`),
	check("merchant_acquisition_events_actor_check", sql`(made_by = 'admin' AND actor_id IS NOT NULL) OR (made_by = 'system' AND actor_id IS NULL)`),
	check("merchant_acquisition_events_reason_check", sql`char_length(reason) BETWEEN 3 AND 500`),
	check("merchant_acquisition_events_double_reward_check", sql`double_reward_reason IS NULL OR (to_kind = 'employee' AND char_length(double_reward_reason) BETWEEN 3 AND 500)`),
]);

/** What an employee is credited for (0248): one live row per merchant and kind, beside any rejected ones. A month is counted from live rows only. */
export const salesCredits = pgTable("sales_credits", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** sales_members.id, plain, as above. */
	memberId: uuid("member_id").notNull(),
	/** registered | paying */
	kind: text().notNull(),
	merchantAccountId: uuid("merchant_account_id").notNull(),
	/** When the merchant registered or first paid. */
	eventAt: timestamp("event_at", { withTimezone: true, mode: 'string' }).notNull(),
	/** YYYY-MM, Cairo: the month of `event_at`, or the next open one after it. */
	month: text().notNull(),
	/** pending | approved | rejected */
	state: text().notNull(),
	/** account_deletion | reopened: a pending credit only an admin may decide (0249). Kept while `outsideDays`. */
	flag: text(),
	/** Why the month isn't the event's own. */
	note: text(),
	/** Why it was rejected, or given by an admin. */
	reason: text(),
	decidedBy: uuid("decided_by"),
	decidedAt: timestamp("decided_at", { withTimezone: true, mode: 'string' }),
	/** Set exactly while it is approved, whoever approved it. */
	approvedAt: timestamp("approved_at", { withTimezone: true, mode: 'string' }),
	/** Rejected only because the person's working days changed: it comes back when they cover the event again. */
	outsideDays: boolean("outside_days").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("sales_credits_live_key").using("btree", table.merchantAccountId, table.kind).where(sql`state <> 'rejected'`),
	index("sales_credits_merchant_idx").using("btree", table.merchantAccountId, table.kind),
	index("sales_credits_member_month_idx").using("btree", table.memberId, table.month),
	index("sales_credits_pending_idx").using("btree", table.eventAt).where(sql`state = 'pending'`),
	check("sales_credits_kind_check", sql`kind IN ('registered', 'paying')`),
	check("sales_credits_month_check", sql`month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
	check("sales_credits_state_check", sql`state IN ('pending', 'approved', 'rejected')`),
	check("sales_credits_note_check", sql`char_length(note) <= 500`),
	check("sales_credits_reason_check", sql`char_length(reason) <= 500`),
	check("sales_credits_rejected_check", sql`state <> 'rejected' OR reason IS NOT NULL`),
	check("sales_credits_decided_check", sql`(decided_by IS NULL) = (decided_at IS NULL)`),
	check("sales_credits_approved_check", sql`(state = 'approved') = (approved_at IS NOT NULL)`),
	check("sales_credits_outside_days_check", sql`NOT outside_days OR state = 'rejected'`),
	check("sales_credits_flag_check", sql`flag IS NULL OR (flag IN ('account_deletion', 'reopened') AND (state = 'pending' OR outside_days))`),
]);

/** One row: when a first payment counts, and how long its credit waits (0249). Server-only: RLS on, no policies. */
export const salesSettings = pgTable("sales_settings", {
	id: boolean().default(true).primaryKey().notNull(),
	/** The smallest first payment that counts now, EGP. Payments are judged by `salesPaymentMinimums`, never by this. */
	firstPaymentMin: numeric("first_payment_min", { precision: 10, scale: 2 }).default('300').notNull(),
	/** Days from the payment until its credit is approved. */
	validationDays: smallint("validation_days").default(14).notNull(),
	/** When 0249 first ran. Only merchants with no payment before it can be credited. */
	firstPaymentsSince: timestamp("first_payments_since", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedBy: uuid("updated_by"),
}, () => [
	check("sales_settings_one_row_check", sql`id`),
	check("sales_settings_first_payment_min_check", sql`first_payment_min >= 0.01`),
	check("sales_settings_validation_days_check", sql`validation_days BETWEEN 0 AND 90`),
]);

/**
 * Every smallest first payment there was, and since when (0249). A payment is judged by the
 * one in force when the wallet was credited, for good. Server-only: RLS on, no policies.
 */
export const salesPaymentMinimums = pgTable("sales_payment_minimums", {
	/** '-infinity' for the first one. */
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }).primaryKey().notNull(),
	/** EGP. */
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	setBy: uuid("set_by"),
}, () => [
	check("sales_payment_minimums_amount_check", sql`amount >= 0.01`),
]);

/**
 * Each merchant's first real payment, one row per account for good (0249). Plain ids and
 * values: a deleted merchant changes nothing here. Server-only: RLS on, no policies.
 */
export const merchantFirstPayments = pgTable("merchant_first_payments", {
	merchantAccountId: uuid("merchant_account_id").primaryKey().notNull(),
	merchantName: text("merchant_name").notNull(),
	/** The EGP paid. */
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	/** top_up | subscription: the payment bought a plan. */
	kind: text().notNull(),
	/** When the wallet was credited. */
	creditedAt: timestamp("credited_at", { withTimezone: true, mode: 'string' }).notNull(),
	/** seller_wallet_top_ups.id, plain. */
	topUpId: uuid("top_up_id").notNull(),
	/** False: the merchant had paid before `sales_settings.first_payments_since`. */
	rewardable: boolean().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("merchant_first_payments_top_up_key").on(table.topUpId),
	index("merchant_first_payments_credited_idx").using("btree", table.creditedAt),
	check("merchant_first_payments_amount_check", sql`amount > 0`),
	check("merchant_first_payments_kind_check", sql`kind IN ('top_up', 'subscription')`),
]);

/** `partnerLinkClicks` for the link of a sales employee (0254); `memberId` is plain. Server-only: RLS on, no policies. */
export const salesLinkClicks = pgTable("sales_link_clicks", {
	memberId: uuid("member_id").notNull(),
	source: text().default('').notNull(),
	day: date().notNull(),
	clicks: integer().default(1).notNull(),
}, (table) => [
	primaryKey({ columns: [table.memberId, table.source, table.day], name: "sales_link_clicks_pkey" }),
	check("sales_link_clicks_source_check", sql`char_length(source) <= 30`),
	check("sales_link_clicks_clicks_check", sql`clicks > 0`),
]);

/**
 * Merchants invited by a partner or by an employee of the sales team (0251, F-202d). Ids are
 * plain. Its links are in `merchantInviteLinks`. Server-only: RLS on, no policies.
 */
export const merchantInvites = pgTable("merchant_invites", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** partner | employee */
	senderKind: text("sender_kind").notNull(),
	/** partners.id or sales_members.id */
	senderId: uuid("sender_id").notNull(),
	/** email | whatsapp: only a note in the partner's list, it never wins a merchant. */
	channel: text().notNull(),
	merchantName: text("merchant_name"),
	/** These three are for the team only. */
	businessName: text("business_name"),
	phone: text(),
	notes: text(),
	/** The address, and the rest that is known of the person, can be emptied: the hash stays. */
	email: text(),
	/** SHA-256, hex, of the address in lower case. */
	emailHash: text("email_hash"),
	locale: text().default('ar').notNull(),
	/** A partner's own name for where they shared it. */
	source: text(),
	/** queued | sent | not_delivered | opened | registered | cancelled */
	state: text().notNull(),
	/** account | opted_out | bounced | failed | other_partner | team | not_allowed. Never leaves ./sales/invites. */
	notDeliveredReason: text("not_delivered_reason"),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
	remindedAt: timestamp("reminded_at", { withTimezone: true, mode: 'string' }),
	openedAt: timestamp("opened_at", { withTimezone: true, mode: 'string' }),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }),
	/** When it was cancelled or found undeliverable. */
	endedAt: timestamp("ended_at", { withTimezone: true, mode: 'string' }),
	registeredAt: timestamp("registered_at", { withTimezone: true, mode: 'string' }),
	/** sellers.id */
	merchantAccountId: uuid("merchant_account_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** Tries of the email that is due now: the invite, later its reminder (0252). */
	emailTries: smallint("email_tries").default(0).notNull(),
	/** Nobody takes it before this. */
	nextEmailAt: timestamp("next_email_at", { withTimezone: true, mode: 'string' }),
	/** email_deliveries.reference_id of the newest try. Empty: the next one makes a new one. */
	emailRef: uuid("email_ref"),
	/** When that reference was last used. */
	emailRefAt: timestamp("email_ref_at", { withTimezone: true, mode: 'string' }),
	/** For the team only, like the phone (0253). One of NICHE_INDUSTRY_NAMES. */
	industry: text(),
	website: text(),
	/** One address a line, five at most. */
	socialLinks: text("social_links"),
	/** When a partner cancelled it themselves, whatever became of its email (0253). */
	cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: 'string' }),
	/** Made by the page, once for each WhatsApp note, so a lost answer doesn't save it twice (0253). */
	noteKey: uuid("note_key"),
}, (table) => [
	index("merchant_invites_sender_idx").using("btree", table.senderKind, table.senderId, table.createdAt),
	index("merchant_invites_email_idx").using("btree", table.emailHash, table.createdAt).where(sql`email_hash IS NOT NULL`),
	index("merchant_invites_partner_day_idx").using("btree", table.createdAt).where(sql`sender_kind = 'partner' AND channel = 'email'`),
	index("merchant_invites_queued_idx").using("btree", table.createdAt).where(sql`state = 'queued'`),
	index("merchant_invites_reminder_idx").using("btree", table.sentAt).where(sql`sender_kind = 'partner' AND channel = 'email' AND state IN ('sent', 'opened') AND reminded_at IS NULL`),
	uniqueIndex("merchant_invites_note_key_idx").using("btree", table.senderId, table.noteKey).where(sql`note_key IS NOT NULL`),
	check("merchant_invites_cancelled_check", sql`cancelled_at IS NULL OR sender_kind = 'partner' AND state IN ('cancelled', 'not_delivered', 'registered')`),
	check("merchant_invites_note_key_check", sql`note_key IS NULL OR channel = 'whatsapp'`),
	check("merchant_invites_sender_check", sql`sender_kind = 'partner' AND business_name IS NULL AND phone IS NULL AND notes IS NULL AND industry IS NULL AND website IS NULL AND social_links IS NULL OR sender_kind = 'employee' AND channel = 'email' AND source IS NULL`),
	check("merchant_invites_channel_check", sql`channel = 'email' AND email_hash IS NOT NULL AND expires_at IS NOT NULL OR channel = 'whatsapp' AND email IS NULL AND email_hash IS NULL AND expires_at IS NULL`),
	check("merchant_invites_text_check", sql`char_length(merchant_name) <= 60 AND char_length(business_name) <= 100 AND char_length(phone) <= 32 AND char_length(notes) <= 1000 AND char_length(source) <= 30 AND char_length(email) <= 254 AND char_length(industry) <= 40 AND char_length(website) <= 300 AND char_length(social_links) <= 1504`),
	check("merchant_invites_web_check", sql`website ~ '^https?://[^[:space:]]+$' AND social_links ~ '^https?://[^[:space:]]+([[:space:]]https?://[^[:space:]]+){0,4}$'`),
	check("merchant_invites_locale_check", sql`locale IN ('ar', 'en')`),
	check("merchant_invites_email_hash_check", sql`email_hash ~ '^[0-9a-f]{64}$'`),
	check("merchant_invites_state_check", sql`state IN ('queued', 'sent', 'not_delivered', 'opened', 'registered', 'cancelled')`),
	check("merchant_invites_reason_check", sql`(state = 'not_delivered') = (not_delivered_reason IS NOT NULL) AND (not_delivered_reason IS NULL OR not_delivered_reason IN ('account', 'opted_out', 'bounced', 'failed', 'not_allowed', 'other_partner', 'team'))`),
	check("merchant_invites_ended_check", sql`(state IN ('cancelled', 'not_delivered')) = (ended_at IS NOT NULL)`),
	check("merchant_invites_registered_check", sql`(state = 'registered') = (registered_at IS NOT NULL) AND (registered_at IS NULL) = (merchant_account_id IS NULL)`),
]);

/** Addresses that asked for no more invites, from anybody (0251). Server-only: RLS on, no policies. */
export const merchantInviteOptOuts = pgTable("merchant_invite_opt_outs", {
	/** SHA-256, hex, of the address in lower case. */
	emailHash: text("email_hash").primaryKey().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, () => [
	check("merchant_invite_opt_outs_hash_check", sql`email_hash ~ '^[0-9a-f]{64}$'`),
]);

/**
 * The link of every email of an invite, as a hash (0252). All of them work until the invite
 * ends, and go 90 days later with the rest that is known of it. Server-only: RLS on, no policies.
 */
export const merchantInviteLinks = pgTable("merchant_invite_links", {
	/** SHA-256, hex, of the token: that is only ever in the email. */
	tokenHash: text("token_hash").primaryKey().notNull(),
	/** merchant_invites.id */
	inviteId: uuid("invite_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("merchant_invite_links_invite_idx").using("btree", table.inviteId),
	check("merchant_invite_links_hash_check", sql`token_hash ~ '^[0-9a-f]{64}$'`),
]);

/** The "Don't email me again" link of every invite email, as a hash (0252). Server-only: RLS on, no policies. */
export const merchantInviteStopLinks = pgTable("merchant_invite_stop_links", {
	/** SHA-256, hex, of the token: that is only ever in the email. */
	tokenHash: text("token_hash").primaryKey().notNull(),
	/** The address it stops, as `merchant_invites.email_hash` has it. */
	emailHash: text("email_hash").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, () => [
	check("merchant_invite_stop_links_hash_check", sql`token_hash ~ '^[0-9a-f]{64}$' AND email_hash ~ '^[0-9a-f]{64}$'`),
]);

/**
 * The files of leads an admin imported (0258, F-202d). `createdBy` is a plain users.id.
 * Server-only: RLS on, no policies.
 */
export const salesLeadImports = pgTable("sales_lead_imports", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	fileName: text("file_name").notNull(),
	/** Which column of the file is which field. */
	mapping: jsonb().default({}).notNull(),
	/** How many rows ended with each result. */
	counts: jsonb().default({}).notNull(),
	createdBy: uuid("created_by").notNull(),
	startedAt: timestamp("started_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	finishedAt: timestamp("finished_at", { withTimezone: true, mode: 'string' }),
}, () => [
	check("sales_lead_imports_file_name_check", sql`char_length(file_name) BETWEEN 1 AND 255`),
	check("sales_lead_imports_json_check", sql`jsonb_typeof(mapping) = 'object' AND jsonb_typeof(counts) = 'object'`),
]);

/**
 * Leads of Tallaby's sales team (0258, F-202d). Who may reach which one is decided only in
 * packages/lib/src/sales/leads. Ids of people, invites and merchants are plain. Business
 * contacts are personal data: never in a log. Server-only: RLS on, no policies.
 */
export const salesLeads = pgTable("sales_leads", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	businessName: text("business_name"),
	contactName: text("contact_name"),
	email: text(),
	/** The email in lower case (`emailKey`). */
	emailKey: text("email_key"),
	phone: text(),
	/** Digits with the country's code (`phoneKey`). */
	phoneKey: text("phone_key"),
	/** One of INVITE_INDUSTRIES. */
	industry: text(),
	city: text(),
	website: text(),
	/** One address a line, five at most. */
	socialLinks: text("social_links"),
	source: text(),
	/** 0 to 100 */
	score: smallint(),
	note: text(),
	/** The words of both names (`searchWords`), for the search. */
	searchWords: text("search_words").default('').notNull(),
	/** new | contacted | no_response | interested | follow_up | not_interested, and by the system alone: invited | registered | paid */
	status: text().default('new').notNull(),
	statusAt: timestamp("status_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** sales_members.id */
	ownerMemberId: uuid("owner_member_id"),
	/** sales_members.id of the manager whose team has it, while nobody owns it. */
	teamManagerId: uuid("team_manager_id"),
	/** A Cairo day. */
	nextFollowUp: date("next_follow_up"),
	lastContactedAt: timestamp("last_contacted_at", { withTimezone: true, mode: 'string' }),
	/** merchant_invites.id */
	inviteId: uuid("invite_id"),
	/** sellers.id */
	merchantAccountId: uuid("merchant_account_id"),
	/** Their merchant deleted the account: names, contacts, texts and score were emptied (0260). */
	forgottenAt: timestamp("forgotten_at", { withTimezone: true, mode: 'string' }),
	importId: uuid("import_id"),
	/** sales_members.id of an employee, or users.id of an admin. */
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("sales_leads_open_phone_key").using("btree", table.phoneKey).where(sql`phone_key IS NOT NULL AND status NOT IN ('not_interested', 'paid')`),
	uniqueIndex("sales_leads_open_email_key").using("btree", table.emailKey).where(sql`email_key IS NOT NULL AND status NOT IN ('not_interested', 'paid')`),
	index("sales_leads_owner_idx").using("btree", table.ownerMemberId, table.status),
	index("sales_leads_team_idx").using("btree", table.teamManagerId).where(sql`team_manager_id IS NOT NULL`),
	index("sales_leads_created_idx").using("btree", table.createdAt, table.id),
	index("sales_leads_follow_up_idx").using("btree", table.nextFollowUp, table.id.desc().nullsFirst()),
	index("sales_leads_score_idx").using("btree", table.score.desc().nullsLast(), table.id.desc().nullsFirst()),
	index("sales_leads_contacted_idx").using("btree", table.lastContactedAt.desc().nullsLast(), table.id.desc().nullsFirst()),
	index("sales_leads_created_by_idx").using("btree", table.createdBy, table.createdAt),
	index("sales_leads_import_idx").using("btree", table.importId).where(sql`import_id IS NOT NULL`),
	index("sales_leads_invite_idx").using("btree", table.inviteId).where(sql`invite_id IS NOT NULL`),
	index("sales_leads_merchant_idx").using("btree", table.merchantAccountId).where(sql`merchant_account_id IS NOT NULL`),
	index("sales_leads_words_idx").using("gin", sql`to_tsvector('simple'::regconfig, search_words)`),
	index("sales_leads_phone_idx").using("btree", table.phoneKey.op("text_pattern_ops")),
	index("sales_leads_email_idx").using("btree", table.emailKey.op("text_pattern_ops")),
	foreignKey({ columns: [table.importId], foreignColumns: [salesLeadImports.id], name: "sales_leads_import_id_fkey" }).onDelete("set null"),
	check("sales_leads_name_check", sql`forgotten_at IS NOT NULL OR business_name IS NOT NULL OR contact_name IS NOT NULL`),
	check("sales_leads_reachable_check", sql`forgotten_at IS NOT NULL OR phone_key IS NOT NULL OR email_key IS NOT NULL`),
	check("sales_leads_keys_check", sql`(email IS NULL) = (email_key IS NULL) AND (phone IS NULL) = (phone_key IS NULL) AND (phone_key IS NULL OR phone_key ~ '^[1-9][0-9]{7,14}$')`),
	check("sales_leads_text_check", sql`char_length(business_name) BETWEEN 1 AND 100 AND char_length(contact_name) BETWEEN 1 AND 100 AND char_length(email) <= 254 AND char_length(email_key) <= 254 AND char_length(phone) <= 32 AND char_length(industry) <= 40 AND char_length(city) <= 60 AND char_length(source) <= 100 AND char_length(website) <= 300 AND char_length(social_links) <= 1504 AND char_length(note) <= 2000`),
	check("sales_leads_web_check", sql`website ~ '^https?://[^[:space:]]+$' AND social_links ~ '^https?://[^[:space:]]+([[:space:]]https?://[^[:space:]]+){0,4}$'`),
	check("sales_leads_score_check", sql`score BETWEEN 0 AND 100`),
	check("sales_leads_status_check", sql`status IN ('new', 'contacted', 'no_response', 'interested', 'follow_up', 'not_interested', 'invited', 'registered', 'paid')`),
	check("sales_leads_holder_check", sql`owner_member_id IS NULL OR team_manager_id IS NULL`),
]);

/** What happened to a lead (0258). Rows are only added: a trigger refuses the rest, except with the lead itself and the texts of a forgotten one (0260). Server-only: RLS on, no policies. */
export const salesLeadActivities = pgTable("sales_lead_activities", {
	/** In the order they were saved. */
	id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
	leadId: uuid("lead_id").notNull(),
	/** call | whatsapp | email | meeting | note | status | assignment | system | edit (0260) */
	kind: text().notNull(),
	text: text(),
	/** A status, or for an assignment `member:<id>` or `team:<id of its manager>`; null: nobody. */
	fromValue: text("from_value"),
	toValue: text("to_value"),
	/** member (sales_members.id) | admin (users.id); null: the system. */
	actorKind: text("actor_kind"),
	actorId: uuid("actor_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** Of an `edit`: the names of the fields a person changed, never a value. */
	changedFields: text("changed_fields").array(),
	/** Of an `edit` that changed the email: the hash of the one before (as `merchant_invites.email_hash`), or `none`. Never shown; emptied when the lead is forgotten. */
	emailHashBefore: text("email_hash_before"),
	/** Of a contact or a note: made by the page, so that one sent again is saved once (0262). Never shown. */
	entryKey: uuid("entry_key"),
}, (table) => [
	index("sales_lead_activities_lead_idx").using("btree", table.leadId, table.id),
	index("sales_lead_activities_kind_idx").using("btree", table.kind, table.createdAt),
	index("sales_lead_activities_email_before_idx").using("btree", table.emailHashBefore).where(sql`email_hash_before IS NOT NULL`),
	uniqueIndex("sales_lead_activities_entry_key_idx").using("btree", table.leadId, table.entryKey).where(sql`entry_key IS NOT NULL`),
	foreignKey({ columns: [table.leadId], foreignColumns: [salesLeads.id], name: "sales_lead_activities_lead_id_fkey" }).onDelete("cascade"),
	check("sales_lead_activities_kind_check", sql`kind IN ('call', 'whatsapp', 'email', 'meeting', 'note', 'status', 'assignment', 'system', 'edit')`),
	check("sales_lead_activities_edit_check", sql`(kind = 'edit') = (changed_fields IS NOT NULL) AND (email_hash_before IS NULL OR (kind = 'edit' AND email_hash_before ~ '^([0-9a-f]{64}|none)$'))`),
	check("sales_lead_activities_entry_key_check", sql`entry_key IS NULL OR kind IN ('call', 'whatsapp', 'email', 'meeting', 'note')`),
	check("sales_lead_activities_text_check", sql`char_length(text) <= 2000 AND char_length(from_value) <= 60 AND char_length(to_value) <= 60`),
	check("sales_lead_activities_actor_check", sql`(actor_kind IS NULL) = (actor_id IS NULL) AND (actor_kind IS NULL OR actor_kind IN ('member', 'admin'))`),
]);

/**
 * An employee asks for a merchant (0261, F-202d). What they typed is for admins only, and the
 * employee is never told whether such a merchant exists. Ids are plain. Server-only: RLS on,
 * no policies.
 */
export const salesMerchantRequests = pgTable("sales_merchant_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** sales_members.id of who asks. */
	memberId: uuid("member_id").notNull(),
	/** The merchant's email, phone or store address as it was typed, and why. Empty once `forgottenAt`. */
	merchant: text(),
	reason: text(),
	/** The email, store address or phone in the typed text (`merchantKey`). */
	merchantKey: text("merchant_key"),
	/** open | given | refused | expired (0263): nobody decided in 180 days. */
	state: text().default('open').notNull(),
	/** sellers.id of the merchant the admin decided about. */
	merchantAccountId: uuid("merchant_account_id"),
	decidedBy: uuid("decided_by"),
	decidedAt: timestamp("decided_at", { withTimezone: true, mode: 'string' }),
	/** Why, in the admin's words. The employee reads it when the request was refused. */
	answer: text(),
	/** When what was typed was emptied. The answer can stay longer (0263). */
	forgottenAt: timestamp("forgotten_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).default(sql`clock_timestamp()`).notNull(),
}, (table) => [
	index("sales_merchant_requests_open_idx").using("btree", table.createdAt).where(sql`state = 'open' AND forgotten_at IS NULL`),
	index("sales_merchant_requests_member_idx").using("btree", table.memberId, table.createdAt),
	index("sales_merchant_requests_key_idx").using("btree", table.merchantKey).where(sql`merchant_key IS NOT NULL`),
	index("sales_merchant_requests_texts_idx").using("btree", table.decidedAt).where(sql`decided_at IS NOT NULL AND (forgotten_at IS NULL OR answer IS NOT NULL)`),
	check("sales_merchant_requests_state_check", sql`state IN ('open', 'given', 'refused', 'expired')`),
	check("sales_merchant_requests_decided_check", sql`(state = 'open') = (decided_at IS NULL) AND (state IN ('given', 'refused')) = (decided_by IS NOT NULL) AND (state <> 'given' OR merchant_account_id IS NOT NULL)`),
	check("sales_merchant_requests_texts_check", sql`CASE WHEN forgotten_at IS NULL THEN merchant IS NOT NULL AND reason IS NOT NULL AND state <> 'expired' AND (answer IS NOT NULL) = (state <> 'open') ELSE num_nonnulls(merchant, reason, merchant_key) = 0 AND (answer IS NULL OR state IN ('given', 'refused')) END`),
	check("sales_merchant_requests_length_check", sql`char_length(merchant) BETWEEN 3 AND 300 AND char_length(reason) BETWEEN 3 AND 1000 AND char_length(merchant_key) BETWEEN 1 AND 300 AND char_length(answer) BETWEEN 3 AND 500`),
]);

/** What an admin decided about a case that is found by looking (0261), so it never comes back. Ids are plain. Server-only: RLS on, no policies. */
export const salesCaseDecisions = pgTable("sales_case_decisions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	/** phone_match | left */
	kind: text().notNull(),
	merchantAccountId: uuid("merchant_account_id").notNull(),
	/** phone_match: sales_leads.id. left: sales_members.id of who left. */
	subjectId: uuid("subject_id").notNull(),
	/** sales_members.id of who got the merchant; null: nobody did. */
	givenTo: uuid("given_to"),
	/** Empty once the merchant deleted their account (0263). */
	reason: text(),
	decidedBy: uuid("decided_by").notNull(),
	decidedAt: timestamp("decided_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("sales_case_decisions_case_key").on(table.merchantAccountId, table.kind, table.subjectId),
	check("sales_case_decisions_kind_check", sql`kind IN ('phone_match', 'left')`),
	check("sales_case_decisions_reason_check", sql`char_length(reason) BETWEEN 3 AND 500`),
]);

/** Whose chat it is (0256): a seller, with the seller's own id, or a person with an outside website. */
export const chatAccounts = pgTable("chat_accounts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	sellerId: uuid("seller_id"),
	userId: uuid("user_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** From here on (0259) for a person with an outside website only: a seller's replies come from their Tallaby plan. */
	locale: text().default('ar').notNull(),
	trialStartedAt: timestamp("trial_started_at", { withTimezone: true, mode: 'string' }),
	trialEndsAt: timestamp("trial_ends_at", { withTimezone: true, mode: 'string' }),
	/** start | grow | scale */
	plan: text(),
	/** The Cairo day the paid months are counted from. */
	paidFrom: date("paid_from"),
	paidUntil: timestamp("paid_until", { withTimezone: true, mode: 'string' }),
	/** Every reply ever bought in packs; `store_chat_periods` 'packs' counts what was used. */
	boughtReplies: integer("bought_replies").default(0).notNull(),
	/** EGP paid but not turned into a month yet: it comes off the next plan payment. */
	credit: numeric({ precision: 10, scale: 2 }).default('0').notNull(),
}, (table) => [
	check("chat_accounts_locale_check", sql`locale IN ('ar', 'en')`),
	check("chat_accounts_trial_check", sql`(trial_started_at IS NULL) = (trial_ends_at IS NULL)`),
	check("chat_accounts_plan_check", sql`(plan IS NULL AND paid_from IS NULL AND paid_until IS NULL) OR (plan IN ('start', 'grow', 'scale') AND paid_from IS NOT NULL AND paid_until IS NOT NULL)`),
	check("chat_accounts_bought_check", sql`bought_replies >= 0`),
	check("chat_accounts_credit_check", sql`credit >= 0`),
	check("chat_accounts_seller_plan_check", sql`seller_id IS NULL OR (plan IS NULL AND trial_started_at IS NULL AND bought_replies = 0 AND credit = 0)`),
	unique("chat_accounts_seller_key").on(table.sellerId),
	unique("chat_accounts_user_key").on(table.userId),
	foreignKey({ columns: [table.sellerId], foreignColumns: [sellers.id], name: "chat_accounts_seller_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "chat_accounts_user_id_fkey" }).onDelete("cascade"),
	check("chat_accounts_owner_check", sql`num_nonnulls(seller_id, user_id) = 1 AND (seller_id IS NULL OR seller_id = id)`),
]);

/** What an outside account pays with Paymob (0259), one row a payment page, in EGP. Kept when the account is deleted. */
export const chatPayments = pgTable("chat_payments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	accountId: uuid("account_id"),
	/** start | grow | scale | replies_1000 | replies_5000 */
	item: text().notNull(),
	price: numeric({ precision: 10, scale: 2 }).notNull(),
	/** Off the price: the days left of `fromPlan`, as agreed when the page opened. */
	unused: numeric({ precision: 10, scale: 2 }).default('0').notNull(),
	fromPlan: text("from_plan"),
	fromUntil: timestamp("from_until", { withTimezone: true, mode: 'string' }),
	amount: numeric({ precision: 10, scale: 2 }).notNull(),
	/** pending | processing | paid | failed | expired */
	state: text().default('pending').notNull(),
	/** For a person in Admin: wrong_amount | wrong_mode | paid_again | no_account */
	problem: text(),
	live: boolean(),
	/** Paymob's own order number: it is signed, our reference isn't. */
	paymobOrder: text("paymob_order"),
	paymobTransaction: text("paymob_transaction"),
	paidAt: timestamp("paid_at", { withTimezone: true, mode: 'string' }),
	/** The paid months after this payment. Null for a pack, and for a plan payment kept as credit. */
	paidUntil: timestamp("paid_until", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("chat_payments_transaction_key").using("btree", table.paymobTransaction),
	index("chat_payments_account_idx").using("btree", table.accountId, table.createdAt.desc()),
	index("chat_payments_open_idx").using("btree", table.createdAt).where(sql`state IN ('pending', 'processing', 'failed')`),
	foreignKey({ columns: [table.accountId], foreignColumns: [chatAccounts.id], name: "chat_payments_account_id_fkey" }).onDelete("set null"),
	check("chat_payments_item_check", sql`item IN ('start', 'grow', 'scale', 'replies_1000', 'replies_5000')`),
	check("chat_payments_state_check", sql`state IN ('pending', 'processing', 'paid', 'failed', 'expired') AND (state = 'paid') = (paid_at IS NOT NULL)`),
	check("chat_payments_problem_check", sql`problem IN ('wrong_amount', 'wrong_mode', 'paid_again', 'no_account')`),
	check("chat_payments_amount_check", sql`amount >= 0 AND price > 0 AND unused >= 0`),
]);

/** One website with a chat (0256): a store on Tallaby, with the store's own id, or an outside website. */
export const chatSites = pgTable("chat_sites", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	accountId: uuid("account_id").notNull(),
	/** Null for an outside website. */
	storeId: uuid("store_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	/** An outside website's address (0259), and the same without "www." in lower case. */
	website: text(),
	host: text(),
	/** In the line of code on the website. Not a secret. */
	publicKey: text("public_key"),
	/** When our code was found on the website. */
	verifiedAt: timestamp("verified_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	check("chat_sites_website_check", sql`(store_id IS NOT NULL AND website IS NULL AND host IS NULL AND public_key IS NULL AND verified_at IS NULL) OR (store_id IS NULL AND website IS NOT NULL AND host IS NOT NULL AND host = lower(host) AND public_key IS NOT NULL)`),
	uniqueIndex("chat_sites_public_key_key").using("btree", table.publicKey),
	uniqueIndex("chat_sites_account_host_key").using("btree", table.accountId, table.host),
	unique("chat_sites_store_key").on(table.storeId),
	unique("chat_sites_id_account_key").on(table.id, table.accountId),
	index("chat_sites_account_idx").using("btree", table.accountId),
	foreignKey({ columns: [table.accountId], foreignColumns: [chatAccounts.id], name: "chat_sites_account_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.storeId], foreignColumns: [stores.id], name: "chat_sites_store_id_fkey" }).onDelete("cascade"),
	check("chat_sites_store_check", sql`store_id IS NULL OR store_id = id`),
]);

/** Websites that used their free trial (0259), as a SHA-256 of the host. Kept when the account is deleted. */
export const chatTrials = pgTable("chat_trials", {
	hostHash: text("host_hash").primaryKey().notNull(),
	accountId: uuid("account_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, () => [check("chat_trials_hash_check", sql`host_hash ~ '^[0-9a-f]{64}$'`)]);

/** Reading an outside website (0259): one row per site, worked in slices under a lease. */
export const chatSiteReads = pgTable("chat_site_reads", {
	siteId: uuid("site_id").primaryKey().notNull(),
	accountId: uuid("account_id").notNull(),
	/** waiting | reading | done | stopped */
	state: text().default('waiting').notNull(),
	/** The reading going on or last ended, and the one the chat answers from. */
	run: uuid().defaultRandom().notNull(),
	liveRun: uuid("live_run"),
	position: jsonb(),
	products: integer().default(0).notNull(),
	pages: integer().default(0).notNull(),
	reason: text(),
	lease: uuid(),
	leaseUntil: timestamp("lease_until", { withTimezone: true, mode: 'string' }),
	/** The website was too busy: not before this. */
	nextAt: timestamp("next_at", { withTimezone: true, mode: 'string' }),
	startedAt: timestamp("started_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	endedAt: timestamp("ended_at", { withTimezone: true, mode: 'string' }),
	liveAt: timestamp("live_at", { withTimezone: true, mode: 'string' }),
	/** `liveRun` is the seller's own product file, not a reading. */
	fromFile: boolean("from_file").default(false).notNull(),
	/** Found on the website's pages by the AI, waiting for the seller's yes. */
	suggestions: jsonb().default([]).notNull(),
	/** A hash of the pages they came from. */
	suggestedFor: text("suggested_for"),
}, (table) => [
	index("chat_site_reads_open_idx").using("btree", table.startedAt).where(sql`state IN ('waiting', 'reading')`),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "chat_site_reads_site_fkey" }).onDelete("cascade"),
	check("chat_site_reads_state_check", sql`state IN ('waiting', 'reading', 'done', 'stopped')`),
	check("chat_site_reads_reason_check", sql`reason IS NULL OR reason IN ('unreachable', 'blocked', 'moved', 'needs_browser', 'sitemap_off', 'no_products', 'too_few')`),
	check("chat_site_reads_lease_check", sql`(lease IS NULL) = (lease_until IS NULL)`),
]);

/** The products a reading found on an outside website (0259). The chat uses the rows of `chat_site_reads.live_run`. */
export const chatProducts = pgTable("chat_products", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	accountId: uuid("account_id").notNull(),
	siteId: uuid("site_id").notNull(),
	run: uuid().notNull(),
	url: text().notNull(),
	title: text().notNull(),
	/** What the website showed at `seenAt`; null = not sure. */
	price: numeric({ precision: 12, scale: 3 }),
	/** Choices cost different amounts, and `price` is the lowest. */
	priceFrom: boolean("price_from").default(false).notNull(),
	listPrice: numeric("list_price", { precision: 12, scale: 3 }),
	currency: text(),
	available: boolean(),
	options: jsonb().$type<{ name: string; values: string[] }[]>().default([]).notNull(),
	image: text(),
	summary: text().default('').notNull(),
	searchText: text("search_text").notNull(),
	/** The seller doesn't want it in the chat. Kept by the next reading. */
	hidden: boolean().default(false).notNull(),
	seenAt: timestamp("seen_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("chat_products_run_url_key").on(table.siteId, table.run, table.url),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "chat_products_site_fkey" }).onDelete("cascade"),
	check("chat_products_url_check", sql`url ~ '^https?://' AND length(url) <= 2000`),
	check("chat_products_price_check", sql`(price IS NULL AND list_price IS NULL) OR (price > 0 AND (list_price IS NULL OR list_price > price))`),
]);

/** Pieces of an outside website's rules pages (0259), by reading like `chatProducts`. */
/** A document the seller of an outside website added (0259): its name and size. Its text is in `chat_texts`; the file is never kept. */
export const chatDocuments = pgTable("chat_documents", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	accountId: uuid("account_id").notNull(),
	siteId: uuid("site_id").notNull(),
	name: text().notNull(),
	/** pdf | word | sheet | text */
	kind: text().notNull(),
	chars: integer().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("chat_documents_site_idx").using("btree", table.siteId, table.createdAt),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "chat_documents_site_fkey" }).onDelete("cascade"),
	check("chat_documents_kind_check", sql`kind IN ('pdf', 'word', 'sheet', 'text')`),
]);

/** What shoppers did with the chat on an outside website (0259), one row a Cairo day: numbers only. */
export const chatDaily = pgTable("chat_daily", {
	siteId: uuid("site_id").notNull(),
	accountId: uuid("account_id").notNull(),
	day: date().notNull(),
	opened: integer().default(0).notNull(),
	clicked: integer().default(0).notNull(),
}, (table) => [
	primaryKey({ columns: [table.siteId, table.day], name: "chat_daily_pkey" }),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "chat_daily_site_fkey" }).onDelete("cascade"),
]);

export const chatTexts = pgTable("chat_texts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	accountId: uuid("account_id").notNull(),
	siteId: uuid("site_id").notNull(),
	run: uuid().notNull(),
	url: text().notNull(),
	title: text().default('').notNull(),
	piece: integer().notNull(),
	body: text().notNull(),
	searchText: text("search_text").notNull(),
	/** A piece of a document instead of a page: `run` is the document's id. */
	documentId: uuid("document_id"),
	/** For documents: the words a question can find it by. */
	roots: text().array().default([]).notNull(),
}, (table) => [
	index("chat_texts_document_idx").using("btree", table.documentId).where(sql`document_id IS NOT NULL`),
	foreignKey({ columns: [table.documentId], foreignColumns: [chatDocuments.id], name: "chat_texts_document_id_fkey" }).onDelete("cascade"),
	unique("chat_texts_run_url_key").on(table.siteId, table.run, table.url, table.piece),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "chat_texts_site_fkey" }).onDelete("cascade"),
	check("chat_texts_url_check", sql`length(url) <= 2000`),
]);

/**
 * Tallaby Chat, the AI sales agent of a store (0256, ROADMAP.md F-206b): the pilot
 * list, the pause and the seller's settings (`chatSettingsSchema` in
 * `@workspace/chat-agent`). Server-only like every table here: RLS on, no policies.
 */
export const storeChatSettings = pgTable("store_chat_settings", {
	siteId: uuid("site_id").primaryKey().notNull(),
	accountId: uuid("account_id").notNull(),
	/** Set in Admin only. */
	pilot: boolean().default(false).notNull(),
	paused: boolean().default(false).notNull(),
	config: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_chat_settings_account_idx").using("btree", table.accountId),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "store_chat_settings_site_fkey" }).onDelete("cascade"),
	check("store_chat_settings_config_check", sql`jsonb_typeof(config) = 'object'`),
]);

/** The seller's own questions and answers for Tallaby Chat (0256). */
export const storeChatKnowledge = pgTable("store_chat_knowledge", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	siteId: uuid("site_id").notNull(),
	accountId: uuid("account_id").notNull(),
	question: text().notNull(),
	answer: text().notNull(),
	/** Shown as a button on the chat's first screen. */
	isButton: boolean("is_button").default(false).notNull(),
	position: integer().default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_chat_knowledge_site_idx").using("btree", table.siteId, table.position),
	index("store_chat_knowledge_account_idx").using("btree", table.accountId),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "store_chat_knowledge_site_fkey" }).onDelete("cascade"),
	check("store_chat_knowledge_question_check", sql`char_length(question) BETWEEN 1 AND 200`),
	check("store_chat_knowledge_answer_check", sql`char_length(answer) BETWEEN 1 AND 1000`),
]);

/** A shopper's chat with a store (0256). Deleted 90 days after its last message. */
export const storeChatConversations = pgTable("store_chat_conversations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	siteId: uuid("site_id").notNull(),
	accountId: uuid("account_id").notNull(),
	/** SHA-256, hex, of the random id in the shopper's cookie. */
	visitorHash: text("visitor_hash").notNull(),
	/** 'ar' | 'en' */
	locale: text().notNull(),
	needsHuman: boolean("needs_human").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lastMessageAt: timestamp("last_message_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("store_chat_conversations_visitor_idx").using("btree", table.siteId, table.visitorHash, table.lastMessageAt.desc().nullsFirst()),
	index("store_chat_conversations_site_idx").using("btree", table.siteId, table.lastMessageAt.desc().nullsFirst(), table.id),
	index("store_chat_conversations_account_idx").using("btree", table.accountId),
	index("store_chat_conversations_last_idx").using("btree", table.lastMessageAt),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "store_chat_conversations_site_fkey" }).onDelete("cascade"),
	check("store_chat_conversations_visitor_check", sql`visitor_hash ~ '^[0-9a-f]{64}$'`),
	check("store_chat_conversations_locale_check", sql`locale IN ('ar', 'en')`),
]);

/** One question or one answer of a chat (0256). Phone numbers are masked before it is saved. */
export const storeChatMessages = pgTable("store_chat_messages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	conversationId: uuid("conversation_id").notNull(),
	siteId: uuid("site_id").notNull(),
	accountId: uuid("account_id").notNull(),
	/** Made by the page for each message: its question and its answer share it. */
	turnId: uuid("turn_id").notNull(),
	/** 'user' | 'assistant' */
	role: text().notNull(),
	/** 'user' | 'ready' | 'ai' | 'failed' */
	kind: text().notNull(),
	body: text().notNull(),
	topic: text(),
	productIds: uuid("product_ids").array().default([]).notNull(),
	/** The AI didn't know, and sent the shopper to the store. */
	needsHuman: boolean("needs_human").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("store_chat_messages_turn_key").using("btree", table.siteId, table.turnId, table.role),
	index("store_chat_messages_conversation_idx").using("btree", table.conversationId, table.createdAt),
	index("store_chat_messages_unanswered_idx").using("btree", table.siteId, table.createdAt.desc().nullsFirst()).where(sql`needs_human`),
	index("store_chat_messages_account_idx").using("btree", table.accountId),
	foreignKey({ columns: [table.conversationId], foreignColumns: [storeChatConversations.id], name: "store_chat_messages_conversation_id_fkey" }).onDelete("cascade"),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "store_chat_messages_site_fkey" }).onDelete("cascade"),
	check("store_chat_messages_role_check", sql`role IN ('user', 'assistant')`),
	check("store_chat_messages_kind_check", sql`kind IN ('user', 'ready', 'ai', 'failed')`),
	check("store_chat_messages_body_check", sql`char_length(body) <= 4000`),
]);

/** AI replies a seller account used in a period (0256): a Cairo month, or 'once' for the Free plan. */
export const storeChatPeriods = pgTable("store_chat_periods", {
	accountId: uuid("account_id").notNull(),
	period: text().notNull(),
	used: integer().default(0).notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	primaryKey({ columns: [table.accountId, table.period], name: "store_chat_periods_pkey" }),
	foreignKey({ columns: [table.accountId], foreignColumns: [chatAccounts.id], name: "store_chat_periods_account_id_fkey" }).onDelete("cascade"),
	check("store_chat_periods_period_check", sql`period IN ('once', 'trial', 'packs') OR period ~ '^\\d{4}-\\d{2}$' OR period ~ '^p-\\d{4}-\\d{2}-\\d{2}$'`),
	check("store_chat_periods_used_check", sql`used >= 0`),
]);

/** The claim behind each AI reply (0256): one per message, so it is counted once and given back when unanswered. */
export const storeChatClaims = pgTable("store_chat_claims", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	siteId: uuid("site_id").notNull(),
	accountId: uuid("account_id").notNull(),
	turnId: uuid("turn_id").notNull(),
	period: text().notNull(),
	/** 'open' while the AI answers, then 'spent', or 'returned' when given back. */
	state: text().default('open').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("store_chat_claims_turn_key").on(table.siteId, table.turnId),
	index("store_chat_claims_site_idx").using("btree", table.siteId, table.createdAt).where(sql`state <> 'returned'`),
	index("store_chat_claims_open_idx").using("btree", table.createdAt).where(sql`state = 'open'`),
	index("store_chat_claims_account_idx").using("btree", table.accountId),
	index("store_chat_claims_trial_idx").using("btree", table.createdAt).where(sql`period = 'trial' AND state <> 'returned'`),
	foreignKey({ columns: [table.siteId, table.accountId], foreignColumns: [chatSites.id, chatSites.accountId], name: "store_chat_claims_site_fkey" }).onDelete("cascade"),
	check("store_chat_claims_state_check", sql`state IN ('open', 'spent', 'returned')`),
]);
