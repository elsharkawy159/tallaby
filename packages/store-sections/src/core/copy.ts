/**
 * The few fixed strings sections print themselves (everything else is seller
 * content in props). Arabic first; the brand name is طلبي.
 */
import type { SiteLocale } from "../config/schema";
import type { Localized } from "./types";
import {
  COPY_CAROUSEL,
  COPY_CAROUSEL_NEXT,
  COPY_CAROUSEL_PAUSE,
  COPY_CAROUSEL_PLAY,
  COPY_CAROUSEL_PREVIOUS,
  COPY_CAROUSEL_SLIDE,
  COPY_CAROUSEL_SLIDE_OF,
} from "./copy-carousel";

export const SECTION_COPY = {
  viewAll: { ar: "عرض الكل", en: "View all" },
  noProducts: { ar: "لا توجد منتجات هنا بعد.", en: "No products here yet." },
  noCategories: { ar: "لا توجد أقسام بعد.", en: "No categories yet." },
  outOfStock: { ar: "نفدت الكمية", en: "Out of stock" },
  menu: { ar: "القائمة", en: "Menu" },
  home: { ar: "الرئيسية", en: "Home" },
  contactUs: { ar: "تواصل معنا", en: "Contact us" },
  phone: { ar: "الهاتف", en: "Phone" },
  email: { ar: "البريد الإلكتروني", en: "Email" },
  whatsapp: { ar: "واتساب", en: "WhatsApp" },
  address: { ar: "العنوان", en: "Address" },
  policies: { ar: "السياسات", en: "Policies" },
  followUs: { ar: "تابعنا", en: "Follow us" },
  policyReturn: { ar: "سياسة الاسترجاع", en: "Return policy" },
  policyShipping: { ar: "سياسة الشحن", en: "Shipping policy" },
  policyPrivacy: { ar: "سياسة الخصوصية", en: "Privacy policy" },
  policyTerms: { ar: "الشروط والأحكام", en: "Terms and conditions" },
  copyright: { ar: "© {year} {store}. جميع الحقوق محفوظة.", en: "© {year} {store}. All rights reserved." },
  pickProduct: { ar: "اختر منتجًا لعرضه هنا.", en: "Choose a product to show here." },
  pickForm: { ar: "اختر نموذجًا لعرضه هنا.", en: "Choose a form to show here." },
  emptyCustom: { ar: "قسم فارغ. أضف عناصر من لوحة الإضافة.", en: "Empty section. Add elements from the Add panel." },
  carousel: COPY_CAROUSEL,
  carouselSlide: COPY_CAROUSEL_SLIDE,
  carouselSlideOf: COPY_CAROUSEL_SLIDE_OF,
  carouselPause: COPY_CAROUSEL_PAUSE,
  carouselPlay: COPY_CAROUSEL_PLAY,
  searchSubmit: { ar: "ابحث", en: "Search" },
  carouselPrevious: COPY_CAROUSEL_PREVIOUS,
  carouselNext: COPY_CAROUSEL_NEXT,
  videoEmpty: { ar: "الصق رابط الفيديو في تبويب المحتوى", en: "Paste a video link in the Content tab" },
  emptyPlaylist: { ar: "لا توجد فيديوهات. كرّر فيديو أو أضف واحدًا من تبويب المحتوى.", en: "No videos yet. Add one from the Content tab." },
  videoTitle: { ar: "فيديو", en: "Video" },
  videoAutoplay: { ar: "تشغيل تلقائي", en: "Autoplay" },
  emptyAccordion: { ar: "اسحب «سؤال» من العناصر إلى هنا", en: "Drop an “Accordion item” from Elements here" },
  formSubmit: { ar: "إرسال", en: "Send" },
  formSuccess: { ar: "شكرًا لك! وصلتنا رسالتك وسنتواصل معك قريبًا.", en: "Thank you! We received your message and will get back to you soon." },
  formSelect: { ar: "اختر…", en: "Choose…" },
  noPosts: { ar: "لا توجد مقالات منشورة بعد.", en: "No posts published yet." },
  noItems: { ar: "لا يوجد محتوى منشور هنا بعد.", en: "Nothing published here yet." },
  pickCollection: { ar: "اكتب عنوان المجموعة لعرض محتواها هنا.", en: "Enter a collection address to show its content here." },
  readMore: { ar: "اقرأ المزيد", en: "Read more" },
  allPosts: { ar: "كل المقالات", en: "All posts" },
  minutesRead: { ar: "{n} دقائق قراءة", en: "{n} min read" },
  // Editor-only empty states of dynamic sections (P4B-05); never shown on the storefront.
  emptyProductsTitle: { ar: "أضف منتجات لتظهر هنا", en: "Add products to show here" },
  emptyProductsBody: { ar: "ستظهر منتجاتك في هذا القسم بمجرد إضافتها إلى متجرك.", en: "Your products will appear in this section once you add them to your store." },
  emptyProductsAction: { ar: "إضافة منتجات", en: "Add products" },
  emptyProductsFilteredTitle: { ar: "لا توجد منتجات تطابق هذا الاختيار", en: "No products match this choice" },
  emptyProductsFilteredBody: { ar: "غيّر المصدر أو القسم من إعدادات القسم، أو أضف منتجات تطابقه.", en: "Change the source or category in this section's settings, or add products that match." },
  emptyCategoriesTitle: { ar: "أضف أقسامًا لتظهر هنا", en: "Add categories to show here" },
  emptyCategoriesBody: { ar: "تظهر هنا أقسام منتجاتك تلقائيًا.", en: "The categories of your products appear here automatically." },
  emptyCategoriesAction: { ar: "إضافة أقسام", en: "Add categories" },
  emptyBrandsTitle: { ar: "أضف علامات تجارية لتظهر هنا", en: "Add brands to show here" },
  emptyBrandsBody: { ar: "تظهر هنا العلامات التجارية التي تضيفها لمنتجاتك.", en: "The brands you add to your products appear here." },
  emptyBrandsAction: { ar: "إضافة علامات تجارية", en: "Add brands" },
  emptyReviewsTitle: { ar: "ستظهر تقييمات العملاء هنا", en: "Customer reviews will show here" },
  emptyReviewsBody: { ar: "تظهر التقييمات بعد أن يقيّم المشترون منتجاتك.", en: "Reviews appear after buyers rate your products." },
  emptyReviewsAction: { ar: "إدارة التقييمات", en: "Manage reviews" },
  emptyPromotionsTitle: { ar: "أنشئ عرضًا ليظهر هنا", en: "Create a promotion to show here" },
  emptyPromotionsBody: { ar: "اختر كوبونًا فعالًا لعرض كوده وموعد انتهائه.", en: "Pick an active coupon to show its code and end date." },
  emptyPromotionsAction: { ar: "إنشاء عرض", en: "Create promotion" },
  emptyArticlesTitle: { ar: "أضف مقالات لتظهر هنا", en: "Add articles to show here" },
  emptyArticlesBody: { ar: "تظهر هنا مقالات مدونتك المنشورة تلقائيًا.", en: "Your published blog posts appear here automatically." },
  emptyArticlesAction: { ar: "كتابة مقال", en: "Write an article" },
  emptyStoreInfoTitle: { ar: "أكمل بيانات متجرك", en: "Complete your store information" },
  emptyStoreInfoBody: { ar: "أضف الهاتف أو البريد أو واتساب في إعدادات المتجر لتظهر هنا.", en: "Add a phone, email or WhatsApp number in store settings to show them here." },
  emptyStoreInfoAction: { ar: "إعدادات المتجر", en: "Store settings" },
  emptyNavigationTitle: { ar: "أضف صفحات لتظهر في القائمة", en: "Add navigation links to show here" },
  emptyNavigationBody: { ar: "تظهر صفحات موقعك في القائمة تلقائيًا.", en: "The pages of your site appear in the menu automatically." },
  emptyNavigationAction: { ar: "إدارة الصفحات", en: "Manage pages" },
  emptyFormsTitle: { ar: "اختر نموذجًا ليظهر هنا", en: "Choose a form to show here" },
  emptyFormsBody: { ar: "أنشئ نموذجًا فيه حقل بريد إلكتروني، ثم اختره من إعدادات القسم.", en: "Create a form with an email field, then pick it in this section's settings." },
  emptyFormsAction: { ar: "إنشاء نموذج", en: "Create a form" },
  dataErrorTitle: { ar: "تعذّر تحميل بيانات متجرك", en: "Couldn't load your store data" },
  dataErrorBody: { ar: "تحقق من اتصالك وحاول مرة أخرى. تعديلاتك محفوظة.", en: "Check your connection and try again. Your edits are safe." },
  dataErrorRetry: { ar: "حاول مرة أخرى", en: "Try again" },
  dataLoading: { ar: "جارٍ تحميل بيانات متجرك…", en: "Loading your store data…" },
  addToCart: { ar: "أضف للسلة", en: "Add to cart" },
  addToWishlist: { ar: "أضف للمفضلة", en: "Add to wishlist" },
  // Product page elements (still renderings; the storefront swaps in its own components).
  buyNow: { ar: "اشترِ الآن", en: "Buy now" },
  inStock: { ar: "متوفر", en: "In stock" },
  onlyLeft: { ar: "باقي {n} فقط", en: "Only {n} left" },
  stockLeft: { ar: "باقي {n}", en: "{n} left" },
  stockBadgeSample: {
    ar: "مثال: بيظهر بس لما تفعّل تنبيه قرب نفاد الكمية في المنتج ومخزونه يوصل للحد اللي حددته",
    en: "Sample: shows only when the product's low-stock alert is on and its stock is at or below your limit",
  },
  freeDelivery: { ar: "توصيل مجاني", en: "Free delivery" },
  trending: { ar: "رائج", en: "Trending" },
  seasonal: { ar: "موسمي", en: "Seasonal" },
  countdownLabel: { ar: "الوقت المتبقي", en: "Time left" },
  countdownDays: { ar: "يوم", en: "Days" },
  countdownHours: { ar: "ساعة", en: "Hrs" },
  countdownMinutes: { ar: "دقيقة", en: "Min" },
  countdownSeconds: { ar: "ثانية", en: "Sec" },
  // Before/after slider and photo dots (docs/systems/plan.md §10.1).
  beforeAfterHandle: { ar: "حرّك الفاصل للمقارنة بين قبل وبعد", en: "Move the handle to compare before and after" },
  beforeAfterEmpty: { ar: "أضف صندوقين هنا: الأول «قبل» والثاني «بعد»", en: "Add two boxes here: the first is Before, the second is After" },
  hotspotShow: { ar: "اعرض التفاصيل", en: "Show details" },
  hotspotProduct: { ar: "اعرض المنتج: {name}", en: "Show product: {name}" },
  hotspotEmpty: { ar: "اكتب عنوان ونص النقطة من تبويب المحتوى", en: "Write this dot's title and text in the Content tab" },
  offerEnds: { ar: "ينتهي العرض {date}", en: "Offer ends {date}" },
  quantity: { ar: "الكمية", en: "Quantity" },
  quantityLess: { ar: "تقليل الكمية", en: "Decrease quantity" },
  quantityMore: { ar: "زيادة الكمية", en: "Increase quantity" },
  productPhotos: { ar: "صور المنتج", en: "Product photos" },
  productOptions: { ar: "الاختيار", en: "Option" },
  productNoOptions: { ar: "هذا المنتج بدون اختيارات (ألوان أو مقاسات).", en: "This product has no options (colours or sizes)." },
  productDescription: { ar: "الوصف", en: "Description" },
  productFeatures: { ar: "المميزات", en: "Key features" },
  productDelivery: { ar: "التوصيل والاسترجاع", en: "Delivery & returns" },
  productDeliveryText: {
    ar: "هنأكد معاك الطلب بمكالمة أو رسالة قبل الشحن. مصاريف التوصيل بتظهر بالظبط في صفحة الدفع قبل ما تأكد الطلب. الاسترجاع والاستبدال حسب سياسة المتجر.",
    en: "We confirm your order by call or message before it ships. The exact delivery fee shows at checkout before you confirm. Returns and exchanges follow the store's policy.",
  },
  returnPolicy: { ar: "سياسة الاسترجاع", en: "Return policy" },
  breadcrumb: { ar: "مسار الصفحة", en: "Breadcrumb" },
  crumbHome: { ar: "الرئيسية", en: "Home" },
  saveAmount: { ar: "وفّر {amount}", en: "Save {amount}" },
  // The perks box under the buy box.
  perksLabel: { ar: "ليه تشتري مننا", en: "Why shop with us" },
  perkDelivery: { ar: "توصيل سريع", en: "Fast delivery" },
  perkDeliveryNote: { ar: "لحد باب البيت", en: "Right to your door" },
  perkCod: { ar: "ادفع عند الاستلام", en: "Pay on delivery" },
  perkCodNote: { ar: "أو بالكارت أو المحفظة", en: "Or by card or wallet" },
  perkCodOnlyNote: { ar: "كاش لما الطلب يوصلك", en: "Cash when your order arrives" },
  perkSecure: { ar: "دفع آمن", en: "Secure payment" },
  perkSecureNote: { ar: "بالكارت أو المحفظة", en: "By card or wallet" },
  perkQuality: { ar: "جودة عالية", en: "High quality" },
  perkQualityNote: { ar: "منتجات متختارة بعناية", en: "Carefully picked products" },
  // A digital product (F-108b): downloaded after payment, never shipped.
  perkDigital: { ar: "منتج رقمي", en: "Digital product" },
  perkDigitalNote: { ar: "تحميل بعد الدفع", en: "Download after payment" },
  digitalProduct: { ar: "منتج رقمي · تحميل بعد الدفع", en: "Digital product · download after payment" },
  productNoDetails: { ar: "أضف وصفًا أو مميزات للمنتج لتظهر هنا.", en: "Add a description or key features to the product to show them here." },
  productNoContent: { ar: "أضف محتوى للمنتج من صفحة المنتج في لوحة التحكم ليظهر هنا.", en: "Add content to the product in your dashboard to show it here." },
  /** A code section in the builder canvas, until its preview ships (F-101e). */
  codePreviewSoon: { ar: "قسم بالكود، معاينته قريبًا", en: "Code section, preview coming soon" },
  soldBy: { ar: "يبيعه", en: "Sold by" },
  productSellerHidden: {
    ar: "اسم البائع مش بيظهر في متجرك، لأن كل المنتجات بتاعتك. تقدر تحذف العنصر ده.",
    en: "The seller name is not shown on your store, since every product is yours. You can delete this element.",
  },
  crossSellTitle: { ar: "بيتشتري مع المنتج ده", en: "Frequently bought together" },
  crossSellSample: { ar: "عرض تجريبي. العروض الحقيقية بتتحدد من صفحة المنتج.", en: "Sample offer. Set real offers on the product's page." },
  crossSellSampleName: { ar: "منتج مكمّل", en: "Matching product" },
  crossSellSampleOff: { ar: "خصم ١٠٪", en: "10% off" },
  crossSellAdd: { ar: "أضف", en: "Add" },
  reviewsCount: { ar: "{n} تقييم", en: "{n} reviews" },
  reviewsNone: { ar: "لا توجد تقييمات بعد", en: "No reviews yet" },
  reviewsEmpty: { ar: "لا توجد تقييمات بعد. كن أول من يقيّم هذا المنتج.", en: "No reviews yet. Be the first to review this product." },
  /** The language switcher shows the language it switches TO. */
  otherLanguage: { ar: "English", en: "عربي" },
  signIn: { ar: "تسجيل الدخول", en: "Sign in" },
  downloadApp: { ar: "حمّل التطبيق", en: "Download application" },
  openMenu: { ar: "افتح القائمة", en: "Open menu" },
  menuCategories: { ar: "الأقسام", en: "Categories" },
  menuBrands: { ar: "العلامات التجارية", en: "Brands" },
  menuAll: { ar: "كل {name}", en: "All {name}" },
  closeMenu: { ar: "اقفل القائمة", en: "Close menu" },
  themeToggle: { ar: "تبديل الوضع الفاتح والداكن", en: "Switch light and dark mode" },
  verifiedBuyer: { ar: "مشترٍ موثّق", en: "Verified buyer" },
  whatsappChat: { ar: "راسلنا على واتساب", en: "Chat on WhatsApp" },
  /** The phone bottom navigation (`render/bottom-nav.tsx`). */
  navShop: { ar: "المتجر", en: "Shop" },
  navCart: { ar: "السلة", en: "Cart" },
  navProfile: { ar: "حسابي", en: "Profile" },
  navSearch: { ar: "البحث", en: "Search" },
  navOrders: { ar: "طلباتي", en: "Orders" },
  navWishlist: { ar: "المفضلة", en: "Wishlist" },
  navBlog: { ar: "المدونة", en: "Blog" },
  bottomNav: { ar: "التنقل السريع", en: "Quick navigation" },
} as const satisfies Record<string, Localized>;

export type SectionCopyKey = keyof typeof SECTION_COPY;

/**
 * Built-in storefront words in a store language other than Arabic and English
 * (ROADMAP.md F-144a): `section.<key>` for `SECTION_COPY`, `liquid.<key>` for
 * Liquid's `t` words. Set by the storefront for such a language only.
 */
export type UiText = Readonly<Record<string, string>>;

/** The word `key` of `uiText`, when it has a non-empty one. */
export function uiWord(uiText: UiText | undefined, key: string): string | undefined {
  const word = uiText && Object.hasOwn(uiText, key) ? uiText[key] : undefined;
  return typeof word === "string" && word ? word : undefined;
}

export function sectionText(key: SectionCopyKey, locale: SiteLocale, values?: Record<string, string | number>, uiText?: UiText): string {
  let text: string = uiWord(uiText, `section.${key}`) ?? SECTION_COPY[key][locale] ?? SECTION_COPY[key].ar;
  for (const [name, value] of Object.entries(values ?? {})) text = text.replace(`{${name}}`, String(value));
  return text;
}

/** `sectionText` in a render context's language: its `uiText` word first (a store language other than Arabic and English), else its app `locale`. */
export function ctxText(ctx: { locale: SiteLocale; uiText?: UiText }, key: SectionCopyKey, values?: Record<string, string | number>): string {
  return sectionText(key, ctx.locale, values, ctx.uiText);
}

export function localized(value: Localized, locale: SiteLocale): string {
  return value[locale] ?? value.ar;
}
