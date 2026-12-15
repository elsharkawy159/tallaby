/**
 * Wasla's demo store and its own content (`wasla` with no niche pack): the
 * tree look's catalogue unchanged (Pexels, each checked by eye 2026-10-29:
 * accessories only on plain backgrounds, no people or hands, no readable
 * brand lettering or logos, none shared with another template).
 *
 * Slides: 3921628 (a white wall charger on pale marble), 7742552 (six
 * coloured leather cases in a row), 1643753 (a rainbow braided cable on
 * white), as before. The mosaic: the tree look's four collection panels
 * (374117, 29301897, 5208826, 7742585). About: 3921703 (a black power bank
 * and chargers on marble).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), exactly as a niche pack's does. Copy follows
 * the template-copywriter skill: what each product page says, no warranty,
 * delivery or spec claims. The tree look's contact page carried a demo phone
 * and email; a store's contact details are its own, so they are gone.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { demoStore, pexels } from "../library-template";

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  slideCharger: pexels(3921628, 1600),
  slideCase: pexels(7742552, 1600),
  slideCable: pexels(1643753, 1600),
  panelCases: pexels(374117, 1000),
  panelStraps: pexels(29301897, 1000),
  panelCableSet: pexels(5208826, 1000),
  panelPad: pexels(7742585, 1000),
  about: P(3921703),
  // Category circles.
  catCases: pexels(7742544, 600),
  catWireless: pexels(5083411, 600),
  catCables: pexels(12997240, 600),
  catWallChargers: pexels(4097203, 600),
  catStraps: pexels(32977238, 600),
  catPowerBanks: pexels(37475662, 600),
};

const NEW = "/products?sort=newest";
const BEST = "/products?sort=popularity";

/** Wasla's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [
    L("جرابات وشواحن وأساور ساعات", "Cases, chargers and watch straps"),
    L("الموديلات المتوافقة في صفحة كل منتج", "Compatible models on every product page"),
    L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
  ],
  // The slides' buttons go to these, in order (not drawn in the header).
  nav: [
    { label: L("وصل حديثًا", "New in"), href: NEW },
    { label: L("كل المنتجات", "All products"), href: "/products" },
    { label: L("الأكثر طلبًا", "Best sellers"), href: BEST },
  ],
  footer: { line: L("إكسسوارات لهاتفك وساعتك الذكية.", "Accessories for your phone and smartwatch.") },
  hero: {
    alt: L("شاحن جداري أبيض على رخام فاتح", "A white wall charger on pale marble"),
    eyebrow: L("وصل حديثًا", "New in"),
    title: L("إكسسوارات لهاتفك وساعتك", "Accessories for your phone and watch"),
    line: L("جرابات وشواحن وأساور، والموديلات المتوافقة في صفحة كل منتج.", "Cases, chargers and straps, with the compatible models on every product page."),
    cta: L("تسوّق الجديد", "Shop new in"),
  },
  slides: [
    {
      alt: L("ست جرابات جلد ملوّنة متجاورة", "Six coloured leather cases in a row"),
      eyebrow: L("الجرابات", "Cases"),
      title: L("جراب بلونك المفضل", "A case in your colour"),
      line: L("جلد وسيليكون وشفاف.", "Leather, silicone and clear."),
      cta: L("تسوّق الجرابات", "Shop cases"),
    },
    {
      alt: L("كابل مضفّر بألوان قوس قزح على أبيض", "A rainbow braided cable on white"),
      eyebrow: L("الكابلات", "Cables"),
      title: L("كابلات بألوان مختلفة", "Cables in many colours"),
      line: L("USB-C وLightning بأطوال مختلفة.", "USB-C and Lightning in different lengths."),
      cta: L("تسوّق الأكثر طلبًا", "Shop best sellers"),
    },
  ],
  categories: { title: L("تسوّق حسب القسم", "Shop by category") },
  products: { primary: { title: L("وصل حديثًا", "New in"), line: L("أحدث الإكسسوارات في المتجر.", "The latest accessories in the shop.") } },
  features: {
    title: L("قبل أن تطلب", "Before you order"),
    items: [
      { title: L("الموديلات المتوافقة", "Compatible models"), line: L("مكتوبة في صفحة كل منتج.", "Listed on every product page.") },
      { title: L("الخامة واللون", "Material and colour"), line: L("صور واضحة لكل منتج.", "Clear photos of every product.") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال عن التوافق.", "Contact us with any question about fit.") },
    ],
  },
  lookbook: { line: L("جرابات وأساور وشواحن", "Cases, straps and chargers") },
  trust: [
    { title: L("موديلات واضحة", "Clear models"), line: L("التوافق في صفحة كل منتج", "Fit on every product page") },
    { title: L("تشكيلة متنوعة", "A full range"), line: L("جرابات وشواحن وأساور", "Cases, chargers and straps") },
    { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
    { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
  ],
  newsletter: {
    title: L("اعرف الجديد أولًا", "Hear about new arrivals first"),
    line: L("نراسلك عند وصول جراب أو سوار جديد.", "We write when a new case or strap arrives."),
  },
  about: {
    line: L("إكسسوارات للهاتف والساعة الذكية.", "Phone and smartwatch accessories."),
    alt: L("شاحن متنقل أسود وشواحن على رخام", "A black power bank and chargers on marble"),
    title: L("إكسسوارات لهاتفك وساعتك", "Accessories for your phone and watch"),
    text: L(
      "نختار جرابات وشواحن وكابلات وأساور، ونكتب الموديلات المتوافقة مع كل منتج.\nولأي سؤال عن توافق منتج مع هاتفك، تواصل معنا.",
      "We choose cases, chargers, cables and straps, and list the compatible models for every product.\nFor any question about whether a product fits your phone, contact us.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("هل الجراب مناسب لهاتفك؟ اسألنا.", "Not sure a case fits your phone? Ask us."),
  },
  faq: {
    line: L("التوافق والمقاسات والطلبات.", "Fit, sizes and orders."),
    items: [
      {
        question: L("كيف أعرف أن الجراب مناسب لهاتفي؟", "How do I know a case fits my phone?"),
        answer: L("الموديلات المتوافقة مكتوبة في صفحة كل جراب. تواصل معنا إن لم تكن متأكدًا.", "Compatible models are listed on every case page. Contact us if you are not sure."),
      },
      { question: L("هل يناسب السوار ساعتي؟", "Will a strap fit my watch?"), answer: L("مقاس السوار والساعات المناسبة له في صفحته.", "Each strap's page gives its size and the watches it fits.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return an order?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.slideCharger, tall: PHOTOS.slideCharger },
    slides: [PHOTOS.slideCase, PHOTOS.slideCable],
    lookbook: [PHOTOS.panelCases, PHOTOS.panelStraps, PHOTOS.panelCableSet, PHOTOS.panelPad],
    story: PHOTOS.about,
  },
};

export const DEMO = demoStore({
  name: L("وصلة", "Wasla"),
  description: L("جرابات وشواحن وكابلات لهاتفك وساعتك.", "Cases, chargers and cables for your phone and watch."),
  categories: [
    ["cases", "الجرابات", "Cases", PHOTOS.catCases],
    ["wireless-chargers", "الشواحن اللاسلكية", "Wireless chargers", PHOTOS.catWireless],
    ["cables", "الكابلات", "Cables", PHOTOS.catCables],
    ["wall-chargers", "الشواحن الجدارية", "Wall chargers", PHOTOS.catWallChargers],
    ["straps", "أساور الساعات", "Watch straps", PHOTOS.catStraps],
    ["power-banks", "الشواحن المتنقلة", "Power banks", PHOTOS.catPowerBanks],
  ],
  products: [
    // Cases
    ["brown-leather-case", "cases", "جراب جلد بني", "Brown Leather Case", P(7538510), 450, { isFeatured: true, rating: 4.8, sold90: 96 }],
    ["black-marble-case", "cases", "جراب رخامي أسود", "Black Marble Case", P(28077969), 220, { rating: 4.6, sold90: 74 }],
    ["black-folio-case", "cases", "جراب محفظة أسود", "Black Folio Wallet Case", P(14979770), 390, { compareAtPrice: 450, rating: 4.7, sold90: 58 }],
    ["clear-shockproof-case", "cases", "جراب شفاف ضد الصدمات", "Clear Shockproof Case", P(7360460), 180, { rating: 4.5, sold90: 140 }],
    ["navy-stand-case", "cases", "جراب كحلي بحامل", "Navy Case with Stand", P(15678381), 260, { rating: 4.6, sold90: 41 }],
    ["orange-silicone-case", "cases", "جراب سيليكون برتقالي", "Orange Silicone Case", P(12708808), 199, { rating: 4.7, sold90: 88 }],
    // Wireless chargers
    ["slim-wireless-pad", "wireless-chargers", "شاحن لاسلكي رفيع", "Slim Wireless Charging Pad", P(5948344), 550, { isFeatured: true, rating: 4.8, sold90: 72 }],
    ["clock-charging-stand", "wireless-chargers", "حامل شحن مغناطيسي بساعة", "Magnetic Charging Stand with Clock", P(19238582), 1250, { rating: 4.7, sold90: 29 }],
    ["ambient-light-charger", "wireless-chargers", "شاحن لاسلكي بإضاءة", "Ambient Light Wireless Charger", P(27302515), 890, { compareAtPrice: 990, rating: 4.6, sold90: 33 }],
    ["watch-charging-dock", "wireless-chargers", "قاعدة شحن للساعة الذكية", "Smartwatch Charging Dock", P(39559134), 650, { rating: 4.5, sold90: 21 }],
    // Cables
    ["usb-c-cable-white", "cables", "كابل USB-C أبيض", "USB-A to USB-C Cable, White", P(36100789), 120, { rating: 4.7, sold90: 160 }],
    ["lightning-cable-blue", "cables", "كابل Lightning", "Lightning Cable", P(28042836), 150, { rating: 4.6, sold90: 110 }],
    ["braided-black-cable", "cables", "كابل شحن مضفّر أسود", "Braided Black Charging Cable", P(28190367), 175, { isFeatured: true, rating: 4.8, sold90: 130 }],
    ["heavy-duty-orange-cable", "cables", "كابل USB متين برتقالي", "Heavy-Duty Orange USB Cable", P(4219862), 140, { rating: 4.5, sold90: 64 }],
    ["car-lightning-cable", "cables", "كابل Lightning للسيارة", "Lightning Car Cable", P(12671356), 160, { rating: 4.4, sold90: 37 }],
    // Wall chargers
    ["usb-wall-charger-white", "wall-chargers", "شاحن جداري USB أبيض", "USB Wall Charger, White", P(3921717), 180, { rating: 4.6, sold90: 95 }],
    ["dual-fold-charger", "wall-chargers", "شاحن سفر برجل قابلة للطي", "Foldable Travel Charger", P(14468975), 320, { rating: 4.7, sold90: 46 }],
    ["charger-strip-set", "wall-chargers", "طقم ٣ شواحن", "Three-Charger Set", P(16886334), 590, { rating: 4.5, sold90: 23 }],
    ["charger-with-cable", "wall-chargers", "شاحن جداري مع كابل", "Wall Charger with Cable", P(5208825), 290, { isFeatured: true, rating: 4.8, sold90: 81 }],
    // Watch straps
    ["white-sport-band", "straps", "سوار رياضي أبيض", "White Sport Band", P(13598510), 250, { rating: 4.7, sold90: 66 }],
    ["white-silicone-band", "straps", "سوار سيليكون أبيض", "White Silicone Band", P(9584702), 220, { rating: 4.6, sold90: 48 }],
    ["orange-rubber-strap", "straps", "سوار مطاطي برتقالي", "Orange Rubber Strap", P(15649364), 240, { rating: 4.6, sold90: 39 }],
    ["black-textured-band", "straps", "سوار أسود محبّب", "Black Textured Band", P(39076652), 280, { isFeatured: true, rating: 4.8, sold90: 57 }],
    ["pink-woven-loop", "straps", "سوار منسوج وردي", "Woven Loop Band, Pink", P(13991170), 320, { compareAtPrice: 380, rating: 4.7, sold90: 34 }],
    ["yellow-braided-loop", "straps", "سوار مضفّر أصفر", "Braided Loop Band, Yellow", P(12466396), 340, { rating: 4.6, sold90: 22 }],
    ["pink-silicone-band", "straps", "سوار سيليكون وردي", "Pink Silicone Band", P(31406908), 220, { rating: 4.5, sold90: 44 }],
    // Power banks
    ["black-power-bank", "power-banks", "شاحن متنقل أسود", "Black Power Bank", P(3921703), 690, { rating: 4.7, sold90: 63 }],
  ],
});
