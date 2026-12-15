/**
 * The cart category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/cart.md`): two of the four tree designs of
 * `designs/cart/` as presets of one kit section, `cart`. Entry ids are the
 * design ids.
 *
 * Both draw only the store's own products and categories; no preset reads the
 * cart, states a delivery price or threshold, or offers a discount. Dropped:
 * `cart-free-delivery` (a typed free-delivery threshold, a promise not every
 * store makes, with a bar that can't know the cart total) and `cart-coupon`
 * (a typed discount and code: an offer).
 */
import { cart } from "../../sections/cart";
import { bi } from "../../snippets/i18n";
import type { KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

type T = [string, string];
const CART_WORDS = ["cart", "shopping cart", "basket", "سلة", "السلة", "سلة المشتريات"];
const words = (...more: string[]): readonly string[] => [...CART_WORDS, ...more];

const entry = (id: string, name: T, settings: KitSettings, keywords: readonly string[]): LibraryEntry => ({
  id, category: "cart", kit: "cart", name: bi(...name), make: () => cart(), settings: { tone: "page", link: "/products", ...settings }, keywords,
});

export const CART_ENTRIES: readonly LibraryEntry[] = [
  entry("cart-extras", ["كمّل طلبك", "Complete your order"],
    {
      layout: "extras", heading: bi("يناسبه أيضًا", "Goes well with it"), line: bi("إضافات صغيرة لطلبك", "Small extras for your order"),
      button: bi("عرض الكل", "View all"), link: "/products?sort=popularity", items: { source: "best-sellers", limit: 4 },
    },
    words("order extras", "add-ons", "upsell", "cross-sell", "إضافات", "كمل طلبك", "يناسبه")),
  entry("cart-empty", ["السلة فاضية", "Empty cart"],
    {
      layout: "empty", tone: "page", heading: bi("سلتك فارغة", "Your cart is empty"),
      line: bi("تصفّح المنتجات وأضف ما يعجبك.", "Browse the products and add what you like."),
      button: bi("ابدأ التسوق", "Start shopping"), categories: { source: "top", limit: 6 },
    },
    words("empty cart", "empty state", "start shopping", "السلة فاضية", "سلة فارغة", "ابدأ التسوق")),
];
