/**
 * The flagship themes (ROADMAP F-179), with the niche each is for and the
 * weaker theme it replaces when it is released. Built, not released: none is
 * in `CODE_TEMPLATES` until its pictures are uploaded. No React here.
 */
import type { Localized } from "../core/types";
import { L } from "../designs/_kit";
import { ALEEF } from "./aleef";
import { BAKKAL } from "./bakkal";
import { BALSAM } from "./balsam";
import { DABDOUB } from "./dabdoub";
import { DUKKAN } from "./dukkan";
import { FARFASHA } from "./farfasha";
import { FUNDOQ } from "./fundoq";
import { GHAFWA } from "./ghafwa";
import { GHURFA } from "./ghurfa";
import { HADIYYA } from "./hadiyya";
import { HALABA } from "./halaba";
import { HAMRA } from "./hamra";
import { HAQL } from "./haql";
import { HAYTA } from "./hayta";
import { JADILA } from "./jadila";
import { KHALLAT } from "./khallat";
import { KHIZANA } from "./khizana";
import { KURRASA } from "./kurrasa";
import { LAMAA } from "./lamaa";
import { MASHRABIYA } from "./mashrabiya";
import { MAZAG } from "./mazag";
import { MINAA } from "./minaa";
import { MISK } from "./misk";
import { MOTOR } from "./motor";
import { MUKHAYYAM } from "./mukhayyam";
import { NABDA } from "./nabda";
import { NAKHLA } from "./nakhla";
import { RAFF } from "./raff";
import { RASHFA } from "./rashfa";
import { SAFRA } from "./safra";
import { SHABAKA } from "./shabaka";
import { SHARBAT } from "./sharbat";
import { SHOALA } from "./shoala";
import { SIKKA } from "./sikka";
import { SOUF } from "./souf";
import { SUKKAR } from "./sukkar";
import { TAAQA } from "./taaqa";
import type { TemplateDefinition } from "./types";
import { ZIRR } from "./zirr";

export type FlagshipTheme = {
  theme: TemplateDefinition;
  /** A `NICHES` id, or the id `newNiche` gets there at the release. */
  niche: string;
  newNiche?: { industry: string; name: Localized };
  /** The `CODE_TEMPLATES` key that leaves the gallery when this one enters it. */
  replaces?: string;
};

export const FLAGSHIP_THEMES: readonly FlagshipTheme[] = [
  { theme: SHOALA, niche: "fast-food", replaces: "sizzle" },
  { theme: RASHFA, niche: "juices-drinks", newNiche: { industry: "food", name: L("عصائر ومشروبات", "Juices & drinks") } },
  { theme: MAZAG, niche: "coffee-beans", replaces: "bunn" },
  { theme: BAKKAL, niche: "grocery", replaces: "souq" },
  { theme: BALSAM, niche: "pharmacy-care", replaces: "ward" },
  { theme: TAAQA, niche: "vitamins-supplements", replaces: "nada" },
  { theme: SUKKAR, niche: "chocolate-cakes", replaces: "roast" },
  { theme: ALEEF, niche: "pet-food", replaces: "grocery-warm" },
  { theme: SIKKA, niche: "car-accessories", replaces: "garage" },
  { theme: DUKKAN, niche: "general-market", newNiche: { industry: "home", name: L("متجر عام", "General store") } },
  { theme: KHIZANA, niche: "dresses", replaces: "fashion-luxe" },
  { theme: FARFASHA, niche: "toys", replaces: "farha" },
  { theme: SHARBAT, niche: "oriental-sweets", replaces: "halawa" },
  { theme: SHABAKA, niche: "mobiles", replaces: "techhub" },
  { theme: MISK, niche: "perfumes", replaces: "perfumes-bold" },
  { theme: NABDA, niche: "sneakers", replaces: "sports-bold" },
  { theme: SAFRA, niche: "backpacks-travel", replaces: "safar" },
  { theme: LAMAA, niche: "fashion-jewelry", replaces: "zahra" },
  { theme: HAMRA, niche: "makeup", replaces: "beauty-bold" },
  { theme: GHURFA, niche: "furniture", replaces: "furniture-luxe" },
  { theme: RAFF, niche: "books", replaces: "hekaya" },
  { theme: NAKHLA, niche: "dates-nuts", replaces: "grocery-luxe" },
  { theme: ZIRR, niche: "menswear", replaces: "zay" },
  { theme: GHAFWA, niche: "baby-essentials", replaces: "bambino" },
  { theme: HALABA, niche: "gym-fitness", replaces: "core" },
  { theme: HAYTA, niche: "tshirts", replaces: "streetwear" },
  { theme: KHALLAT, niche: "kitchen-appliances", replaces: "beity" },
  { theme: HADIYYA, niche: "handmade-gifts", replaces: "gifts-warm" },
  { theme: MUKHAYYAM, niche: "outdoor-camping", replaces: "basecamp" },
  { theme: MOTOR, niche: "motorcycle", replaces: "moto" },
  { theme: KURRASA, niche: "school-supplies", replaces: "kids-bold" },
  { theme: JADILA, niche: "haircare", replaces: "botanica" },
  { theme: HAQL, niche: "farm-supplies", newNiche: { industry: "business", name: L("مستلزمات زراعية", "Farm supplies") } },
  { theme: MINAA, niche: "machinery-safety", newNiche: { industry: "business", name: L("معدات وسلامة مهنية", "Machinery and safety") } },
  { theme: FUNDOQ, niche: "hotel-restaurant-supplies", newNiche: { industry: "business", name: L("مستلزمات مطاعم وفنادق", "Restaurant and hotel supplies") } },
  { theme: DABDOUB, niche: "kidswear", replaces: "fashion-warm" },
  { theme: MASHRABIYA, niche: "modest-wear", replaces: "sitara" },
  { theme: SOUF, niche: "crochet-embroidery", replaces: "tawla" },
];
