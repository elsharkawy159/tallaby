/**
 * The loyalty category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/loyalty.md`): the two tree designs of
 * `designs/loyalty/` as presets of the `rewards` kit section. Entry ids are
 * the design ids.
 *
 * Tallaby has no points, levels or gift cards, so neither look shows any:
 * the gift look leads to the store's products, the birthday look asks for a
 * birthday through a button (or a form the seller picks) and promises only a
 * greeting. Every text setting's label says it is an example the seller
 * edits to what they really offer.
 */
import { rewards } from "../../sections/rewards";
import { bi } from "../../snippets/i18n";
import type { KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

const LOYALTY_WORDS = ["loyalty", "rewards", "gift", "occasion", "هدية", "هدايا", "مناسبة", "مكافآت"];
const words = (...more: string[]): readonly string[] => [...LOYALTY_WORDS, ...more];

const entry = (id: string, name: [string, string], settings: KitSettings, keywords: readonly string[]): LibraryEntry => ({
  id, category: "loyalty", kit: "rewards", name: bi(...name), make: () => rewards(), settings: { tone: "shelf", ...settings }, keywords,
});

export const LOYALTY_ENTRIES: readonly LibraryEntry[] = [
  entry("rewards-gift", ["دوّر على هدية", "Gift finder"],
    {
      layout: "gift", card_label: bi("أفكار", "Ideas"), card_big: bi("هدايا", "Gifts"), card_line: bi("لكل مناسبة", "For every occasion"),
      eyebrow: bi("الهدايا", "Gifts"), heading: bi("ابحث عن هدية لمن تحب", "Find a gift for someone you love"),
      line: bi("تصفّح منتجاتنا واختر هدية تناسب المناسبة.", "Browse our products and pick a gift for the occasion."),
      button: bi("تصفّح المنتجات", "Browse products"), link: "/products",
    },
    words("gift finder", "gift ideas", "أفكار هدايا")),
  entry("rewards-birthday", ["عيد ميلادك", "Birthday"],
    {
      layout: "birthday", card_label: bi("يوم", "Day"), card_big: bi("١٤", "14"), card_line: bi("مارس", "March"),
      heading: bi("عيد ميلادك قريب؟", "Is your birthday coming up?"),
      line: bi("أرسل لنا تاريخ ميلادك لنرسل إليك تهنئة.", "Send us your birthday and we will send you our wishes."),
      button: bi("أرسل تاريخ ميلادك", "Send your birthday"), link: "/contact",
    },
    words("birthday", "calendar", "عيد ميلاد", "تهنئة")),
];
