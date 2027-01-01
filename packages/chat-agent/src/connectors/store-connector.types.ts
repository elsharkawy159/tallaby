/**
 * What the chat may read of one store: a store on Tallaby, or an outside website.
 * Every method answers for the connector's own store only, whatever ids it gets.
 * Nothing here holds a cost price, a stock count or another shopper's data.
 */

/** One wanted thing in every spelling that counts as it: ["جزمه", "حذاء", "shoes"]. */
export type SearchGroup = string[];

export type ProductQuery = {
  /** Empty: what the store shows first. */
  groups: SearchGroup[];
  /** "Anything but candles": what the title and category must not say. */
  exclude?: SearchGroup[];
  maxPrice?: number;
  sort?: "cheapest" | "dearest";
  limit: number;
};

/** `available` and `price` are null when the store doesn't say them of one option. */
export type ProductOption = { name: string; available: boolean | null; price: number | null };

export type ProductFact = {
  id: string;
  title: string;
  /** Null: not confirmed just now, so nobody is told one. */
  price: number | null;
  /** Options cost different amounts, and `price` is the lowest. */
  priceFrom?: boolean;
  /** The price before the discount, only when it is higher. */
  listPrice: number | null;
  currency: string;
  /** The price is from the seller's own file of this day (YYYY-MM-DD), not from the page now. */
  pricedOn?: string;
  /** Null: the store doesn't say. */
  available: boolean | null;
  preorder: boolean;
  options: ProductOption[];
  /** The first photo as the store saved it: a storage path or a full address. */
  image: string | null;
  /** The product's page: on Tallaby a path without the language, outside a full https address. */
  path: string;
  /** The seller's own description, as plain text. */
  summary: string;
};

export type DeliveryArea = { name: string; price: number; daysMin: number | null; daysMax: number | null; freeOver: number | null };

export type DeliveryFact = {
  currency: string;
  /** The place the shopper named, or null. */
  place: string | null;
  /** The named place's delivery; null when the store doesn't deliver there or no place was named. */
  area: DeliveryArea | null;
  /** With no place named: the store's areas. Empty when the fee is set per governorate. */
  areas: DeliveryArea[];
  /** The cart can change the fee (delivery rules), so checkout has the last word. */
  estimate: boolean;
};

export type PaymentMethod = "cash_on_delivery" | "card" | "instapay" | "vodafone_cash" | "e_cash" | "we_pay" | "orange_cash" | "bank_transfer";

export type StoreInfo = {
  name: string;
  about: string | null;
  currency: string;
  returnPolicy: string | null;
  shippingPolicy: string | null;
  payment: { methods: PaymentMethod[]; cashMaxOrder: number | null; depositRequired: boolean };
  hasWhatsapp: boolean;
  /** Returns, delivery and payment are only in what `knowledge` gives. */
  rulesInAnswers?: boolean;
};

export type StoreConnector = {
  /** Live price and stock, best match first. */
  findProducts(query: ProductQuery): Promise<ProductFact[]>;
  /** Read again, live. Ids that aren't this store's shown products are left out. */
  productsByIds(ids: readonly string[]): Promise<ProductFact[]>;
  info(): Promise<StoreInfo>;
  /** Delivery for the place named in the shopper's words, if any. Null when the seller keeps delivery out of the chat. */
  delivery(text: string): Promise<DeliveryFact | null>;
  /** The seller's own answers, the ones that fit the message first, within a fixed size. */
  knowledge(text: string): Promise<{ id: string; question: string; answer: string }[]>;
};
