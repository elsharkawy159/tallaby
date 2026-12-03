import type { IndustryCode } from "@/lib/marketing/template-filters.lib";

/** Each industry's collection page: /collections/<id>. Permanent once live. */
export const INDUSTRY_COLLECTIONS: Record<IndustryCode, string> = {
  fa: "fashion",
  el: "electronics",
  be: "beauty",
  ho: "home",
  fo: "food",
  jw: "jewelry",
  ki: "kids",
  sp: "sports",
  au: "cars",
  ac: "phone-accessories",
  ge: "more",
};
