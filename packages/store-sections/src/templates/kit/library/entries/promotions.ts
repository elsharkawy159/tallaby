/**
 * The promotions category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/promotions.md`): 13 of the 14 tree designs of
 * `designs/promotions/` as presets of the new `promo-tiles`, `promo-offer`
 * and `promo-strip` sections and of the existing `text-marquee` and
 * `products-feature` sections. Entry ids are the design ids.
 *
 * A promotion is the seller's own announcement. The presets announce
 * something new or a collection and never state a discount, a coupon, free
 * shipping or a date as fact (`template-copywriter` §4): the seller's own
 * figure, code and countdown date are settings, empty until they set them.
 * The one product deal shows the product's own sale price. `promo-tiers` is
 * dropped (every word of it is a discount scheme).
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { productsFeature } from "../../sections/products-feature";
import { promoOffer } from "../../sections/promo-offer";
import { promoStrip } from "../../sections/promo-strip";
import { promoTiles } from "../../sections/promo-tiles";
import { textMarquee } from "../../sections/text-marquee";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

const photo = (n: number) => photoSlot("photo", n);
type Pair = [string, string];
const t = (ar: string, en: string) => bi(ar, en);
const EMPTY = t("", "");
const ALL = "/products";
const NEWEST = "/products?sort=newest";
const POPULAR = "/products?sort=popularity";

const PROMO_WORDS = ["promotion", "announcement", "campaign", "إعلان", "حملة", "عروض"];
const words = (...more: string[]): readonly string[] => [...PROMO_WORDS, ...more];

const tile = (n: number, s: { badge?: Pair; title: Pair; line?: Pair; button?: Pair; link: string }): KitBlock => ({
  type: "tile",
  settings: {
    image: photo(n), image_alt: bi(...s.title), badge: s.badge ? bi(...s.badge) : EMPTY, title: bi(...s.title),
    line: s.line ? bi(...s.line) : EMPTY, button: s.button ? bi(...s.button) : EMPTY, link: s.link,
  },
});

/** promo-offer's settings spelled out: the seller's own figure, code and date stay empty. */
const OFFER_BASE: KitSettings = { tone: "page", value: EMPTY, value_line: EMPTY, code: EMPTY, countdown_caption: t("ينتهي خلال", "Ends in") };
const offer = (id: string, name: Pair, settings: KitSettings, keywords: readonly string[]): LibraryEntry => ({
  id, category: "promotions", kit: "promo-offer", name: bi(...name), make: () => promoOffer(), settings: { ...OFFER_BASE, ...settings }, keywords,
});

const message = (ar: string, en: string): KitBlock => ({ type: "message", settings: { text: bi(ar, en) } });

export const PROMOTION_ENTRIES: readonly LibraryEntry[] = [
  // One announcement: a banner, a panel, a ticket, a big figure.
  offer("promo-banner-fullbleed", ["بانر بعرض الشاشة", "Full-bleed banner"], {
    layout: "banner",
    eyebrow: EMPTY, heading: t("تشكيلة الموسم الجديد", "The new season's range"),
    line: t("قطع مختارة أضفناها حديثًا إلى المتجر.", "Chosen pieces, newly added to the store."),
    button: t("تسوّق الجديد", "Shop what's new"), link: NEWEST, image: photo(3), image_alt: t("صورة البانر", "Banner photo"),
  }, words("banner", "full width", "season", "بانر", "موسم")),
  offer("promo-countdown", ["بانر بعد تنازلي", "Countdown banner"], {
    layout: "banner",
    eyebrow: EMPTY, heading: t("جديد المتجر", "New in store"), countdown_caption: t("يبدأ خلال", "Starts in"),
    line: t("تابع أحدث المنتجات أولًا بأول.", "Keep up with the newest products."),
    button: t("تصفّح المتجر", "Browse the store"), link: ALL, image: photo(3), image_alt: t("صورة العرض", "Banner photo"),
  }, words("countdown", "timer", "launch", "deadline", "عد تنازلي", "عداد", "إطلاق")),
  offer("promo-deal", ["عرض اليوم", "Deal of the day"], {
    layout: "deal",
    eyebrow: t("مختار لك", "Picked for you"), heading: t("منتج مميز من المتجر", "A featured product from the store"),
    line: t("تفاصيله وصوره كاملة في صفحة المنتج.", "Its full details and photos are on the product page."),
    button: t("تسوّق الآن", "Shop now"), link: ALL, image: photo(3), image_alt: t("صورة المنتج", "Product photo"),
  }, words("deal", "featured", "panel", "عرض اليوم", "منتج مميز")),
  offer("promo-coupon", ["تذكرة كوبون", "Coupon ticket"], {
    layout: "ticket",
    eyebrow: EMPTY, heading: t("مرحبًا بك في المتجر", "Welcome to the store"),
    line: t("تصفّح منتجاتنا واختر ما يناسبك.", "Browse our products and pick what suits you."),
    button: t("تسوّق الآن", "Shop now"), link: ALL,
  }, words("coupon", "code", "ticket", "welcome", "كوبون", "كود", "تذكرة")),
  offer("promo-percent", ["نسبة كبيرة", "Big percent"], {
    layout: "figure", value: t("جديد", "New"),
    eyebrow: t("وصل حديثًا", "Just in"), heading: t("قطع جديدة في المتجر", "New pieces in the store"),
    line: t("تصفّح أحدث ما أضفناه.", "Browse what we added most recently."),
    button: t("تسوّق الجديد", "Shop what's new"), link: NEWEST,
  }, words("big number", "percent", "figure", "رقم كبير", "نسبة")),

  // Tiles: two to four announcements side by side.
  {
    id: "promo-campaign-tiles", category: "promotions", kit: "promo-tiles",
    name: bi("مربعات الحملات", "Campaign tiles"),
    make: () => promoTiles(),
    settings: { layout: "overlay", image_shape: "round", heading: EMPTY, button: EMPTY },
    blocks: [
      tile(0, { badge: ["وصل حديثًا", "Just arrived"], title: ["المجموعة الجديدة", "The new collection"], button: ["تسوّق الآن", "Shop now"], link: NEWEST }),
      tile(1, { badge: ["مختارات المتجر", "Store picks"], title: ["الأكثر مبيعًا", "Best sellers"], button: ["تسوّق الآن", "Shop now"], link: POPULAR }),
    ],
    keywords: words("campaign", "tiles", "collections", "مربعات", "مجموعات"),
  },
  {
    id: "promo-bento", category: "promotions", kit: "promo-tiles",
    name: bi("شبكة عروض", "Offer bento"),
    make: () => promoTiles(),
    settings: { layout: "bento", image_shape: "round", heading: t("مختارات الموسم", "Season picks"), button: t("كل المنتجات", "All products"), link: ALL },
    blocks: [
      tile(0, { badge: ["جديد", "New"], title: ["تشكيلة الموسم", "Season edit"], link: NEWEST }),
      tile(1, { badge: ["الأكثر طلبًا", "Popular"], title: ["الأكثر مبيعًا", "Best sellers"], link: POPULAR }),
      tile(2, { title: ["أساسيات", "Essentials"], link: ALL }),
    ],
    keywords: words("bento", "tiles", "grid", "بينتو", "مربعات"),
  },
  {
    id: "promo-pair", category: "promotions", kit: "promo-tiles",
    name: bi("عروض كلاسيك", "Classic offers"),
    make: () => promoTiles(),
    settings: { layout: "cards", image_shape: "round", heading: EMPTY, button: EMPTY },
    blocks: [
      tile(4, { title: ["وصل حديثًا", "New in"], line: ["أحدث ما أضفناه إلى المتجر.", "The latest additions to the store."], button: ["تسوّق الجديد", "Shop what's new"], link: NEWEST }),
      tile(5, { title: ["أفكار للهدايا", "Gift ideas"], line: ["منتجات مناسبة للإهداء.", "Products that make good gifts."], button: ["تصفّح المنتجات", "Browse products"], link: ALL }),
    ],
    keywords: words("cards", "two", "classic", "round photo", "بطاقات", "كلاسيك"),
  },
  {
    id: "promo-twin", category: "promotions", kit: "promo-tiles",
    name: bi("عرضين", "Twin offers"),
    make: () => promoTiles(),
    settings: { layout: "cards", image_shape: "square", heading: EMPTY, button: EMPTY },
    blocks: [
      tile(2, { badge: ["جديد", "New"], title: ["تشكيلة الموسم", "Season edit"], button: ["تسوّق", "Shop"], link: NEWEST }),
      tile(3, { badge: ["مختارات", "Picks"], title: ["الأكثر مبيعًا", "Best sellers"], button: ["تسوّق", "Shop"], link: POPULAR }),
    ],
    keywords: words("two", "cards", "bold", "عرضين", "بطاقتين"),
  },

  // Strips: a slim line of messages.
  {
    id: "promo-shipping", category: "promotions", kit: "promo-strip",
    name: bi("شريط رسالة", "Message strip"),
    make: () => promoStrip(),
    settings: { layout: "pill", tone: "shelf", icon: "sparkle", code: EMPTY, button: t("تصفّح الجديد", "See what's new"), link: NEWEST },
    blocks: [message("أضفنا منتجات جديدة إلى المتجر", "New products added to the store")],
    keywords: words("strip", "message", "shipping", "delivery", "شريط", "رسالة", "شحن", "توصيل"),
  },
  {
    id: "promo-ticker", category: "promotions", kit: "promo-strip",
    name: bi("شريط عروض", "Offer ticker"),
    make: () => promoStrip(),
    settings: { layout: "band", tone: "accent", icon: "none", code: EMPTY, button: EMPTY },
    blocks: [message("وصل حديثًا", "New arrivals"), message("مختارات المتجر", "Store picks"), message("الأكثر مبيعًا", "Best sellers")],
    keywords: words("ticker", "band", "announcement", "coupon", "شريط", "كوبون"),
  },
  {
    id: "promo-marquee", category: "promotions", kit: "text-marquee",
    name: bi("نص متحرك", "Scrolling text"),
    make: () => textMarquee(),
    settings: { size: "large", tone: "shelf", separator: "spark", speed: 36 },
    blocks: [
      { type: "phrase", settings: { text: t("وصل حديثًا", "New arrivals") } },
      { type: "phrase", settings: { text: t("مختارات المتجر", "Store picks") } },
      { type: "phrase", settings: { text: t("تفاصيل واضحة لكل منتج", "Clear details on every product") } },
    ],
    keywords: words("marquee", "scrolling text", "strip", "نص متحرك", "شريط"),
  },

  // One product on sale: its own price and discount.
  {
    id: "promo-sticker", category: "promotions", kit: "products-feature",
    name: bi("ستيكر خصم", "Flash sticker"),
    make: () => productsFeature(),
    settings: {
      layout: "deal", tone: "page", show_rating: false, heading: EMPTY,
      eyebrow: t("عرض المتجر", "Store deal"), featured: { source: "discounted", limit: 1 },
    },
    keywords: words("deal", "sale", "sticker", "discount", "ستيكر", "خصم", "تخفيض"),
  },
];
