import { relations } from "drizzle-orm/relations";
import { storeAffiliates, storeAffiliateClicks, storeAffiliateOrders, storeAffiliatePayouts, storeExpenses, supplierProducts, productCosts, productCrossSells, productQuantityOffers, storeDiscountRules, storeBuilds, storeBuildItems, storeBuildClaims, storeBuildIntakes } from "./schema";
import { sellerCategoryProductPositions, oauthClients, agentGrants, oauthAuthCodes, agentTokens, agentToolCalls, agentRateWindows, agentPendingActions, agentReadCounts } from "./schema";
import { productStoreSplit } from "./schema";
import { hrApplications, hrAnswers, hrCandidates, hrDepartments, hrEvaluations, hrEvents, hrFiles, hrFormVersions, hrInterviewers, hrInterviews, hrJobMembers, hrJobStages, hrJobs, hrMembers, hrMessages, hrMessageTemplates, hrMessageTemplateVersions, hrNotes, hrReviewers, hrScorecardVersions } from "./schema";
import { partners, partnerIdentities, partnerLinkClicks, partnerNotifications, partnerCloseCodes, partnerTerms, salesLinkClicks } from "./schema";
import { adminGrants, salesInvitations, salesMemberPeriods, salesMembers, salesPlanVersions, salesTemplates } from "./schema";
import { salesLeadActivities, salesLeadImports, salesLeads, salesMerchantRequests } from "./schema";
import { productDownsells } from "./schema";
import { productBundleItems } from "./schema";
import { storeSizeCharts, storeSizeChartTargets } from "./schema";
import { productAiPrompts } from "./schema";
import { sellerImageImports, storeWebhooks, storeWebhookEvents } from "./schema";
import { aiMessages, mateQuestions } from "./schema";
import { chatAccounts, chatSites, storeChatClaims, storeChatConversations, storeChatKnowledge, storeChatMessages, storeChatPeriods, storeChatSettings } from "./schema";
import { storefrontUiLanguages } from "./schema";
import { storeStaff, sellerAuditLog, registeredDomains, domainOrders } from "./schema";
import { storeShippingRules } from "./schema";
import { tallabyPayWallets, tallabyPaySales, tallabyPayPayouts, tallabyPayEntries, tallabyPayKyc, identityChecks } from "./schema";
import { sellerSetupReminders, sellerEmailOptOuts } from "./schema";
import { storeMessageMutes, storeOrderEmailSettings, storeWhatsappSettings, whatsappSettings, whatsappContacts, whatsappMessages, whatsappInbound } from "./schema";
import { souqListedProducts, souqListedStores, souqProductExclusions, souqStoreExclusions } from "./schema";
import { stores, storeBlockedPhones, storeCartReminderSettings, storeCartReminderSends, storeProducts, storeDesignSystems, storePages, storeSiteRevisions, templateInstalls, mediaFolders, mediaAssets, savedBlocks, storeForms, storeFormSubmissions, cmsCollections, cmsItems, cmsItemRevisions, storeIntegrations, storeShippingZones, storeSettingsAudit, sellerWalletTopUps, adminAuditLog, platformBlogPosts, sellerProductCategories, sellerProductBrands, adminNotifications, sellerNotifications, shipmentCarrierEvents, aiUsageLogs, featureRequests, featureRequestVotes, referralCommissions, referralPayouts, sellerWelcomeGifts, storeCheckoutLeads, storeCustomerNotes, sellerPushSubscriptions, sellerPushSettings, adminPushSubscriptions, stockMovements, storeStockSubscriptions, storeEmailCampaigns, storeEmailCampaignRecipients, storeEmailUnsubscribes, storeWinbackSends, storeAppRequests, storeAppInstalls, themeRequests, themeReviews, mediaBuyers, mediaBuyerReports, freelancers, freelancerServices, talentSaved, talentJobs, talentProposals, talentInvitations, talentBlockedTexts, talentConversations, talentConversationMembers, talentMessages, talentFiles, talentChatReports, talentServiceRequests, talentQuotes, talentProjects, talentProjectEvents, freelancerPortfolioItems, freelancerEvents, freelancerRatings, freelancerReports } from "./schema";
import { users, deliveries, shipments, orders, payments, paymentMethods, carts, categories, sellers, coupons, notifications, contacts, userAddresses, products, productVariants, refunds, returns, orderItems, shipmentItems, productQuestions, shippingAddresses, couponUsage, cartItems, reviews, returnItems, reviewVotes, searchLogs, sellerPayoutItems, sellerPayouts, reviewComments, userDevices, wishlistItems, wishlists, brands, productAnswers, userRewards, productTranslations, digitalProducts, digitalOrders, sellerCategories, sellerWallet, walletTransactions, digitalFiles, licenseKeys, digitalBundleItems, digitalAccessLogs, shippingProviders, shipmentBatches, shipmentBatchItems, userWallets, userWalletTransactions, walletTopUps, walletPayoutRequests, affiliates, affiliateCommissions } from "./schema";

export const deliveriesRelations = relations(deliveries, ({one}) => ({
	user: one(users, {
		fields: [deliveries.driverId],
		references: [users.id]
	}),
	shipment: one(shipments, {
		fields: [deliveries.shipmentId],
		references: [shipments.id]
	}),
}));

export const usersRelations = relations(users, ({one, many}) => ({
	shipments: many(shipments),
	deliveries: many(deliveries),
	carts: many(carts),
	notifications: many(notifications),
	paymentMethods: many(paymentMethods),
	refunds: many(refunds),
	sellers: many(sellers),
	productQuestions: many(productQuestions),
	shippingAddresses: many(shippingAddresses),
	couponUsages: many(couponUsage),
	returns: many(returns),
	reviews: many(reviews),
	reviewVotes: many(reviewVotes),
	searchLogs: many(searchLogs),
	reviewComments: many(reviewComments),
	userAddresses: many(userAddresses),
	userDevices: many(userDevices),
	wishlists: many(wishlists),
	user: one(users, {
		fields: [users.referredBy],
		references: [users.id],
		relationName: "users_referredBy_users_id"
	}),
	users: many(users, {
		relationName: "users_referredBy_users_id"
	}),
	productAnswers: many(productAnswers),
	orders: many(orders),
	userRewards: many(userRewards),
	digitalOrders: many(digitalOrders),
	digitalAccessLogs: many(digitalAccessLogs),
	shipmentBatches: many(shipmentBatches),
	shipmentBatchItems: many(shipmentBatchItems),
	userWallet: one(userWallets),
	userWalletTransactions: many(userWalletTransactions),
	walletTopUps: many(walletTopUps),
	walletPayoutRequests_userId: many(walletPayoutRequests, {
		relationName: "walletPayoutRequests_userId_users_id"
	}),
	walletPayoutRequests_reviewedBy: many(walletPayoutRequests, {
		relationName: "walletPayoutRequests_reviewedBy_users_id"
	}),
}));

export const shipmentsRelations = relations(shipments, ({one, many}) => ({
	deliveries: many(deliveries),
	shipmentItems: many(shipmentItems),
	order: one(orders, {
		fields: [shipments.orderId],
		references: [orders.id]
	}),
	seller: one(sellers, {
		fields: [shipments.sellerId],
		references: [sellers.id]
	}),
	provider: one(shippingProviders, {
		fields: [shipments.providerId],
		references: [shippingProviders.id]
	}),
	rider: one(users, {
		fields: [shipments.riderId],
		references: [users.id]
	}),
	storeIntegration: one(storeIntegrations, {
		fields: [shipments.storeIntegrationId],
		references: [storeIntegrations.id]
	}),
	carrierEvents: many(shipmentCarrierEvents),
}));

export const shippingProvidersRelations = relations(shippingProviders, ({many}) => ({
	shipments: many(shipments),
	shipmentBatches: many(shipmentBatches),
}));

export const shipmentBatchesRelations = relations(shipmentBatches, ({one, many}) => ({
	provider: one(shippingProviders, {
		fields: [shipmentBatches.providerId],
		references: [shippingProviders.id]
	}),
	createdByUser: one(users, {
		fields: [shipmentBatches.createdBy],
		references: [users.id]
	}),
	items: many(shipmentBatchItems),
}));

export const shipmentBatchItemsRelations = relations(shipmentBatchItems, ({one}) => ({
	batch: one(shipmentBatches, {
		fields: [shipmentBatchItems.batchId],
		references: [shipmentBatches.id]
	}),
	order: one(orders, {
		fields: [shipmentBatchItems.orderId],
		references: [orders.id]
	}),
	rider: one(users, {
		fields: [shipmentBatchItems.riderId],
		references: [users.id]
	}),
}));

export const paymentsRelations = relations(payments, ({one}) => ({
	order: one(orders, {
		fields: [payments.orderId],
		references: [orders.id]
	}),
	paymentMethod: one(paymentMethods, {
		fields: [payments.paymentMethodId],
		references: [paymentMethods.id]
	}),
}));

export const ordersRelations = relations(orders, ({one, many}) => ({
	payments: many(payments),
	refunds: many(refunds),
	couponUsages: many(couponUsage),
	shipments: many(shipments),
	returns: many(returns),
	reviews: many(reviews),
	sellerPayoutItems: many(sellerPayoutItems),
	orderItems: many(orderItems),
	digitalOrders: many(digitalOrders),
	walletTransactions: many(walletTransactions),
	shipmentBatchItems: many(shipmentBatchItems),
	userAddress_billingAddressId: one(userAddresses, {
		fields: [orders.billingAddressId],
		references: [userAddresses.id],
		relationName: "orders_billingAddressId_userAddresses_id"
	}),
	cart: one(carts, {
		fields: [orders.cartId],
		references: [carts.id]
	}),
	userAddress_shippingAddressId: one(userAddresses, {
		fields: [orders.shippingAddressId],
		references: [userAddresses.id],
		relationName: "orders_shippingAddressId_userAddresses_id"
	}),
	user: one(users, {
		fields: [orders.userId],
		references: [users.id]
	}),
	store: one(stores, {
		fields: [orders.storeId],
		references: [stores.id]
	}),
}));

export const paymentMethodsRelations = relations(paymentMethods, ({one, many}) => ({
	payments: many(payments),
	userAddress: one(userAddresses, {
		fields: [paymentMethods.billingAddressId],
		references: [userAddresses.id]
	}),
	user: one(users, {
		fields: [paymentMethods.userId],
		references: [users.id]
	}),
}));

export const cartsRelations = relations(carts, ({one, many}) => ({
	user: one(users, {
		fields: [carts.userId],
		references: [users.id]
	}),
	cartItems: many(cartItems),
	orders: many(orders),
	store: one(stores, {
		fields: [carts.storeId],
		references: [stores.id]
	}),
}));

export const categoriesRelations = relations(categories, ({one, many}) => ({
	category: one(categories, {
		fields: [categories.parentId],
		references: [categories.id],
		relationName: "categories_parentId_categories_id"
	}),
	categories: many(categories, {
		relationName: "categories_parentId_categories_id"
	}),
	products: many(products),
}));

export const couponsRelations = relations(coupons, ({one, many}) => ({
	seller: one(sellers, {
		fields: [coupons.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [coupons.storeId],
		references: [stores.id]
	}),
	couponUsages: many(couponUsage),
}));

export const sellersRelations = relations(sellers, ({one, many}) => ({
	stores: many(stores),
	coupons: many(coupons),
	user: one(users, {
		fields: [sellers.id],
		references: [users.id]
	}),
	cartItems: many(cartItems),
	shipments: many(shipments),
	reviews: many(reviews),
	sellerPayouts: many(sellerPayouts),
	reviewComments: many(reviewComments),
	orderItems: many(orderItems),
	products: many(products),
	productAnswers: many(productAnswers),
	digitalProducts: many(digitalProducts),
	sellerWallet: many(sellerWallet),
	sellerCategories: many(sellerCategories),
	walletTransactions: many(walletTransactions),
	adminAuditLog: many(adminAuditLog),
	storefrontUiLanguagesRequested: many(storefrontUiLanguages),
}));

export const notificationsRelations = relations(notifications, ({one}) => ({
	user: one(users, {
		fields: [notifications.userId],
		references: [users.id]
	}),
}));

export const contactsRelations = relations(contacts, ({one}) => ({
	user: one(users, {
		fields: [contacts.userId],
		references: [users.id]
	}),
}));

export const userAddressesRelations = relations(userAddresses, ({one, many}) => ({
	paymentMethods: many(paymentMethods),
	user: one(users, {
		fields: [userAddresses.userId],
		references: [users.id]
	}),
	orders_billingAddressId: many(orders, {
		relationName: "orders_billingAddressId_userAddresses_id"
	}),
	orders_shippingAddressId: many(orders, {
		relationName: "orders_shippingAddressId_userAddresses_id"
	}),
}));

export const productVariantsRelations = relations(productVariants, ({one, many}) => ({
	product: one(products, {
		fields: [productVariants.productId],
		references: [products.id]
	}),
	wishlistItems: many(wishlistItems),
	orderItems: many(orderItems),
}));

export const productsRelations = relations(products, ({one, many}) => ({
	productVariants: many(productVariants),
	productQuestions: many(productQuestions),
	cartItems: many(cartItems),
	reviews: many(reviews),
	searchLogs: many(searchLogs),
	wishlistItems: many(wishlistItems),
	orderItems: many(orderItems),
	digitalProducts: many(digitalProducts),
	brand: one(brands, {
		fields: [products.brandId],
		references: [brands.id]
	}),
	category: one(categories, {
		fields: [products.categoryId],
		references: [categories.id]
	}),
	seller: one(sellers, {
		fields: [products.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [products.storeId],
		references: [stores.id]
	}),
	sellerCategory: one(sellerProductCategories, {
		fields: [products.sellerCategoryId],
		references: [sellerProductCategories.id]
	}),
	sellerBrand: one(sellerProductBrands, {
		fields: [products.sellerBrandId],
		references: [sellerProductBrands.id]
	}),
	productTranslations: many(productTranslations),
	costs: many(productCosts),
}));

export const productCostsRelations = relations(productCosts, ({one}) => ({
	product: one(products, {
		fields: [productCosts.productId],
		references: [products.id]
	}),
}));

export const supplierProductsRelations = relations(supplierProducts, ({one}) => ({
	store: one(stores, {
		fields: [supplierProducts.storeId],
		references: [stores.id]
	}),
	product: one(products, {
		fields: [supplierProducts.productId],
		references: [products.id]
	}),
	variant: one(productVariants, {
		fields: [supplierProducts.variantId],
		references: [productVariants.id]
	}),
}));

export const storeExpensesRelations = relations(storeExpenses, ({one}) => ({
	seller: one(sellers, {
		fields: [storeExpenses.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [storeExpenses.storeId],
		references: [stores.id]
	}),
}));

export const storeAffiliatesRelations = relations(storeAffiliates, ({one, many}) => ({
	seller: one(sellers, { fields: [storeAffiliates.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [storeAffiliates.storeId], references: [stores.id] }),
	clicks: many(storeAffiliateClicks),
	orders: many(storeAffiliateOrders),
	payouts: many(storeAffiliatePayouts),
}));

export const storeAffiliateClicksRelations = relations(storeAffiliateClicks, ({one}) => ({
	affiliate: one(storeAffiliates, { fields: [storeAffiliateClicks.affiliateId], references: [storeAffiliates.id] }),
}));

export const storeAffiliateOrdersRelations = relations(storeAffiliateOrders, ({one}) => ({
	affiliate: one(storeAffiliates, { fields: [storeAffiliateOrders.affiliateId], references: [storeAffiliates.id] }),
	order: one(orders, { fields: [storeAffiliateOrders.orderId], references: [orders.id] }),
}));

export const storeAffiliatePayoutsRelations = relations(storeAffiliatePayouts, ({one}) => ({
	affiliate: one(storeAffiliates, { fields: [storeAffiliatePayouts.affiliateId], references: [storeAffiliates.id] }),
}));

export const sellerProductCategoriesRelations = relations(sellerProductCategories, ({one, many}) => ({
	seller: one(sellers, {
		fields: [sellerProductCategories.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [sellerProductCategories.storeId],
		references: [stores.id]
	}),
	sourceCategory: one(categories, {
		fields: [sellerProductCategories.sourceCategoryId],
		references: [categories.id]
	}),
	parent: one(sellerProductCategories, {
		fields: [sellerProductCategories.parentId],
		references: [sellerProductCategories.id],
		relationName: "sellerProductCategories_parentId_sellerProductCategories_id"
	}),
	children: many(sellerProductCategories, {
		relationName: "sellerProductCategories_parentId_sellerProductCategories_id"
	}),
	products: many(products),
}));

export const sellerProductBrandsRelations = relations(sellerProductBrands, ({one, many}) => ({
	seller: one(sellers, {
		fields: [sellerProductBrands.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [sellerProductBrands.storeId],
		references: [stores.id]
	}),
	sourceBrand: one(brands, {
		fields: [sellerProductBrands.sourceBrandId],
		references: [brands.id]
	}),
	products: many(products),
}));

export const refundsRelations = relations(refunds, ({one}) => ({
	order: one(orders, {
		fields: [refunds.orderId],
		references: [orders.id]
	}),
	user: one(users, {
		fields: [refunds.refundedBy],
		references: [users.id]
	}),
	return: one(returns, {
		fields: [refunds.returnId],
		references: [returns.id]
	}),
}));

export const returnsRelations = relations(returns, ({one, many}) => ({
	refunds: many(refunds),
	order: one(orders, {
		fields: [returns.orderId],
		references: [orders.id]
	}),
	user: one(users, {
		fields: [returns.userId],
		references: [users.id]
	}),
	returnItems: many(returnItems),
}));

export const shipmentItemsRelations = relations(shipmentItems, ({one}) => ({
	orderItem: one(orderItems, {
		fields: [shipmentItems.orderItemId],
		references: [orderItems.id]
	}),
	shipment: one(shipments, {
		fields: [shipmentItems.shipmentId],
		references: [shipments.id]
	}),
}));

export const orderItemsRelations = relations(orderItems, ({one, many}) => ({
	shipmentItems: many(shipmentItems),
	reviews: many(reviews),
	returnItems: many(returnItems),
	sellerPayoutItems: many(sellerPayoutItems),
	order: one(orders, {
		fields: [orderItems.orderId],
		references: [orders.id]
	}),
	product: one(products, {
		fields: [orderItems.productId],
		references: [products.id]
	}),
	seller: one(sellers, {
		fields: [orderItems.sellerId],
		references: [sellers.id]
	}),
	productVariant: one(productVariants, {
		fields: [orderItems.variantId],
		references: [productVariants.id]
	}),
	digitalOrders: many(digitalOrders),
}));

export const productQuestionsRelations = relations(productQuestions, ({one, many}) => ({
	product: one(products, {
		fields: [productQuestions.productId],
		references: [products.id]
	}),
	user: one(users, {
		fields: [productQuestions.userId],
		references: [users.id]
	}),
	productAnswers: many(productAnswers),
}));

export const shippingAddressesRelations = relations(shippingAddresses, ({one}) => ({
	user: one(users, {
		fields: [shippingAddresses.userId],
		references: [users.id]
	}),
}));

export const couponUsageRelations = relations(couponUsage, ({one}) => ({
	coupon: one(coupons, {
		fields: [couponUsage.couponId],
		references: [coupons.id]
	}),
	order: one(orders, {
		fields: [couponUsage.orderId],
		references: [orders.id]
	}),
	user: one(users, {
		fields: [couponUsage.userId],
		references: [users.id]
	}),
}));

export const cartItemsRelations = relations(cartItems, ({one}) => ({
	cart: one(carts, {
		fields: [cartItems.cartId],
		references: [carts.id]
	}),
	product: one(products, {
		fields: [cartItems.productId],
		references: [products.id]
	}),
	seller: one(sellers, {
		fields: [cartItems.sellerId],
		references: [sellers.id]
	}),
}));

export const reviewsRelations = relations(reviews, ({one, many}) => ({
	order: one(orders, {
		fields: [reviews.orderId],
		references: [orders.id]
	}),
	orderItem: one(orderItems, {
		fields: [reviews.orderItemId],
		references: [orderItems.id]
	}),
	product: one(products, {
		fields: [reviews.productId],
		references: [products.id]
	}),
	seller: one(sellers, {
		fields: [reviews.sellerId],
		references: [sellers.id]
	}),
	user: one(users, {
		fields: [reviews.userId],
		references: [users.id]
	}),
	reviewVotes: many(reviewVotes),
	reviewComments: many(reviewComments),
}));

export const returnItemsRelations = relations(returnItems, ({one}) => ({
	orderItem: one(orderItems, {
		fields: [returnItems.orderItemId],
		references: [orderItems.id]
	}),
	return: one(returns, {
		fields: [returnItems.returnId],
		references: [returns.id]
	}),
}));

export const reviewVotesRelations = relations(reviewVotes, ({one}) => ({
	review: one(reviews, {
		fields: [reviewVotes.reviewId],
		references: [reviews.id]
	}),
	user: one(users, {
		fields: [reviewVotes.userId],
		references: [users.id]
	}),
}));

export const searchLogsRelations = relations(searchLogs, ({one}) => ({
	product: one(products, {
		fields: [searchLogs.clickedProductId],
		references: [products.id]
	}),
	user: one(users, {
		fields: [searchLogs.userId],
		references: [users.id]
	}),
}));

export const sellerPayoutItemsRelations = relations(sellerPayoutItems, ({one}) => ({
	order: one(orders, {
		fields: [sellerPayoutItems.orderId],
		references: [orders.id]
	}),
	orderItem: one(orderItems, {
		fields: [sellerPayoutItems.orderItemId],
		references: [orderItems.id]
	}),
	sellerPayout: one(sellerPayouts, {
		fields: [sellerPayoutItems.payoutId],
		references: [sellerPayouts.id]
	}),
}));

export const sellerPayoutsRelations = relations(sellerPayouts, ({one, many}) => ({
	sellerPayoutItems: many(sellerPayoutItems),
	seller: one(sellers, {
		fields: [sellerPayouts.sellerId],
		references: [sellers.id]
	}),
}));

export const reviewCommentsRelations = relations(reviewComments, ({one}) => ({
	review: one(reviews, {
		fields: [reviewComments.reviewId],
		references: [reviews.id]
	}),
	seller: one(sellers, {
		fields: [reviewComments.sellerId],
		references: [sellers.id]
	}),
	user: one(users, {
		fields: [reviewComments.userId],
		references: [users.id]
	}),
}));

export const userDevicesRelations = relations(userDevices, ({one}) => ({
	user: one(users, {
		fields: [userDevices.userId],
		references: [users.id]
	}),
}));

export const wishlistItemsRelations = relations(wishlistItems, ({one}) => ({
	product: one(products, {
		fields: [wishlistItems.productId],
		references: [products.id]
	}),
	productVariant: one(productVariants, {
		fields: [wishlistItems.variantId],
		references: [productVariants.id]
	}),
	wishlist: one(wishlists, {
		fields: [wishlistItems.wishlistId],
		references: [wishlists.id]
	}),
}));

export const wishlistsRelations = relations(wishlists, ({one, many}) => ({
	wishlistItems: many(wishlistItems),
	user: one(users, {
		fields: [wishlists.userId],
		references: [users.id]
	}),
}));

export const brandsRelations = relations(brands, ({many}) => ({
	products: many(products),
}));

export const productAnswersRelations = relations(productAnswers, ({one}) => ({
	productQuestion: one(productQuestions, {
		fields: [productAnswers.questionId],
		references: [productQuestions.id]
	}),
	seller: one(sellers, {
		fields: [productAnswers.sellerId],
		references: [sellers.id]
	}),
	user: one(users, {
		fields: [productAnswers.userId],
		references: [users.id]
	}),
}));

export const userRewardsRelations = relations(userRewards, ({one}) => ({
	user: one(users, {
		fields: [userRewards.userId],
		references: [users.id]
	}),
}));

export const productTranslationsRelations = relations(productTranslations, ({one}) => ({
	product: one(products, {
		fields: [productTranslations.productId],
		references: [products.id]
	}),
}));

export const digitalProductsRelations = relations(digitalProducts, ({one, many}) => ({
	product: one(products, {
		fields: [digitalProducts.productId],
		references: [products.id]
	}),
	seller: one(sellers, {
		fields: [digitalProducts.sellerId],
		references: [sellers.id]
	}),
	digitalOrders: many(digitalOrders),
	digitalFiles: many(digitalFiles),
	licenseKeys: many(licenseKeys),
	bundleItems: many(digitalBundleItems, {
		relationName: "digital_bundle_items_bundle_product_id_digital_products_id_fk"
	}),
	bundleOf: many(digitalBundleItems, {
		relationName: "digital_bundle_items_child_product_id_digital_products_id_fk"
	}),
}));

export const digitalFilesRelations = relations(digitalFiles, ({one}) => ({
	digitalProduct: one(digitalProducts, {
		fields: [digitalFiles.digitalProductId],
		references: [digitalProducts.id]
	}),
}));

export const licenseKeysRelations = relations(licenseKeys, ({one, many}) => ({
	digitalProduct: one(digitalProducts, {
		fields: [licenseKeys.digitalProductId],
		references: [digitalProducts.id]
	}),
	assignedOrder: one(orders, {
		fields: [licenseKeys.assignedToOrderId],
		references: [orders.id]
	}),
	digitalOrders: many(digitalOrders),
}));

export const digitalBundleItemsRelations = relations(digitalBundleItems, ({one}) => ({
	bundleProduct: one(digitalProducts, {
		fields: [digitalBundleItems.bundleProductId],
		references: [digitalProducts.id],
		relationName: "digital_bundle_items_bundle_product_id_digital_products_id_fk"
	}),
	childProduct: one(digitalProducts, {
		fields: [digitalBundleItems.childProductId],
		references: [digitalProducts.id],
		relationName: "digital_bundle_items_child_product_id_digital_products_id_fk"
	}),
}));

export const digitalOrdersRelations = relations(digitalOrders, ({one, many}) => ({
	order: one(orders, {
		fields: [digitalOrders.orderId],
		references: [orders.id]
	}),
	orderItem: one(orderItems, {
		fields: [digitalOrders.orderItemId],
		references: [orderItems.id]
	}),
	digitalProduct: one(digitalProducts, {
		fields: [digitalOrders.digitalProductId],
		references: [digitalProducts.id]
	}),
	buyer: one(users, {
		fields: [digitalOrders.buyerId],
		references: [users.id]
	}),
	licenseKey: one(licenseKeys, {
		fields: [digitalOrders.licenseKeyId],
		references: [licenseKeys.id]
	}),
	accessLogs: many(digitalAccessLogs),
}));

export const digitalAccessLogsRelations = relations(digitalAccessLogs, ({one}) => ({
	digitalOrder: one(digitalOrders, {
		fields: [digitalAccessLogs.digitalOrderId],
		references: [digitalOrders.id]
	}),
	actor: one(users, {
		fields: [digitalAccessLogs.actorUserId],
		references: [users.id]
	}),
}));

export const sellerCategoriesRelations = relations(sellerCategories, ({one}) => ({
	seller: one(sellers, {
		fields: [sellerCategories.sellerId],
		references: [sellers.id]
	}),
	category: one(categories, {
		fields: [sellerCategories.categoryId],
		references: [categories.id]
	}),
	store: one(stores, {
		fields: [sellerCategories.storeId],
		references: [stores.id]
	}),
}));

export const sellerWalletRelations = relations(sellerWallet, ({one}) => ({
	seller: one(sellers, {
		fields: [sellerWallet.sellerId],
		references: [sellers.id]
	}),
}));

export const walletTransactionsRelations = relations(walletTransactions, ({one}) => ({
	seller: one(sellers, {
		fields: [walletTransactions.sellerId],
		references: [sellers.id]
	}),
	order: one(orders, {
		fields: [walletTransactions.orderId],
		references: [orders.id]
	}),
	store: one(stores, {
		fields: [walletTransactions.storeId],
		references: [stores.id]
	}),
}));

/* Centralized user wallet (migration 0025). */

export const userWalletsRelations = relations(userWallets, ({one, many}) => ({
	user: one(users, {
		fields: [userWallets.userId],
		references: [users.id]
	}),
	transactions: many(userWalletTransactions),
	topUps: many(walletTopUps),
	payoutRequests: many(walletPayoutRequests, {
		relationName: "walletPayoutRequests_walletId_userWallets_id"
	}),
}));

export const userWalletTransactionsRelations = relations(userWalletTransactions, ({one}) => ({
	wallet: one(userWallets, {
		fields: [userWalletTransactions.walletId],
		references: [userWallets.id]
	}),
	user: one(users, {
		fields: [userWalletTransactions.userId],
		references: [users.id]
	}),
}));

export const walletTopUpsRelations = relations(walletTopUps, ({one}) => ({
	wallet: one(userWallets, {
		fields: [walletTopUps.walletId],
		references: [userWallets.id]
	}),
	user: one(users, {
		fields: [walletTopUps.userId],
		references: [users.id]
	}),
	transaction: one(userWalletTransactions, {
		fields: [walletTopUps.transactionId],
		references: [userWalletTransactions.id]
	}),
}));

export const walletPayoutRequestsRelations = relations(walletPayoutRequests, ({one}) => ({
	wallet: one(userWallets, {
		fields: [walletPayoutRequests.walletId],
		references: [userWallets.id],
		relationName: "walletPayoutRequests_walletId_userWallets_id"
	}),
	// Two FKs point at users (requester and reviewing admin), so both sides
	// need an explicit relationName to stay unambiguous.
	user: one(users, {
		fields: [walletPayoutRequests.userId],
		references: [users.id],
		relationName: "walletPayoutRequests_userId_users_id"
	}),
	reviewer: one(users, {
		fields: [walletPayoutRequests.reviewedBy],
		references: [users.id],
		relationName: "walletPayoutRequests_reviewedBy_users_id"
	}),
	transaction: one(userWalletTransactions, {
		fields: [walletPayoutRequests.transactionId],
		references: [userWalletTransactions.id]
	}),
}));

/* Affiliate program (migration 0029). */

export const affiliatesRelations = relations(affiliates, ({one, many}) => ({
	user: one(users, {
		fields: [affiliates.userId],
		references: [users.id]
	}),
	coupon: one(coupons, {
		fields: [affiliates.couponId],
		references: [coupons.id]
	}),
	commissions: many(affiliateCommissions),
}));

export const affiliateCommissionsRelations = relations(affiliateCommissions, ({one, many}) => ({
	affiliate: one(affiliates, {
		fields: [affiliateCommissions.affiliateId],
		references: [affiliates.id]
	}),
	user: one(users, {
		fields: [affiliateCommissions.userId],
		references: [users.id]
	}),
	order: one(orders, {
		fields: [affiliateCommissions.orderId],
		references: [orders.id]
	}),
	coupon: one(coupons, {
		fields: [affiliateCommissions.couponId],
		references: [coupons.id]
	}),
	parentCommission: one(affiliateCommissions, {
		fields: [affiliateCommissions.parentCommissionId],
		references: [affiliateCommissions.id],
		relationName: "affiliateCommissions_parentCommissionId_affiliateCommissions_id"
	}),
	reversals: many(affiliateCommissions, {
		relationName: "affiliateCommissions_parentCommissionId_affiliateCommissions_id"
	}),
	walletTransaction: one(userWalletTransactions, {
		fields: [affiliateCommissions.walletTransactionId],
		references: [userWalletTransactions.id]
	}),
}));

// Multi-store tenant + website builder (0050–0057).
export const storesRelations = relations(stores, ({one, many}) => ({
	seller: one(sellers, {
		fields: [stores.sellerId],
		references: [sellers.id]
	}),
	publishedRevision: one(storeSiteRevisions, {
		fields: [stores.publishedRevisionId],
		references: [storeSiteRevisions.id],
		relationName: "stores_publishedRevisionId_storeSiteRevisions_id"
	}),
	designSystem: one(storeDesignSystems),
	pages: many(storePages),
	revisions: many(storeSiteRevisions, {
		relationName: "storeSiteRevisions_storeId_stores_id"
	}),
	storeProducts: many(storeProducts),
	templateInstalls: many(templateInstalls),
	forms: many(storeForms),
	cmsCollections: many(cmsCollections),
	integrations: many(storeIntegrations),
	appInstalls: many(storeAppInstalls),
	shippingZones: many(storeShippingZones),
	settingsAudit: many(storeSettingsAudit),
	savedBlocks: many(savedBlocks),
	adminAuditLog: many(adminAuditLog),
	blockedPhones: many(storeBlockedPhones),
	// 0160 (F-87): rows that will belong to this store after the split.
	products: many(products),
	sellerProductCategories: many(sellerProductCategories),
	sellerProductBrands: many(sellerProductBrands),
	sellerCategories: many(sellerCategories),
	coupons: many(coupons),
	walletTopUps: many(sellerWalletTopUps),
	productSplits: many(productStoreSplit),
}));

export const productStoreSplitRelations = relations(productStoreSplit, ({one}) => ({
	store: one(stores, {
		fields: [productStoreSplit.storeId],
		references: [stores.id]
	}),
}));

export const storeProductsRelations = relations(storeProducts, ({one}) => ({
	store: one(stores, {
		fields: [storeProducts.storeId],
		references: [stores.id]
	}),
	product: one(products, {
		fields: [storeProducts.productId],
		references: [products.id]
	}),
}));

export const storeDesignSystemsRelations = relations(storeDesignSystems, ({one}) => ({
	store: one(stores, {
		fields: [storeDesignSystems.storeId],
		references: [stores.id]
	}),
}));

export const storePagesRelations = relations(storePages, ({one}) => ({
	store: one(stores, {
		fields: [storePages.storeId],
		references: [stores.id]
	}),
}));

export const storeSiteRevisionsRelations = relations(storeSiteRevisions, ({one}) => ({
	store: one(stores, {
		fields: [storeSiteRevisions.storeId],
		references: [stores.id],
		relationName: "storeSiteRevisions_storeId_stores_id"
	}),
	publishedByUser: one(users, {
		fields: [storeSiteRevisions.publishedBy],
		references: [users.id]
	}),
}));

export const templateInstallsRelations = relations(templateInstalls, ({one}) => ({
	store: one(stores, {
		fields: [templateInstalls.storeId],
		references: [stores.id]
	}),
}));

export const mediaFoldersRelations = relations(mediaFolders, ({one, many}) => ({
	seller: one(sellers, {
		fields: [mediaFolders.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [mediaFolders.storeId],
		references: [stores.id]
	}),
	parent: one(mediaFolders, {
		fields: [mediaFolders.parentId],
		references: [mediaFolders.id],
		relationName: "mediaFolders_parentId_mediaFolders_id"
	}),
	children: many(mediaFolders, {
		relationName: "mediaFolders_parentId_mediaFolders_id"
	}),
	assets: many(mediaAssets),
}));

export const mediaAssetsRelations = relations(mediaAssets, ({one}) => ({
	seller: one(sellers, {
		fields: [mediaAssets.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [mediaAssets.storeId],
		references: [stores.id]
	}),
	folder: one(mediaFolders, {
		fields: [mediaAssets.folderId],
		references: [mediaFolders.id]
	}),
}));

export const savedBlocksRelations = relations(savedBlocks, ({one}) => ({
	store: one(stores, {
		fields: [savedBlocks.storeId],
		references: [stores.id]
	}),
}));

export const storeFormsRelations = relations(storeForms, ({one, many}) => ({
	store: one(stores, {
		fields: [storeForms.storeId],
		references: [stores.id]
	}),
	submissions: many(storeFormSubmissions),
}));

export const storeFormSubmissionsRelations = relations(storeFormSubmissions, ({one}) => ({
	store: one(stores, {
		fields: [storeFormSubmissions.storeId],
		references: [stores.id]
	}),
	form: one(storeForms, {
		fields: [storeFormSubmissions.formId],
		references: [storeForms.id]
	}),
	user: one(users, {
		fields: [storeFormSubmissions.userId],
		references: [users.id]
	}),
}));

export const cmsCollectionsRelations = relations(cmsCollections, ({one, many}) => ({
	store: one(stores, {
		fields: [cmsCollections.storeId],
		references: [stores.id]
	}),
	items: many(cmsItems),
}));

export const cmsItemsRelations = relations(cmsItems, ({one, many}) => ({
	collection: one(cmsCollections, {
		fields: [cmsItems.collectionId],
		references: [cmsCollections.id]
	}),
	store: one(stores, {
		fields: [cmsItems.storeId],
		references: [stores.id]
	}),
	revisions: many(cmsItemRevisions),
}));

export const cmsItemRevisionsRelations = relations(cmsItemRevisions, ({one}) => ({
	item: one(cmsItems, {
		fields: [cmsItemRevisions.itemId],
		references: [cmsItems.id]
	}),
}));

export const storeAppRequestsRelations = relations(storeAppRequests, ({one}) => ({
	store: one(stores, {
		fields: [storeAppRequests.storeId],
		references: [stores.id],
	}),
	seller: one(sellers, {
		fields: [storeAppRequests.sellerId],
		references: [sellers.id],
	}),
}));

export const themeRequestsRelations = relations(themeRequests, ({one}) => ({
	seller: one(sellers, {
		fields: [themeRequests.sellerId],
		references: [sellers.id],
	}),
	store: one(stores, {
		fields: [themeRequests.storeId],
		references: [stores.id],
	}),
}));

export const themeReviewsRelations = relations(themeReviews, ({one}) => ({
	seller: one(sellers, {
		fields: [themeReviews.sellerId],
		references: [sellers.id],
	}),
	store: one(stores, {
		fields: [themeReviews.storeId],
		references: [stores.id],
	}),
}));

export const mediaBuyersRelations = relations(mediaBuyers, ({one, many}) => ({
	reviewer: one(users, {
		fields: [mediaBuyers.reviewedBy],
		references: [users.id],
	}),
	reports: many(mediaBuyerReports),
}));

export const mediaBuyerReportsRelations = relations(mediaBuyerReports, ({one}) => ({
	seller: one(sellers, {
		fields: [mediaBuyerReports.sellerId],
		references: [sellers.id],
	}),
	buyer: one(mediaBuyers, {
		fields: [mediaBuyerReports.buyerUserId],
		references: [mediaBuyers.userId],
	}),
}));

export const freelancersRelations = relations(freelancers, ({many}) => ({
	services: many(freelancerServices),
	portfolioItems: many(freelancerPortfolioItems),
	reports: many(freelancerReports),
}));

export const freelancerServicesRelations = relations(freelancerServices, ({one, many}) => ({
	freelancer: one(freelancers, {
		fields: [freelancerServices.freelancerId],
		references: [freelancers.userId],
	}),
	ratings: many(freelancerRatings),
}));

export const talentJobsRelations = relations(talentJobs, ({one, many}) => ({
	store: one(stores, {
		fields: [talentJobs.storeId],
		references: [stores.id]
	}),
	proposals: many(talentProposals),
	invitations: many(talentInvitations),
}));

export const talentProposalsRelations = relations(talentProposals, ({one}) => ({
	job: one(talentJobs, {
		fields: [talentProposals.jobId],
		references: [talentJobs.id]
	}),
	freelancer: one(freelancers, {
		fields: [talentProposals.freelancerId],
		references: [freelancers.userId]
	}),
}));

export const talentInvitationsRelations = relations(talentInvitations, ({one}) => ({
	job: one(talentJobs, {
		fields: [talentInvitations.jobId],
		references: [talentJobs.id]
	}),
	freelancer: one(freelancers, {
		fields: [talentInvitations.freelancerId],
		references: [freelancers.userId]
	}),
}));

export const talentBlockedTextsRelations = relations(talentBlockedTexts, ({one}) => ({
	job: one(talentJobs, {
		fields: [talentBlockedTexts.jobId],
		references: [talentJobs.id]
	}),
	proposal: one(talentProposals, {
		fields: [talentBlockedTexts.proposalId],
		references: [talentProposals.id]
	}),
}));

export const talentConversationsRelations = relations(talentConversations, ({many}) => ({
	members: many(talentConversationMembers),
	messages: many(talentMessages),
	reports: many(talentChatReports),
}));

export const talentConversationMembersRelations = relations(talentConversationMembers, ({one}) => ({
	conversation: one(talentConversations, {
		fields: [talentConversationMembers.conversationId],
		references: [talentConversations.id]
	}),
}));

export const talentMessagesRelations = relations(talentMessages, ({one, many}) => ({
	conversation: one(talentConversations, {
		fields: [talentMessages.conversationId],
		references: [talentConversations.id]
	}),
	files: many(talentFiles),
}));

export const talentFilesRelations = relations(talentFiles, ({one}) => ({
	message: one(talentMessages, {
		fields: [talentFiles.messageId],
		references: [talentMessages.id]
	}),
	job: one(talentJobs, {
		fields: [talentFiles.jobId],
		references: [talentJobs.id]
	}),
	proposal: one(talentProposals, {
		fields: [talentFiles.proposalId],
		references: [talentProposals.id]
	}),
	projectEvent: one(talentProjectEvents, {
		fields: [talentFiles.projectEventId],
		references: [talentProjectEvents.id]
	}),
}));

export const talentServiceRequestsRelations = relations(talentServiceRequests, ({one}) => ({
	message: one(talentMessages, {
		fields: [talentServiceRequests.messageId],
		references: [talentMessages.id]
	}),
	service: one(freelancerServices, {
		fields: [talentServiceRequests.serviceId],
		references: [freelancerServices.id]
	}),
}));

export const talentQuotesRelations = relations(talentQuotes, ({one}) => ({
	message: one(talentMessages, {
		fields: [talentQuotes.messageId],
		references: [talentMessages.id]
	}),
	request: one(talentServiceRequests, {
		fields: [talentQuotes.requestId],
		references: [talentServiceRequests.id]
	}),
}));

export const talentProjectsRelations = relations(talentProjects, ({one, many}) => ({
	freelancer: one(freelancers, {
		fields: [talentProjects.freelancerId],
		references: [freelancers.userId]
	}),
	events: many(talentProjectEvents),
}));

export const talentProjectEventsRelations = relations(talentProjectEvents, ({one, many}) => ({
	project: one(talentProjects, {
		fields: [talentProjectEvents.projectId],
		references: [talentProjects.id]
	}),
	files: many(talentFiles),
}));

export const talentChatReportsRelations = relations(talentChatReports, ({one}) => ({
	conversation: one(talentConversations, {
		fields: [talentChatReports.conversationId],
		references: [talentConversations.id]
	}),
}));

export const talentSavedRelations = relations(talentSaved, ({one}) => ({
	freelancer: one(freelancers, {
		fields: [talentSaved.freelancerId],
		references: [freelancers.userId],
	}),
	service: one(freelancerServices, {
		fields: [talentSaved.serviceId],
		references: [freelancerServices.id],
	}),
}));

export const freelancerPortfolioItemsRelations = relations(freelancerPortfolioItems, ({one}) => ({
	freelancer: one(freelancers, {
		fields: [freelancerPortfolioItems.freelancerId],
		references: [freelancers.userId],
	}),
}));

export const freelancerEventsRelations = relations(freelancerEvents, ({one}) => ({
	freelancer: one(freelancers, {
		fields: [freelancerEvents.freelancerId],
		references: [freelancers.userId],
	}),
	service: one(freelancerServices, {
		fields: [freelancerEvents.serviceId],
		references: [freelancerServices.id],
	}),
	seller: one(sellers, {
		fields: [freelancerEvents.sellerId],
		references: [sellers.id],
	}),
}));

export const freelancerRatingsRelations = relations(freelancerRatings, ({one}) => ({
	freelancer: one(freelancers, {
		fields: [freelancerRatings.freelancerId],
		references: [freelancers.userId],
	}),
	project: one(talentProjects, {
		fields: [freelancerRatings.projectId],
		references: [talentProjects.id],
	}),
	service: one(freelancerServices, {
		fields: [freelancerRatings.serviceId],
		references: [freelancerServices.id],
	}),
	seller: one(sellers, {
		fields: [freelancerRatings.sellerId],
		references: [sellers.id],
	}),
	store: one(stores, {
		fields: [freelancerRatings.storeId],
		references: [stores.id],
	}),
}));

export const freelancerReportsRelations = relations(freelancerReports, ({one}) => ({
	seller: one(sellers, {
		fields: [freelancerReports.sellerId],
		references: [sellers.id],
	}),
	freelancer: one(freelancers, {
		fields: [freelancerReports.freelancerId],
		references: [freelancers.userId],
	}),
	service: one(freelancerServices, {
		fields: [freelancerReports.serviceId],
		references: [freelancerServices.id],
	}),
}));

export const storeAppInstallsRelations = relations(storeAppInstalls, ({one}) => ({
	store: one(stores, {
		fields: [storeAppInstalls.storeId],
		references: [stores.id]
	}),
	seller: one(sellers, {
		fields: [storeAppInstalls.sellerId],
		references: [sellers.id]
	}),
}));

export const storeIntegrationsRelations = relations(storeIntegrations, ({one, many}) => ({
	store: one(stores, {
		fields: [storeIntegrations.storeId],
		references: [stores.id]
	}),
	seller: one(sellers, {
		fields: [storeIntegrations.sellerId],
		references: [sellers.id]
	}),
	shipments: many(shipments),
}));

export const shipmentCarrierEventsRelations = relations(shipmentCarrierEvents, ({one}) => ({
	shipment: one(shipments, {
		fields: [shipmentCarrierEvents.shipmentId],
		references: [shipments.id]
	}),
}));

export const storeShippingZonesRelations = relations(storeShippingZones, ({one}) => ({
	store: one(stores, {
		fields: [storeShippingZones.storeId],
		references: [stores.id]
	}),
}));

export const storeShippingRulesRelations = relations(storeShippingRules, ({one}) => ({
	seller: one(sellers, { fields: [storeShippingRules.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [storeShippingRules.storeId], references: [stores.id] }),
}));

export const storeSettingsAuditRelations = relations(storeSettingsAudit, ({one}) => ({
	store: one(stores, {
		fields: [storeSettingsAudit.storeId],
		references: [stores.id]
	}),
}));

export const sellerWalletTopUpsRelations = relations(sellerWalletTopUps, ({one}) => ({
	seller: one(sellers, {
		fields: [sellerWalletTopUps.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [sellerWalletTopUps.storeId],
		references: [stores.id]
	}),
	transaction: one(walletTransactions, {
		fields: [sellerWalletTopUps.transactionId],
		references: [walletTransactions.id]
	}),
}));

export const adminAuditLogRelations = relations(adminAuditLog, ({one}) => ({
	actor: one(users, {
		fields: [adminAuditLog.actorId],
		references: [users.id]
	}),
	seller: one(sellers, {
		fields: [adminAuditLog.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [adminAuditLog.storeId],
		references: [stores.id]
	}),
}));

export const platformBlogPostsRelations = relations(platformBlogPosts, ({one}) => ({
	createdBy: one(users, {
		fields: [platformBlogPosts.createdBy],
		references: [users.id]
	}),
}));

export const adminNotificationsRelations = relations(adminNotifications, ({one}) => ({
	seller: one(sellers, {
		fields: [adminNotifications.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [adminNotifications.storeId],
		references: [stores.id]
	}),
}));

export const sellerNotificationsRelations = relations(sellerNotifications, ({one}) => ({
	seller: one(sellers, {
		fields: [sellerNotifications.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [sellerNotifications.storeId],
		references: [stores.id]
	}),
}));

export const aiUsageLogsRelations = relations(aiUsageLogs, ({one}) => ({
	seller: one(sellers, {
		fields: [aiUsageLogs.sellerId],
		references: [sellers.id]
	}),
}));

export const aiMessagesRelations = relations(aiMessages, ({one}) => ({
	seller: one(sellers, { fields: [aiMessages.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [aiMessages.storeId], references: [stores.id] }),
}));

export const featureRequestsRelations = relations(featureRequests, ({one, many}) => ({
	seller: one(sellers, {
		fields: [featureRequests.sellerId],
		references: [sellers.id]
	}),
	votes: many(featureRequestVotes),
}));

export const featureRequestVotesRelations = relations(featureRequestVotes, ({one}) => ({
	request: one(featureRequests, {
		fields: [featureRequestVotes.requestId],
		references: [featureRequests.id]
	}),
	seller: one(sellers, {
		fields: [featureRequestVotes.sellerId],
		references: [sellers.id]
	}),
}));

// Affiliate program (0117). One-sided: sellers and partners get no `many` side.
// The referrer is a partner since 0242.
export const referralCommissionsRelations = relations(referralCommissions, ({one}) => ({
	referrer: one(partners, {
		fields: [referralCommissions.referrerSellerId],
		references: [partners.id]
	}),
	referred: one(sellers, {
		fields: [referralCommissions.referredSellerId],
		references: [sellers.id]
	}),
	topUp: one(sellerWalletTopUps, {
		fields: [referralCommissions.topUpId],
		references: [sellerWalletTopUps.id]
	}),
}));

export const referralPayoutsRelations = relations(referralPayouts, ({one}) => ({
	referrer: one(partners, {
		fields: [referralPayouts.referrerSellerId],
		references: [partners.id]
	}),
}));

// Tallaby Partners (0242).
export const partnersRelations = relations(partners, ({one, many}) => ({
	identity: one(partnerIdentities),
	notifications: many(partnerNotifications),
	terms: many(partnerTerms),
}));

export const partnerTermsRelations = relations(partnerTerms, ({one}) => ({
	partner: one(partners, {
		fields: [partnerTerms.partnerId],
		references: [partners.id]
	}),
}));

export const partnerIdentitiesRelations = relations(partnerIdentities, ({one}) => ({
	partner: one(partners, {
		fields: [partnerIdentities.partnerId],
		references: [partners.id]
	}),
	reviewer: one(users, {
		fields: [partnerIdentities.reviewedBy],
		references: [users.id]
	}),
}));

export const partnerNotificationsRelations = relations(partnerNotifications, ({one}) => ({
	partner: one(partners, {
		fields: [partnerNotifications.partnerId],
		references: [partners.id]
	}),
	store: one(stores, {
		fields: [partnerNotifications.storeId],
		references: [stores.id]
	}),
}));

export const partnerLinkClicksRelations = relations(partnerLinkClicks, ({one}) => ({
	partner: one(partners, { fields: [partnerLinkClicks.partnerId], references: [partners.id] }),
}));

export const salesLinkClicksRelations = relations(salesLinkClicks, ({one}) => ({
	member: one(salesMembers, { fields: [salesLinkClicks.memberId], references: [salesMembers.id] }),
}));

export const partnerCloseCodesRelations = relations(partnerCloseCodes, ({one}) => ({
	partner: one(partners, {
		fields: [partnerCloseCodes.partnerId],
		references: [partners.id]
	}),
}));

export const storeBlockedPhonesRelations = relations(storeBlockedPhones, ({one}) => ({
	store: one(stores, {
		fields: [storeBlockedPhones.storeId],
		references: [stores.id]
	}),
}));

export const sellerWelcomeGiftsRelations = relations(sellerWelcomeGifts, ({one}) => ({
	seller: one(sellers, {
		fields: [sellerWelcomeGifts.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [sellerWelcomeGifts.storeId],
		references: [stores.id]
	}),
}));

export const storeCheckoutLeadsRelations = relations(storeCheckoutLeads, ({one}) => ({
	store: one(stores, {
		fields: [storeCheckoutLeads.storeId],
		references: [stores.id]
	}),
	seller: one(sellers, {
		fields: [storeCheckoutLeads.sellerId],
		references: [sellers.id]
	}),
	order: one(orders, {
		fields: [storeCheckoutLeads.orderId],
		references: [orders.id]
	}),
}));

export const storeOrderEmailSettingsRelations = relations(storeOrderEmailSettings, ({one}) => ({
	store: one(stores, {
		fields: [storeOrderEmailSettings.storeId],
		references: [stores.id]
	}),
	seller: one(sellers, {
		fields: [storeOrderEmailSettings.sellerId],
		references: [sellers.id]
	}),
}));

export const storeMessageMutesRelations = relations(storeMessageMutes, ({one}) => ({
	store: one(stores, {
		fields: [storeMessageMutes.storeId],
		references: [stores.id]
	}),
}));

export const storeCustomerNotesRelations = relations(storeCustomerNotes, ({one}) => ({
	store: one(stores, {
		fields: [storeCustomerNotes.storeId],
		references: [stores.id]
	}),
}));

export const sellerPushSubscriptionsRelations = relations(sellerPushSubscriptions, ({one}) => ({
	seller: one(sellers, {
		fields: [sellerPushSubscriptions.sellerId],
		references: [sellers.id]
	}),
}));

export const sellerPushSettingsRelations = relations(sellerPushSettings, ({one}) => ({
	seller: one(sellers, {
		fields: [sellerPushSettings.sellerId],
		references: [sellers.id]
	}),
}));

export const adminPushSubscriptionsRelations = relations(adminPushSubscriptions, ({one}) => ({
	user: one(users, {
		fields: [adminPushSubscriptions.userId],
		references: [users.id]
	}),
}));

export const stockMovementsRelations = relations(stockMovements, ({one}) => ({
	seller: one(sellers, {
		fields: [stockMovements.sellerId],
		references: [sellers.id]
	}),
	product: one(products, {
		fields: [stockMovements.productId],
		references: [products.id]
	}),
	order: one(orders, {
		fields: [stockMovements.orderId],
		references: [orders.id]
	}),
}));

export const storeStockSubscriptionsRelations = relations(storeStockSubscriptions, ({one}) => ({
	store: one(stores, {
		fields: [storeStockSubscriptions.storeId],
		references: [stores.id]
	}),
	seller: one(sellers, {
		fields: [storeStockSubscriptions.sellerId],
		references: [sellers.id]
	}),
	product: one(products, {
		fields: [storeStockSubscriptions.productId],
		references: [products.id]
	}),
	variant: one(productVariants, {
		fields: [storeStockSubscriptions.variantId],
		references: [productVariants.id]
	}),
}));

export const sellerCategoryProductPositionsRelations = relations(sellerCategoryProductPositions, ({one}) => ({
	sellerCategory: one(sellerProductCategories, {
		fields: [sellerCategoryProductPositions.sellerCategoryId],
		references: [sellerProductCategories.id]
	}),
	product: one(products, {
		fields: [sellerCategoryProductPositions.productId],
		references: [products.id]
	}),
	seller: one(sellers, {
		fields: [sellerCategoryProductPositions.sellerId],
		references: [sellers.id]
	}),
}));

export const storeEmailCampaignsRelations = relations(storeEmailCampaigns, ({one, many}) => ({
	store: one(stores, {
		fields: [storeEmailCampaigns.storeId],
		references: [stores.id]
	}),
	seller: one(sellers, {
		fields: [storeEmailCampaigns.sellerId],
		references: [sellers.id]
	}),
	recipients: many(storeEmailCampaignRecipients),
}));

export const storeEmailCampaignRecipientsRelations = relations(storeEmailCampaignRecipients, ({one}) => ({
	campaign: one(storeEmailCampaigns, {
		fields: [storeEmailCampaignRecipients.campaignId],
		references: [storeEmailCampaigns.id]
	}),
	store: one(stores, {
		fields: [storeEmailCampaignRecipients.storeId],
		references: [stores.id]
	}),
}));

export const storeEmailUnsubscribesRelations = relations(storeEmailUnsubscribes, ({one}) => ({
	store: one(stores, {
		fields: [storeEmailUnsubscribes.storeId],
		references: [stores.id]
	}),
}));

export const storeWinbackSendsRelations = relations(storeWinbackSends, ({one}) => ({
	store: one(stores, {
		fields: [storeWinbackSends.storeId],
		references: [stores.id]
	}),
	seller: one(sellers, {
		fields: [storeWinbackSends.sellerId],
		references: [sellers.id]
	}),
}));

export const storeCartReminderSettingsRelations = relations(storeCartReminderSettings, ({one}) => ({
	store: one(stores, {
		fields: [storeCartReminderSettings.storeId],
		references: [stores.id]
	}),
	seller: one(sellers, {
		fields: [storeCartReminderSettings.sellerId],
		references: [sellers.id]
	}),
}));

export const storeCartReminderSendsRelations = relations(storeCartReminderSends, ({one}) => ({
	store: one(stores, {
		fields: [storeCartReminderSends.storeId],
		references: [stores.id]
	}),
	seller: one(sellers, {
		fields: [storeCartReminderSends.sellerId],
		references: [sellers.id]
	}),
	lead: one(storeCheckoutLeads, {
		fields: [storeCartReminderSends.leadId],
		references: [storeCheckoutLeads.id]
	}),
}));

export const oauthClientsRelations = relations(oauthClients, ({many}) => ({
	agentGrants: many(agentGrants),
}));

export const agentGrantsRelations = relations(agentGrants, ({one, many}) => ({
	seller: one(sellers, {
		fields: [agentGrants.sellerId],
		references: [sellers.id]
	}),
	user: one(users, {
		fields: [agentGrants.userId],
		references: [users.id]
	}),
	client: one(oauthClients, {
		fields: [agentGrants.clientId],
		references: [oauthClients.id]
	}),
	authCodes: many(oauthAuthCodes),
	tokens: many(agentTokens),
	toolCalls: many(agentToolCalls),
	rateWindows: many(agentRateWindows),
}));

export const oauthAuthCodesRelations = relations(oauthAuthCodes, ({one}) => ({
	grant: one(agentGrants, {
		fields: [oauthAuthCodes.grantId],
		references: [agentGrants.id]
	}),
}));

export const agentTokensRelations = relations(agentTokens, ({one}) => ({
	grant: one(agentGrants, {
		fields: [agentTokens.grantId],
		references: [agentGrants.id]
	}),
}));

export const agentToolCallsRelations = relations(agentToolCalls, ({one}) => ({
	grant: one(agentGrants, {
		fields: [agentToolCalls.grantId],
		references: [agentGrants.id]
	}),
	seller: one(sellers, {
		fields: [agentToolCalls.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [agentToolCalls.storeId],
		references: [stores.id]
	}),
}));

export const agentRateWindowsRelations = relations(agentRateWindows, ({one}) => ({
	grant: one(agentGrants, {
		fields: [agentRateWindows.grantId],
		references: [agentGrants.id]
	}),
}));

export const storeBuildsRelations = relations(storeBuilds, ({one, many}) => ({
	seller: one(sellers, {
		fields: [storeBuilds.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [storeBuilds.storeId],
		references: [stores.id],
		relationName: "storeBuilds_storeId_stores_id"
	}),
	targetStore: one(stores, {
		fields: [storeBuilds.targetStoreId],
		references: [stores.id],
		relationName: "storeBuilds_targetStoreId_stores_id"
	}),
	intake: one(storeBuildIntakes, {
		fields: [storeBuilds.intakeId],
		references: [storeBuildIntakes.id]
	}),
	items: many(storeBuildItems),
}));

export const storeBuildIntakesRelations = relations(storeBuildIntakes, ({one, many}) => ({
	seller: one(sellers, {
		fields: [storeBuildIntakes.sellerId],
		references: [sellers.id]
	}),
	store: one(stores, {
		fields: [storeBuildIntakes.storeId],
		references: [stores.id]
	}),
	builds: many(storeBuilds),
}));

export const storeBuildItemsRelations = relations(storeBuildItems, ({one}) => ({
	build: one(storeBuilds, {
		fields: [storeBuildItems.buildId],
		references: [storeBuilds.id]
	}),
	product: one(products, {
		fields: [storeBuildItems.productId],
		references: [products.id]
	}),
}));

export const storeBuildClaimsRelations = relations(storeBuildClaims, ({one}) => ({
	seller: one(sellers, {
		fields: [storeBuildClaims.sellerId],
		references: [sellers.id]
	}),
	build: one(storeBuilds, {
		fields: [storeBuildClaims.buildId],
		references: [storeBuilds.id]
	}),
}));

export const productCrossSellsRelations = relations(productCrossSells, ({one}) => ({
	seller: one(sellers, { fields: [productCrossSells.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [productCrossSells.storeId], references: [stores.id] }),
	product: one(products, { fields: [productCrossSells.productId], references: [products.id], relationName: "crossSellMain" }),
	offerProduct: one(products, { fields: [productCrossSells.offerProductId], references: [products.id], relationName: "crossSellOffer" }),
	offerVariant: one(productVariants, { fields: [productCrossSells.offerVariantId], references: [productVariants.id] }),
}));

export const productDownsellsRelations = relations(productDownsells, ({one}) => ({
	seller: one(sellers, { fields: [productDownsells.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [productDownsells.storeId], references: [stores.id] }),
	product: one(products, { fields: [productDownsells.productId], references: [products.id], relationName: "downsellMain" }),
	offerProduct: one(products, { fields: [productDownsells.offerProductId], references: [products.id], relationName: "downsellOffer" }),
	coupon: one(coupons, { fields: [productDownsells.couponId], references: [coupons.id] }),
}));

export const productBundleItemsRelations = relations(productBundleItems, ({one}) => ({
	seller: one(sellers, { fields: [productBundleItems.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [productBundleItems.storeId], references: [stores.id] }),
	bundle: one(products, { fields: [productBundleItems.bundleProductId], references: [products.id], relationName: "bundleMain" }),
	item: one(products, { fields: [productBundleItems.itemProductId], references: [products.id], relationName: "bundleItem" }),
	itemVariant: one(productVariants, { fields: [productBundleItems.itemVariantId], references: [productVariants.id] }),
}));

export const productQuantityOffersRelations = relations(productQuantityOffers, ({one}) => ({
	seller: one(sellers, { fields: [productQuantityOffers.sellerId], references: [sellers.id] }),
	product: one(products, { fields: [productQuantityOffers.productId], references: [products.id] }),
}));

export const storeSizeChartsRelations = relations(storeSizeCharts, ({one, many}) => ({
	seller: one(sellers, { fields: [storeSizeCharts.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [storeSizeCharts.storeId], references: [stores.id] }),
	targets: many(storeSizeChartTargets),
}));

export const storeSizeChartTargetsRelations = relations(storeSizeChartTargets, ({one}) => ({
	chart: one(storeSizeCharts, { fields: [storeSizeChartTargets.chartId], references: [storeSizeCharts.id] }),
	store: one(stores, { fields: [storeSizeChartTargets.storeId], references: [stores.id] }),
	product: one(products, { fields: [storeSizeChartTargets.productId], references: [products.id] }),
	category: one(sellerProductCategories, { fields: [storeSizeChartTargets.categoryId], references: [sellerProductCategories.id] }),
}));

export const productAiPromptsRelations = relations(productAiPrompts, ({one}) => ({
	seller: one(sellers, { fields: [productAiPrompts.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [productAiPrompts.storeId], references: [stores.id] }),
	product: one(products, { fields: [productAiPrompts.productId], references: [products.id] }),
	admin: one(users, { fields: [productAiPrompts.adminId], references: [users.id] }),
}));

export const sellerSetupRemindersRelations = relations(sellerSetupReminders, ({one}) => ({
	seller: one(sellers, { fields: [sellerSetupReminders.sellerId], references: [sellers.id] }),
}));

export const sellerEmailOptOutsRelations = relations(sellerEmailOptOuts, ({one}) => ({
	seller: one(sellers, { fields: [sellerEmailOptOuts.sellerId], references: [sellers.id] }),
}));

export const storeDiscountRulesRelations = relations(storeDiscountRules, ({one}) => ({
	seller: one(sellers, { fields: [storeDiscountRules.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [storeDiscountRules.storeId], references: [stores.id] }),
}));

export const agentPendingActionsRelations = relations(agentPendingActions, ({one}) => ({
	seller: one(sellers, { fields: [agentPendingActions.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [agentPendingActions.storeId], references: [stores.id] }),
	user: one(users, { fields: [agentPendingActions.userId], references: [users.id] }),
}));

export const agentReadCountsRelations = relations(agentReadCounts, ({one}) => ({
	seller: one(sellers, { fields: [agentReadCounts.sellerId], references: [sellers.id] }),
}));

export const tallabyPayWalletsRelations = relations(tallabyPayWallets, ({one, many}) => ({
	store: one(stores, { fields: [tallabyPayWallets.storeId], references: [stores.id] }),
	seller: one(sellers, { fields: [tallabyPayWallets.sellerId], references: [sellers.id] }),
	sales: many(tallabyPaySales),
	entries: many(tallabyPayEntries),
	payouts: many(tallabyPayPayouts),
}));

export const tallabyPaySalesRelations = relations(tallabyPaySales, ({one, many}) => ({
	wallet: one(tallabyPayWallets, { fields: [tallabyPaySales.walletId], references: [tallabyPayWallets.id] }),
	store: one(stores, { fields: [tallabyPaySales.storeId], references: [stores.id] }),
	seller: one(sellers, { fields: [tallabyPaySales.sellerId], references: [sellers.id] }),
	order: one(orders, { fields: [tallabyPaySales.orderId], references: [orders.id] }),
	entries: many(tallabyPayEntries),
}));

export const tallabyPayPayoutsRelations = relations(tallabyPayPayouts, ({one, many}) => ({
	wallet: one(tallabyPayWallets, { fields: [tallabyPayPayouts.walletId], references: [tallabyPayWallets.id] }),
	store: one(stores, { fields: [tallabyPayPayouts.storeId], references: [stores.id] }),
	seller: one(sellers, { fields: [tallabyPayPayouts.sellerId], references: [sellers.id] }),
	reviewer: one(users, { fields: [tallabyPayPayouts.reviewedBy], references: [users.id] }),
	entries: many(tallabyPayEntries),
}));

export const tallabyPayEntriesRelations = relations(tallabyPayEntries, ({one}) => ({
	wallet: one(tallabyPayWallets, { fields: [tallabyPayEntries.walletId], references: [tallabyPayWallets.id] }),
	store: one(stores, { fields: [tallabyPayEntries.storeId], references: [stores.id] }),
	seller: one(sellers, { fields: [tallabyPayEntries.sellerId], references: [sellers.id] }),
	sale: one(tallabyPaySales, { fields: [tallabyPayEntries.saleId], references: [tallabyPaySales.id] }),
	payout: one(tallabyPayPayouts, { fields: [tallabyPayEntries.payoutId], references: [tallabyPayPayouts.id] }),
	creator: one(users, { fields: [tallabyPayEntries.createdBy], references: [users.id] }),
}));

export const tallabyPayKycRelations = relations(tallabyPayKyc, ({one}) => ({
	seller: one(sellers, { fields: [tallabyPayKyc.sellerId], references: [sellers.id] }),
	verifier: one(users, { fields: [tallabyPayKyc.verifiedBy], references: [users.id] }),
}));

export const whatsappSettingsRelations = relations(whatsappSettings, ({one}) => ({
	updater: one(users, { fields: [whatsappSettings.updatedBy], references: [users.id] }),
}));

export const storeWhatsappSettingsRelations = relations(storeWhatsappSettings, ({one}) => ({
	store: one(stores, { fields: [storeWhatsappSettings.storeId], references: [stores.id] }),
	seller: one(sellers, { fields: [storeWhatsappSettings.sellerId], references: [sellers.id] }),
}));

export const whatsappContactsRelations = relations(whatsappContacts, ({one}) => ({
	lastStore: one(stores, { fields: [whatsappContacts.lastStoreId], references: [stores.id] }),
}));

export const whatsappMessagesRelations = relations(whatsappMessages, ({one}) => ({
	seller: one(sellers, { fields: [whatsappMessages.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [whatsappMessages.storeId], references: [stores.id] }),
	order: one(orders, { fields: [whatsappMessages.orderId], references: [orders.id] }),
}));

export const whatsappInboundRelations = relations(whatsappInbound, ({one}) => ({
	order: one(orders, { fields: [whatsappInbound.orderId], references: [orders.id] }),
}));

export const souqProductExclusionsRelations = relations(souqProductExclusions, ({one}) => ({
	seller: one(sellers, { fields: [souqProductExclusions.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [souqProductExclusions.storeId], references: [stores.id] }),
	product: one(products, { fields: [souqProductExclusions.productId], references: [products.id] }),
}));

export const souqStoreExclusionsRelations = relations(souqStoreExclusions, ({one}) => ({
	store: one(stores, { fields: [souqStoreExclusions.storeId], references: [stores.id] }),
	createdBy: one(users, { fields: [souqStoreExclusions.createdBy], references: [users.id] }),
}));

export const souqListedStoresRelations = relations(souqListedStores, ({one}) => ({
	store: one(stores, { fields: [souqListedStores.storeId], references: [stores.id] }),
}));

export const souqListedProductsRelations = relations(souqListedProducts, ({one}) => ({
	product: one(products, { fields: [souqListedProducts.productId], references: [products.id] }),
	store: one(stores, { fields: [souqListedProducts.storeId], references: [stores.id] }),
}));

export const storeWebhooksRelations = relations(storeWebhooks, ({one, many}) => ({
	seller: one(sellers, { fields: [storeWebhooks.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [storeWebhooks.storeId], references: [stores.id] }),
	deliveries: many(storeWebhookEvents),
}));

export const sellerImageImportsRelations = relations(sellerImageImports, ({one}) => ({
	seller: one(sellers, { fields: [sellerImageImports.sellerId], references: [sellers.id] }),
}));

export const storeWebhookEventsRelations = relations(storeWebhookEvents, ({one}) => ({
	webhook: one(storeWebhooks, { fields: [storeWebhookEvents.webhookId], references: [storeWebhooks.id] }),
	seller: one(sellers, { fields: [storeWebhookEvents.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [storeWebhookEvents.storeId], references: [stores.id] }),
}));

export const mateQuestionsRelations = relations(mateQuestions, ({one}) => ({
	seller: one(sellers, { fields: [mateQuestions.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [mateQuestions.storeId], references: [stores.id] }),
	user: one(users, { fields: [mateQuestions.userId], references: [users.id] }),
}));

export const storefrontUiLanguagesRelations = relations(storefrontUiLanguages, ({one}) => ({
	requestedBySeller: one(sellers, { fields: [storefrontUiLanguages.requestedBySellerId], references: [sellers.id] }),
}));

export const storeStaffRelations = relations(storeStaff, ({one}) => ({
	seller: one(sellers, { fields: [storeStaff.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [storeStaff.storeId], references: [stores.id] }),
	user: one(users, { fields: [storeStaff.userId], references: [users.id] }),
	addedByUser: one(users, { fields: [storeStaff.addedBy], references: [users.id] }),
	endedByUser: one(users, { fields: [storeStaff.endedBy], references: [users.id] }),
}));

export const sellerAuditLogRelations = relations(sellerAuditLog, ({one}) => ({
	seller: one(sellers, { fields: [sellerAuditLog.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [sellerAuditLog.storeId], references: [stores.id] }),
	actor: one(users, { fields: [sellerAuditLog.actorUserId], references: [users.id] }),
}));

export const registeredDomainsRelations = relations(registeredDomains, ({one, many}) => ({
	seller: one(sellers, { fields: [registeredDomains.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [registeredDomains.storeId], references: [stores.id] }),
	orders: many(domainOrders),
}));

export const domainOrdersRelations = relations(domainOrders, ({one}) => ({
	seller: one(sellers, { fields: [domainOrders.sellerId], references: [sellers.id] }),
	store: one(stores, { fields: [domainOrders.storeId], references: [stores.id] }),
	registeredDomain: one(registeredDomains, { fields: [domainOrders.registeredDomainId], references: [registeredDomains.id] }),
}));

// Tallaby Careers (0244). `users` gets no `many` side.
export const hrMembersRelations = relations(hrMembers, ({one, many}) => ({
	user: one(users, { fields: [hrMembers.userId], references: [users.id] }),
	jobs: many(hrJobMembers),
}));

export const hrJobsRelations = relations(hrJobs, ({one, many}) => ({
	department: one(hrDepartments, { fields: [hrJobs.departmentId], references: [hrDepartments.id] }),
	members: many(hrJobMembers),
	stages: many(hrJobStages),
	formVersions: many(hrFormVersions),
	scorecardVersions: many(hrScorecardVersions),
	applications: many(hrApplications),
}));

export const hrDepartmentsRelations = relations(hrDepartments, ({one, many}) => ({
	parent: one(hrDepartments, { fields: [hrDepartments.parentId], references: [hrDepartments.id] }),
	jobs: many(hrJobs),
}));

export const hrJobMembersRelations = relations(hrJobMembers, ({one}) => ({
	job: one(hrJobs, { fields: [hrJobMembers.jobId], references: [hrJobs.id] }),
	member: one(hrMembers, { fields: [hrJobMembers.userId], references: [hrMembers.userId] }),
}));

export const hrJobStagesRelations = relations(hrJobStages, ({one}) => ({
	job: one(hrJobs, { fields: [hrJobStages.jobId], references: [hrJobs.id] }),
}));

export const hrFormVersionsRelations = relations(hrFormVersions, ({one}) => ({
	job: one(hrJobs, { fields: [hrFormVersions.jobId], references: [hrJobs.id] }),
}));

export const hrScorecardVersionsRelations = relations(hrScorecardVersions, ({one}) => ({
	job: one(hrJobs, { fields: [hrScorecardVersions.jobId], references: [hrJobs.id] }),
}));

export const hrCandidatesRelations = relations(hrCandidates, ({many}) => ({
	applications: many(hrApplications),
}));

export const hrApplicationsRelations = relations(hrApplications, ({one, many}) => ({
	job: one(hrJobs, { fields: [hrApplications.jobId], references: [hrJobs.id] }),
	candidate: one(hrCandidates, { fields: [hrApplications.candidateId], references: [hrCandidates.id] }),
	formVersion: one(hrFormVersions, { fields: [hrApplications.formVersionId], references: [hrFormVersions.id] }),
	stage: one(hrJobStages, { fields: [hrApplications.stageId], references: [hrJobStages.id] }),
	recruiter: one(hrMembers, { fields: [hrApplications.recruiterId], references: [hrMembers.userId] }),
	answers: many(hrAnswers),
	files: many(hrFiles),
	reviewers: many(hrReviewers),
	interviews: many(hrInterviews),
	messages: many(hrMessages),
	evaluations: many(hrEvaluations),
	notes: many(hrNotes),
	events: many(hrEvents),
}));

export const hrMessagesRelations = relations(hrMessages, ({one}) => ({
	application: one(hrApplications, { fields: [hrMessages.applicationId], references: [hrApplications.id] }),
	template: one(hrMessageTemplates, { fields: [hrMessages.templateId], references: [hrMessageTemplates.id] }),
}));

export const hrMessageTemplatesRelations = relations(hrMessageTemplates, ({one, many}) => ({
	department: one(hrDepartments, { fields: [hrMessageTemplates.departmentId], references: [hrDepartments.id] }),
	job: one(hrJobs, { fields: [hrMessageTemplates.jobId], references: [hrJobs.id] }),
	versions: many(hrMessageTemplateVersions),
}));

export const hrMessageTemplateVersionsRelations = relations(hrMessageTemplateVersions, ({one}) => ({
	template: one(hrMessageTemplates, { fields: [hrMessageTemplateVersions.templateId], references: [hrMessageTemplates.id] }),
}));

export const hrAnswersRelations = relations(hrAnswers, ({one}) => ({
	application: one(hrApplications, { fields: [hrAnswers.applicationId], references: [hrApplications.id] }),
	file: one(hrFiles, { fields: [hrAnswers.fileId], references: [hrFiles.id] }),
}));

export const hrFilesRelations = relations(hrFiles, ({one}) => ({
	application: one(hrApplications, { fields: [hrFiles.applicationId], references: [hrApplications.id] }),
}));

export const hrInterviewsRelations = relations(hrInterviews, ({one, many}) => ({
	application: one(hrApplications, { fields: [hrInterviews.applicationId], references: [hrApplications.id] }),
	interviewers: many(hrInterviewers),
}));

export const hrInterviewersRelations = relations(hrInterviewers, ({one}) => ({
	interview: one(hrInterviews, { fields: [hrInterviewers.interviewId], references: [hrInterviews.id] }),
	member: one(hrMembers, { fields: [hrInterviewers.userId], references: [hrMembers.userId] }),
}));

export const hrReviewersRelations = relations(hrReviewers, ({one}) => ({
	application: one(hrApplications, { fields: [hrReviewers.applicationId], references: [hrApplications.id] }),
	member: one(hrMembers, { fields: [hrReviewers.userId], references: [hrMembers.userId] }),
}));

export const hrEvaluationsRelations = relations(hrEvaluations, ({one}) => ({
	application: one(hrApplications, { fields: [hrEvaluations.applicationId], references: [hrApplications.id] }),
	scorecardVersion: one(hrScorecardVersions, { fields: [hrEvaluations.scorecardVersionId], references: [hrScorecardVersions.id] }),
}));

export const hrNotesRelations = relations(hrNotes, ({one}) => ({
	application: one(hrApplications, { fields: [hrNotes.applicationId], references: [hrApplications.id] }),
}));

export const hrEventsRelations = relations(hrEvents, ({one}) => ({
	application: one(hrApplications, { fields: [hrEvents.applicationId], references: [hrApplications.id] }),
	job: one(hrJobs, { fields: [hrEvents.jobId], references: [hrJobs.id] }),
}));

// The two private pay tables have no relation on purpose: a query for a person or a plan can't pull them in (0247).
export const adminGrantsRelations = relations(adminGrants, ({one}) => ({
	user: one(users, { fields: [adminGrants.userId], references: [users.id] }),
}));

export const salesMembersRelations = relations(salesMembers, ({one, many}) => ({
	user: one(users, { fields: [salesMembers.userId], references: [users.id] }),
	manager: one(salesMembers, { fields: [salesMembers.managerId], references: [salesMembers.id], relationName: "sales_team" }),
	team: many(salesMembers, { relationName: "sales_team" }),
	periods: many(salesMemberPeriods),
	invitation: one(salesInvitations),
	planVersions: many(salesPlanVersions),
}));

export const salesInvitationsRelations = relations(salesInvitations, ({one}) => ({
	member: one(salesMembers, { fields: [salesInvitations.memberId], references: [salesMembers.id] }),
}));

export const salesMemberPeriodsRelations = relations(salesMemberPeriods, ({one}) => ({
	member: one(salesMembers, { fields: [salesMemberPeriods.memberId], references: [salesMembers.id] }),
}));

export const salesLeadsRelations = relations(salesLeads, ({one, many}) => ({
	owner: one(salesMembers, { fields: [salesLeads.ownerMemberId], references: [salesMembers.id], relationName: "sales_lead_owner" }),
	teamManager: one(salesMembers, { fields: [salesLeads.teamManagerId], references: [salesMembers.id], relationName: "sales_lead_team" }),
	importedIn: one(salesLeadImports, { fields: [salesLeads.importId], references: [salesLeadImports.id] }),
	activities: many(salesLeadActivities),
}));

export const salesLeadImportsRelations = relations(salesLeadImports, ({many}) => ({
	leads: many(salesLeads),
}));

export const salesLeadActivitiesRelations = relations(salesLeadActivities, ({one}) => ({
	lead: one(salesLeads, { fields: [salesLeadActivities.leadId], references: [salesLeads.id] }),
}));

export const salesMerchantRequestsRelations = relations(salesMerchantRequests, ({one}) => ({
	member: one(salesMembers, { fields: [salesMerchantRequests.memberId], references: [salesMembers.id] }),
}));

export const salesPlanVersionsRelations = relations(salesPlanVersions, ({one}) => ({
	member: one(salesMembers, { fields: [salesPlanVersions.memberId], references: [salesMembers.id] }),
	template: one(salesTemplates, { fields: [salesPlanVersions.templateId], references: [salesTemplates.id] }),
}));

export const chatAccountsRelations = relations(chatAccounts, ({one, many}) => ({
	seller: one(sellers, { fields: [chatAccounts.sellerId], references: [sellers.id] }),
	user: one(users, { fields: [chatAccounts.userId], references: [users.id] }),
	sites: many(chatSites),
}));

export const chatSitesRelations = relations(chatSites, ({one}) => ({
	account: one(chatAccounts, { fields: [chatSites.accountId], references: [chatAccounts.id] }),
	store: one(stores, { fields: [chatSites.storeId], references: [stores.id] }),
}));

export const storeChatSettingsRelations = relations(storeChatSettings, ({one}) => ({
	site: one(chatSites, { fields: [storeChatSettings.siteId, storeChatSettings.accountId], references: [chatSites.id, chatSites.accountId] }),
}));

export const storeChatKnowledgeRelations = relations(storeChatKnowledge, ({one}) => ({
	site: one(chatSites, { fields: [storeChatKnowledge.siteId, storeChatKnowledge.accountId], references: [chatSites.id, chatSites.accountId] }),
}));

export const storeChatConversationsRelations = relations(storeChatConversations, ({one, many}) => ({
	site: one(chatSites, { fields: [storeChatConversations.siteId, storeChatConversations.accountId], references: [chatSites.id, chatSites.accountId] }),
	messages: many(storeChatMessages),
}));

export const storeChatMessagesRelations = relations(storeChatMessages, ({one}) => ({
	conversation: one(storeChatConversations, { fields: [storeChatMessages.conversationId], references: [storeChatConversations.id] }),
	site: one(chatSites, { fields: [storeChatMessages.siteId, storeChatMessages.accountId], references: [chatSites.id, chatSites.accountId] }),
}));

export const storeChatPeriodsRelations = relations(storeChatPeriods, ({one}) => ({
	account: one(chatAccounts, { fields: [storeChatPeriods.accountId], references: [chatAccounts.id] }),
}));

export const storeChatClaimsRelations = relations(storeChatClaims, ({one}) => ({
	site: one(chatSites, { fields: [storeChatClaims.siteId, storeChatClaims.accountId], references: [chatSites.id, chatSites.accountId] }),
}));

export const identityChecksRelations = relations(identityChecks, ({one}) => ({
	user: one(users, { fields: [identityChecks.userId], references: [users.id], relationName: "identityChecks_userId_users_id" }),
	reviewer: one(users, { fields: [identityChecks.reviewedBy], references: [users.id], relationName: "identityChecks_reviewedBy_users_id" }),
}));
