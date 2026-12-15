/**
 * The about category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/about.md`): five of the ten tree designs of
 * `designs/about/` as presets of one kit section, `about`. Entry ids are the
 * design ids.
 *
 * No people and no invented facts: the team cards name the work behind a
 * store (with its first letter on a tile, never a portrait), the note is
 * signed with the store's own name, and photos are slots (`stock:photo:n`, no
 * people). Dropped (their looks are made of invented years, figures, press,
 * job openings or branches): `team-timeline`, `team-numbers`, `team-press`,
 * `team-careers` and `team-branches`.
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { about } from "../../sections/about";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import { KIT_KEYWORDS } from "../keywords";
import type { LibraryEntry } from "../types";

type T = [string, string];
const item = (title: T, text: T): KitBlock => ({ type: "item", settings: { title: bi(...title), text: bi(...text) } });
const photo = (n: number): KitBlock => ({ type: "photo", settings: { image: photoSlot("photo", n), alt: bi("صورة من المتجر", "A photo from the store") } });

const BASE: KitSettings = { layout: "story", link: "/products" };
const words = (...more: string[]): readonly string[] => [...KIT_KEYWORDS.about, ...more];

const entry = (id: string, name: T, settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "about", kit: "about", name: bi(...name), make: () => about(), settings: { ...BASE, ...settings }, blocks, keywords,
});

export const ABOUT_ENTRIES: readonly LibraryEntry[] = [
  entry("team-story", ["قصتنا", "Our story"],
    {
      eyebrow: bi("قصتنا", "Our story"), heading: bi("بدأنا بفكرة بسيطة: منتجات جيدة وتفاصيل واضحة.", "We started with a simple idea: good products and clear details."),
      text: bi(
        "نختار كل منتج بعناية، ونعرض تفاصيله كاملة لتعرف ما تطلبه قبل الشراء.\nإن كان لديك سؤال عن أي منتج، تواصل معنا ويسعدنا أن نساعدك.",
        "We choose every product with care and show its full details, so you know what you order.\nIf you have a question about any product, contact us and we will be glad to help.",
      ),
      image: photoSlot("photo", 2), image_alt: bi("صورة من المتجر", "A photo from the store"),
    },
    [], words("story", "our story", "photo", "قصتنا", "قصة", "حكايتنا")),
  entry("team-values", ["قيمنا", "Values"],
    { layout: "values", heading: bi("كيف نعمل", "How we work") },
    [
      item(["مختار", "Chosen"], ["نختار كل منتج بعناية ونعرض تفاصيله كاملة.", "We choose every product with care and show its full details."]),
      item(["واضح", "Clear"], ["الأسعار والمواصفات واضحة على كل منتج.", "Prices and specs are clear on every product."]),
      item(["قريب", "Close"], ["تواصل معنا لأي سؤال، ويسعدنا أن نساعدك.", "Contact us with any question; we are happy to help."]),
    ],
    words("values", "how we work", "manifesto", "قيم", "مبادئ")),
  entry("team-grid", ["وراء كل طلب", "Behind every order"],
    { layout: "cards", eyebrow: bi("الفريق", "The team"), heading: bi("وراء كل طلب", "Behind every order") },
    [
      item(["منتجات مختارة", "Chosen products"], ["نختار ما نعرضه بعناية.", "We pick what we sell with care."]),
      item(["تجهيز الطلبات", "Packing orders"], ["نجهّز كل طلب بنفس الاهتمام.", "We prepare every order with the same care."]),
      item(["خدمة العملاء", "Customer care"], ["نرد على أسئلتك عن المنتجات والطلبات.", "We answer your questions about products and orders."]),
      item(["وصف واضح", "Clear details"], ["نكتب تفاصيل كل منتج بوضوح.", "We write clear details for every product."]),
    ],
    words("team", "cards", "behind the store", "فريق", "الفريق", "كروت")),
  entry("team-founder", ["كلمة من المتجر", "A note from the store"],
    { layout: "quote", quote: bi("نختار كل منتج بعناية، ونجهّز كل طلب بنفس الاهتمام. شكرًا لثقتكم بنا.", "We choose every product with care and prepare every order with the same attention. Thank you for your trust.") },
    [], words("note", "quote", "founder", "message", "كلمة", "رسالة", "اقتباس")),
  entry("team-scenes", ["خلف الكواليس", "Behind the scenes"],
    {
      layout: "scenes", eyebrow: bi("من داخل المتجر", "Inside the store"), heading: bi("جولة خلف الكواليس", "A look behind the scenes"),
      text: bi("لمحة عن تجهيز المنتجات والطلبات.", "A glimpse of how products and orders are prepared."),
      image: photoSlot("photo", 4), image_alt: bi("صورة من المتجر", "A photo from the store"),
    },
    [photo(5), photo(6), photo(7)], words("behind the scenes", "photos", "gallery", "كواليس", "صور", "ورا الكواليس")),
];
