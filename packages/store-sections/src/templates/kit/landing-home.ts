/**
 * The home page of a one-product store the AI Store Builder makes (ROADMAP
 * F-158h): the kit's landing sections, in the order of
 * `.claude/skills/store-templates/references/landing-pages.md` §1, placed on
 * the store theme that fits the seller's trade. The theme keeps its header,
 * footer, fonts, colours and other pages; only the home changes. A landing
 * theme isn't used here: each is drawn for one trade, with its own photos.
 *
 * It goes live without an editor in between, so it holds no sample proof (no
 * stars, no reviews) and no photo but the seller's own product photo, and
 * every default line is true for any physical product until AI rewrites it.
 * Pure, no React.
 */
import type { CodeNodeProps } from "../../code/code-node";
import type { SectionInstance } from "../../config/schema";
import { bi } from "./snippets/i18n";
import type { TemplateStyle } from "../traits";
import { kitSections, type KitBlock } from "./compose";
import { faq } from "./sections/faq";
import { features } from "./sections/features";
import { landingBuy } from "./sections/landing-buy";
import { landingClosing } from "./sections/landing-closing";
import { landingHero } from "./sections/landing-hero";

type Look = {
  hero: { layout: "split" | "panel" | "poster"; tone: "page" | "shelf" | "brand" | "dark" };
  benefits: "cards" | "columns" | "ruled";
  buy: { layout: "split" | "panel" | "receipt"; tone: "page" | "shelf" | "brand" };
  closing: { layout: "center" | "start" | "frame"; tone: "shelf" | "brand" | "dark" };
};

/** Each theme style draws the page its own way. Only the hero layouts that suit a product photo. */
const LOOKS: Readonly<Record<TemplateStyle, Look>> = {
  luxe: { hero: { layout: "split", tone: "dark" }, benefits: "ruled", buy: { layout: "split", tone: "page" }, closing: { layout: "center", tone: "dark" } },
  bold: { hero: { layout: "poster", tone: "brand" }, benefits: "cards", buy: { layout: "split", tone: "page" }, closing: { layout: "start", tone: "brand" } },
  warm: { hero: { layout: "split", tone: "shelf" }, benefits: "cards", buy: { layout: "receipt", tone: "shelf" }, closing: { layout: "frame", tone: "brand" } },
  minimal: { hero: { layout: "split", tone: "page" }, benefits: "columns", buy: { layout: "panel", tone: "shelf" }, closing: { layout: "center", tone: "shelf" } },
  playful: { hero: { layout: "panel", tone: "brand" }, benefits: "cards", buy: { layout: "panel", tone: "shelf" }, closing: { layout: "frame", tone: "brand" } },
  classic: { hero: { layout: "panel", tone: "shelf" }, benefits: "ruled", buy: { layout: "receipt", tone: "shelf" }, closing: { layout: "center", tone: "brand" } },
};

/** The store's one product, until the build pins it (`pinLandingProduct`). Not "featured": a new product isn't marked so. */
const NEWEST = { source: "newest", limit: 1 };

const point = (icon: string, title: [string, string], line: [string, string]): KitBlock => ({ type: "feature", settings: { icon, title: bi(...title), line: bi(...line) } });
const question = (ask: [string, string], answer: [string, string]): KitBlock => ({ type: "question", settings: { question: bi(...ask), answer: bi(...answer) } });

const KEY = "landing";
const HERO = `${KEY}-hero`;
const BUY = `${KEY}-buy`;

/** The home's sections, drawn for the theme's main style. */
export function landingHome(style: TemplateStyle | undefined): SectionInstance[] {
  const look = LOOKS[style ?? "minimal"];
  const section = kitSections(KEY);
  const buy = section("buy", landingBuy(), {
    ...look.buy,
    items: NEWEST,
    line: bi("كل التفاصيل والصور في صفحة المنتج.", "All the details and photos are on the product's page."),
    note: bi("راجع طلبك قبل تأكيده.", "Check your order before you confirm it."),
  });
  return [
    section("hero", landingHero(), {
      ...look.hero,
      items: NEWEST,
      product_photo: true,
      heading: bi("المنتج الذي تبحث عنه", "The one you've been looking for"),
      line: bi("كل ما تريد معرفته عنه في صفحة واحدة، والطلب في خطوات قليلة.", "Everything you want to know on one page, and a few steps to order."),
      tick_1: bi("طلب سهل من الهاتف", "Easy to order from your phone"),
      tick_2: bi("توصيل إلى عنوانك", "Delivered to your address"),
    }),
    section("benefits", features(), { layout: look.benefits, marker: "icon", columns: 3, heading: bi("لماذا هذا المنتج؟", "Why this one?") }, [
      point("check", ["تفاصيل واضحة", "Clear details"], ["مواصفات المنتج مكتوبة في صفحته.", "What it is and what you get, written on its page."]),
      point("sparkle", ["صور للمنتج", "Real photos"], ["شاهد المنتج قبل أن تطلبه.", "See the product before you order it."]),
      point("chat", ["نجيب عن أسئلتك", "We answer you"], ["راسلنا قبل الطلب أو بعده.", "Message us before you order or after."]),
    ]),
    // Every `#buy` button on the page leads here.
    { ...buy, style: { ...buy.style, shell: { anchor: "buy" } } },
    section("steps", features(), { layout: "steps", marker: "number", columns: 3, heading: bi("كيف تطلب؟", "How to order") }, [
      point("box", ["اضغط زر الشراء", "Press the buy button"], ["واختر الكمية التي تريدها.", "And choose how many you want."]),
      point("phone", ["اكتب عنوانك", "Write your address"], ["ورقم هاتفك لنتواصل معك.", "And your phone number, so we can reach you."]),
      point("truck", ["استلم طلبك", "Get your order"], ["نوصّله إلى العنوان الذي كتبته.", "We deliver it to the address you gave."]),
    ]),
    section("faq", faq(), { layout: "split", heading: bi("أسئلة قبل الطلب", "Before you order") }, [
      question(["كيف أطلب؟", "How do I order?"], ["اضغط زر الشراء، ثم اكتب بياناتك وأكّد الطلب.", "Press the buy button, write your details and confirm the order."]),
      question(["ما أماكن التوصيل وسعره؟", "Where do you deliver, and for how much?"], ["يظهر سعر التوصيل إلى عنوانك قبل تأكيد الطلب.", "The delivery price to your address shows before you confirm the order."]),
      question(["كيف أدفع؟", "How do I pay?"], ["تظهر طرق الدفع المتاحة عند إتمام الطلب.", "The payment methods we accept show at checkout."]),
      question(["هل يمكنني الاستبدال أو الاسترجاع؟", "Can I exchange or return it?"], ["اقرأ سياسة الاستبدال والاسترجاع في متجرنا قبل الطلب.", "Read our store's return and exchange policy before you order."]),
      question(["كيف أتواصل معكم؟", "How do I reach you?"], ["راسلنا من صفحة التواصل.", "Message us from the contact page."]),
    ]),
    section("closing", landingClosing(), {
      ...look.closing,
      top: bi("جاهز للطلب؟", "Ready to order?"),
      bottom: bi("ابدأ الآن", "Start now"),
    }),
  ];
}

/** The home with this exact product in its hero and buy panel, so a product added later doesn't take its place. Null: not a landing home. */
export function pinLandingProduct(sections: readonly SectionInstance[], productId: string): SectionInstance[] | null {
  let pinned = 0;
  const next = sections.map((section) => {
    const root = section.componentTree?.[0];
    const node = root?.children[0];
    if ((section.id !== HERO && section.id !== BUY) || !root || node?.type !== "code") return section;
    pinned++;
    const props = node.props as CodeNodeProps;
    return { ...section, componentTree: [{ ...root, children: [{ ...node, props: { ...props, settings: { ...props.settings, items: [productId] } } }] }] };
  });
  return pinned ? next : null;
}
