/**
 * The statistics category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/statistics.md`): seven tree designs of
 * `designs/statistics/` as presets of the `stats` kit section. Entry ids are
 * the design ids.
 *
 * Figures are the seller's own numbers. Following `template-copywriter` (no
 * order, customer or review counts, ratings or years in business on a store
 * that may go live unedited), the demo figures are plain facts of any online
 * store: ordering any time, the steps of the checkout, prices on every
 * product. Each figure's setting says "your store's real number". The
 * trees' rating breakdown, service percentages and history timeline are
 * dropped as entries (their layouts stay in the kit for real figures).
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { stats } from "../../sections/stats";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

/** [value, label], Arabic then English. */
const FIGURES: readonly { value: [string, string]; label: [string, string] }[] = [
  { value: ["٢٤/٧", "24/7"], label: ["تسوّق من الموقع في أي وقت", "Shop online any time"] },
  { value: ["٣", "3"], label: ["خطوات لإتمام الطلب", "Steps to place an order"] },
  { value: ["١", "1"], label: ["سلة واحدة لكل ما تختاره", "One cart for all your picks"] },
  { value: ["١٠٠٪", "100%"], label: ["أسعار واضحة على كل منتج", "Clear prices on every product"] },
];

const figure = (i: number): KitBlock => {
  const f = FIGURES[i]!;
  return { type: "stat", settings: { value: bi(...f.value), label: bi(...f.label) } };
};
const figures = (n = 4): KitBlock[] => Array.from({ length: n }, (_, i) => figure(i));

const BASE: KitSettings = { layout: "tiles", columns: 4, tone: "page", align: "start", count_up: false };

const STAT_WORDS = ["stats", "statistics", "numbers", "figures", "counters", "أرقام", "إحصائيات", "بالأرقام"];
const words = (...more: string[]): readonly string[] => [...STAT_WORDS, ...more];

const entry = (id: string, name: [string, string], settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "statistics", kit: "stats", name: bi(...name), make: () => stats(), settings: { ...BASE, ...settings }, blocks, keywords,
});

export const STATISTICS_ENTRIES: readonly LibraryEntry[] = [
  entry("stats-classic", ["أرقام كلاسيك", "Classic stats"],
    {},
    figures(), words("classic", "tiles", "كلاسيك", "مربعات")),
  entry("stats-big-numbers", ["أرقام كبيرة", "Big numbers"],
    { layout: "panel", columns: 4, heading: bi("التسوّق عندنا", "Shopping with us") },
    figures(), words("big", "panel", "كبيرة", "لوحة")),
  entry("stats-photo", ["أرقام وصورة", "Stats with photo"],
    { layout: "photo", eyebrow: bi("بالأرقام", "In numbers"), heading: bi("تسوّق بسهولة", "Easy shopping"), image: photoSlot("photo", 0), image_alt: bi("منتجات المتجر", "Store products") },
    figures(), words("photo", "about", "صورة", "من نحن")),
  entry("stats-strip", ["شريط أرقام", "Number strip"],
    { layout: "strip" },
    figures(), words("strip", "trust", "under hero", "شريط", "ثقة")),
  entry("stats-ruled", ["شبكة أرقام", "Ruled grid"],
    { layout: "split", eyebrow: bi("بالأرقام", "In numbers"), heading: bi("طلب سهل وواضح", "Simple, clear ordering") },
    figures(), words("ruled", "grid", "about", "شبكة")),
  entry("stats-band", ["شريط بلون المتجر", "Number band"],
    { layout: "band", tone: "brand", align: "center", count_up: true },
    figures(), words("band", "bold", "count up", "شريط", "عداد")),
  entry("stats-sentence", ["جملة بأرقام", "Number sentence"],
    { layout: "sentence", align: "center", sentence_end: bi("خطوات.", "steps.") },
    [
      { type: "stat", settings: { label: bi("تسوّق من الموقع", "Shop online"), value: bi("٢٤/٧", "24/7") } },
      { type: "stat", settings: { label: bi("وأكمل طلبك في", "and order in"), value: bi("٣", "3") } },
    ],
    words("sentence", "story", "editorial", "جملة")),
];
