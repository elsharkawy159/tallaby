/**
 * The newsletter category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/newsletter.md`): 10 of the 13 tree designs of
 * `designs/newsletter/` as presets of the `newsletter` kit section. Entry ids
 * are the design ids.
 *
 * Every entry draws the store's own newsletter form (`form`: the library
 * binds it on insert when the store has one; with none the section hides).
 * No discounts, gifts or sending rhythm are promised: the coupon, offer and
 * channels designs are left out, and the letter is signed with the store's
 * name, not a made-up person. Photos are slots (`stock:photo:n`, no people).
 */
import { photoSlot } from "../../../../designs/photo-slots";
import type { KitBlock } from "../../compose";
import { newsletter } from "../../sections/newsletter";
import { bi } from "../../snippets/i18n";
import { KIT_KEYWORDS } from "../keywords";
import type { LibraryEntry } from "../types";

const photo = (n: number) => photoSlot("photo", n);
const words = (...more: string[]): readonly string[] => [...KIT_KEYWORDS.newsletter, ...more];

const JOIN = bi("اشترك في نشرتنا البريدية", "Join our newsletter");
const NEW_ARRIVALS = bi("اشترك لتصلك أخبار المنتجات الجديدة.", "Subscribe to hear about new arrivals.");
const NO_SPAM = bi("بدون رسائل مزعجة، ويمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time.");
const topic = (ar: string, en: string): KitBlock => ({ type: "topic", settings: { label: bi(ar, en) } });

const entry = (id: string, name: [string, string], settings: Record<string, unknown>, keywords: readonly string[], blocks?: KitBlock[]): LibraryEntry => ({
  id, category: "newsletter", kit: "newsletter", name: bi(...name), make: () => newsletter(), settings, keywords, ...(blocks && { blocks }),
});

export const NEWSLETTER_ENTRIES: readonly LibraryEntry[] = [
  entry("newsletter-classic", ["نشرة كلاسيك", "Classic newsletter"], { layout: "split", tone: "brand", frame: "card", heading: JOIN, line: NEW_ARRIVALS }, words("classic", "panel", "كلاسيك")),
  entry(
    "newsletter-centered", ["بسيط في المنتصف", "Centered minimal"],
    { layout: "stack", tone: "shelf", icon: true, eyebrow: bi("النشرة", "Newsletter"), heading: JOIN, line: NEW_ARRIVALS, note: NO_SPAM },
    words("minimal", "centered", "simple", "بسيط", "في النص"),
  ),
  entry(
    "newsletter-big", ["خط كبير", "Big type"],
    { layout: "big", tone: "tint", frame: "card", heading: JOIN, line: bi("كن أول من يعرف بالمنتجات الجديدة.", "Be the first to hear about new products.") },
    words("big", "big type", "large heading", "خط كبير", "عنوان كبير"),
  ),
  entry(
    "newsletter-ruled", ["شريط مقسوم بخطين", "Ruled bar"],
    { layout: "split", tone: "page", frame: "ruled", heading: bi("اعرف الجديد أولًا", "Hear what is new first"), line: NEW_ARRIVALS },
    words("ruled", "lines", "bar", "خطوط", "شريط"),
  ),
  entry(
    "newsletter-strip", ["شريط اشتراك", "Sign-up strip"],
    { layout: "strip", tone: "brand", icon: true, heading: bi("اعرف الجديد أولًا", "Be the first to know"), line: bi("أحدث المجموعات في بريدك الإلكتروني.", "The newest collections in your inbox.") },
    words("strip", "band", "slim", "شريط", "رفيع"),
  ),
  entry(
    "newsletter-photo", ["صورة ونموذج", "Photo split"],
    { layout: "photo", media_side: "start", tone: "page", frame: "card", form_layout: "stacked", eyebrow: bi("للمشتركين", "Members"), heading: JOIN, line: NEW_ARRIVALS, note: NO_SPAM, image: photo(0), image_alt: bi("صورة من المتجر", "A photo from the store") },
    words("photo", "image", "صورة"),
  ),
  entry(
    "newsletter-sticker", ["لوحة وصورة في النهاية", "Panel with a photo"],
    { layout: "photo", media_side: "end", tone: "shelf", frame: "card", form_layout: "stacked", heading: JOIN, line: NEW_ARRIVALS, image: photo(5), image_alt: bi("صورة من المتجر", "A photo from the store") },
    words("photo", "panel", "صورة", "لوحة"),
  ),
  entry(
    "newsletter-banner", ["اشتراك فوق صورة", "Sign-up over a photo"],
    {
      layout: "banner", tone: "page", form_layout: "stacked", eyebrow: bi("ابقَ على اطّلاع", "Stay in the loop"),
      heading: bi("اعرف المجموعة الجديدة أولًا", "Get the new collection first"), line: bi("رسالة على بريدك بأحدث المنتجات.", "An email with our newest products."),
      note: NO_SPAM, image: photo(1), image_alt: bi("صورة من المتجر", "A photo from the store"),
    },
    words("banner", "photo", "background", "بانر", "صورة", "خلفية"),
  ),
  entry(
    "newsletter-interests", ["مواضيع النشرة", "Pick interests"],
    { layout: "stack", tone: "page", heading: bi("ما الذي يهمك؟", "What are you into?"), line: bi("نرسل إليك ما يهمك فقط.", "We only send what is relevant to you.") },
    words("interests", "topics", "اهتمامات", "مواضيع"),
    // Topics any store can write about (the tree's "Offers" and "Gifts" promised what a store may not have).
    [topic("وصل حديثًا", "New in"), topic("نصائح", "Tips"), topic("أخبار المتجر", "Store news")],
  ),
  entry(
    "newsletter-letter", ["رسالة من المتجر", "Store letter"],
    { layout: "letter", tone: "shelf", form_layout: "stacked", heading: bi("أهلًا،", "Hello,"), line: bi("نكتب لك رسالة قصيرة عن أحدث المنتجات في المتجر.", "We write you a short note about the newest products in the store.") },
    words("letter", "founder", "personal", "رسالة", "شخصية"),
  ),
];
