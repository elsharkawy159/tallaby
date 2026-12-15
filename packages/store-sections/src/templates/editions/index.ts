/**
 * The niche editions (ROADMAP F-90): the registered packs and how to find
 * them. One pack per niche, one file per pack:
 * `packs/<industry>/<niche>.ts` exports `const <NICHE>: Edition`, and is
 * added to `EDITIONS` below. `editions.test.ts` validates every pack on each
 * of its looks. Code only, shipped with a deploy; a store keeps its own copy
 * of what it installed. No React here.
 */
import { isLiquidConfig } from "../_liquid";
import { CODE_TEMPLATES, getCodeTemplate, isLiquidTemplate } from "../catalog";
import { CLASSIC_KEY } from "../classic";
import { shopNameTargets } from "../kit/theme";
import type { ShopNameSwap } from "../prepare";
import type { TemplateDefinition } from "../types";
import { applyEdition, isEditionReady, packGaps } from "./apply";
import { deadLinks, shortLists } from "./fill";
import { sameIndustry } from "./industry";
import { matchNiche, type MatchNicheInput } from "./match";
import { getNiche, nichesOfIndustry, type Niche } from "./niches";
import { MENS_GROOMING } from "./packs/beauty/mens-grooming";
import { SKINCARE } from "./packs/beauty/skincare";
import { BEDDING_TEXTILES } from "./packs/home/bedding-textiles";
import { DECOR } from "./packs/home/decor";
import { FURNITURE } from "./packs/home/furniture";
import { HOME_ORGANISATION } from "./packs/home/home-organisation";
import { COFFEE_GEAR } from "./packs/kitchen/coffee-gear";
import { COOKWARE } from "./packs/kitchen/cookware";
import { TABLEWARE } from "./packs/kitchen/tableware";
import { BAKERY } from "./packs/food/bakery";
import { FRESH_PRODUCE } from "./packs/food/fresh-produce";
import { MEAT_POULTRY } from "./packs/food/meat-poultry";
import { SPICES_HERBS } from "./packs/food/spices-herbs";
import { LIGHTING_SMART_HOME } from "./packs/electronics/lighting-smart-home";
import { PC_GAMING } from "./packs/electronics/pc-gaming";
import { DRESSES } from "./packs/fashion/dresses";
import { LINGERIE_SLEEPWEAR } from "./packs/fashion/lingerie-sleepwear";
import { MENSWEAR } from "./packs/fashion/menswear";
import { PANTS_JEANS } from "./packs/fashion/pants-jeans";
import { SPORTSWEAR } from "./packs/fashion/sportswear";
import { TSHIRTS } from "./packs/fashion/tshirts";
import { BELTS_WALLETS } from "./packs/jewelry/belts-wallets";
import { FASHION_JEWELRY } from "./packs/jewelry/fashion-jewelry";
import { GLASSES } from "./packs/jewelry/glasses";
import { GOLD_JEWELRY } from "./packs/jewelry/gold-jewelry";
import { HAIR_ACCESSORIES } from "./packs/jewelry/hair-accessories";
import { WATCHES } from "./packs/jewelry/watches";
import { CHARGERS_CABLES } from "./packs/mobile-accessories/chargers-cables";
import { PHONE_CASES } from "./packs/mobile-accessories/phone-cases";
import { HANDBAGS } from "./packs/shoes-bags/handbags";
import { MENS_SHOES } from "./packs/shoes-bags/mens-shoes";
import { SLIPPERS_CLOGS } from "./packs/shoes-bags/slippers-clogs";
import { SNEAKERS } from "./packs/shoes-bags/sneakers";
import { WOMENS_SHOES } from "./packs/shoes-bags/womens-shoes";
import type { Edition } from "./types";

export * from "./types";
export * from "./niches";
export * from "./match";
export { editionForLook } from "./per-look";
export * from "./niche-templates";
export * from "./landing-templates";
export { DERIVED_SLOTS, KIT_DERIVED_SLOTS, lookIndustry, sameIndustry } from "./industry";
export { isKitSlot, KIT_COUNTS, KIT_SLOTS, SHOP_NAME_SLOTS } from "./kit";
export { applyEdition, copyrightLine, editionTemplate, initialOf, isEditionReady, lookJourney, lookSlots, missingSlots, packGaps, primaryHref, type EditionLookSpec, type LookParts } from "./apply";

/**
 * Every pack, in gallery order. To register one:
 *   import { DRESSES } from "./packs/fashion/dresses";
 * and add `DRESSES` here.
 */
export const EDITIONS: readonly Edition[] = [DRESSES, GLASSES, TSHIRTS, LIGHTING_SMART_HOME, PANTS_JEANS, PC_GAMING, FASHION_JEWELRY, WATCHES, CHARGERS_CABLES, SLIPPERS_CLOGS, MENSWEAR, WOMENS_SHOES, HANDBAGS, MENS_SHOES, GOLD_JEWELRY, SNEAKERS, LINGERIE_SLEEPWEAR, SPORTSWEAR, HAIR_ACCESSORIES, BELTS_WALLETS, PHONE_CASES, SKINCARE, MENS_GROOMING, BEDDING_TEXTILES, DECOR, FURNITURE, HOME_ORGANISATION, COOKWARE, TABLEWARE, COFFEE_GEAR, BAKERY, FRESH_PRODUCE, MEAT_POULTRY, SPICES_HERBS];

/** The pack of a niche. */
export function getEdition(nicheId: string | null | undefined): Edition | undefined {
  return nicheId ? EDITIONS.find((edition) => edition.niche === nicheId) : undefined;
}

/** The keys of the templates that take editions, in catalog order. */
export function editionReadyLooks(): string[] {
  return CODE_TEMPLATES.map((template) => template.key).filter(isEditionReady);
}

// ── Industry-wide packs (F-139, `industry.ts`) ──────────────────────────────

/** Per pack object (tests pass their own), per look: may the pack be shown on that industry look. Builds once per pair. */
const INDUSTRY_OFFERS = new WeakMap<Edition, Map<string, boolean>>();

/**
 * What stops a pack that holds every slot of a look from being shown on it:
 * the build fails (a copy, link or list the look's sections do not hold), a
 * link goes nowhere, or its catalog does not fill a list. The on-look checks
 * of `validateEdition`, without the section registry (`fill.ts`).
 */
function builtProblems(edition: Edition, templateKey: string): string[] {
  const template = getCodeTemplate(templateKey);
  if (!template) return [`"${templateKey}" is not a code template`];
  try {
    const built = applyEdition(template, edition);
    // Builds every page.
    const config = built.config();
    const short = shortLists(built, config);
    return [...deadLinks(config).map((link) => `a link goes nowhere: ${link}`), ...short.rows, ...short.lists.map((list) => `its catalog does not fill a list: ${list}`)];
  } catch (error) {
    return [`does not build: ${error instanceof Error ? error.message : String(error)}`];
  }
}

/**
 * True when a pack may be shown and installed on an edition-ready look
 * outside its `looks` (F-139): the look serves a niche of the pack's
 * industry, the pack (after the safe derivations of `industry.ts`) holds
 * every slot the look declares, and the look builds with it with no dead
 * link and every list filled. Cached per pack and look, so a gallery builds
 * each pair once per server process.
 */
export function isIndustryLook(edition: Edition, templateKey: string): boolean {
  if (edition.looks.includes(templateKey) || !isEditionReady(templateKey) || !getNiche(edition.niche) || !sameIndustry(edition.niche, templateKey)) return false;
  let offers = INDUSTRY_OFFERS.get(edition);
  if (!offers) INDUSTRY_OFFERS.set(edition, (offers = new Map()));
  const known = offers.get(templateKey);
  if (known !== undefined) return known;
  const ok = packGaps(edition, templateKey)?.length === 0 && builtProblems(edition, templateKey).length === 0;
  offers.set(templateKey, ok);
  return ok;
}

/** True when the pack may be shown on the look: approved (in `looks`) and edition-ready, or an industry look. */
function packOnLook(edition: Edition, templateKey: string): boolean {
  return edition.looks.includes(templateKey) ? isEditionReady(templateKey) : isIndustryLook(edition, templateKey);
}

/** Every look a pack may be shown on: its approved looks that are edition-ready (best first), then its industry looks in catalog order. */
export function looksOfPack(edition: Edition): string[] {
  return [...edition.looks.filter(isEditionReady), ...editionReadyLooks().filter((look) => isIndustryLook(edition, look))];
}

/** The packs a look may be shown with: those approved on it, then those of its industry, each in gallery order (empty until the look is edition-ready). */
export function editionsForLook(templateKey: string, editions: readonly Edition[] = EDITIONS): Edition[] {
  if (!isEditionReady(templateKey)) return [];
  return [...editions.filter((edition) => edition.looks.includes(templateKey)), ...editions.filter((edition) => isIndustryLook(edition, templateKey))];
}

/** A missing slot's group: `custom.*` and `photos.custom.*` by their key, `photos.<x>`, else the first segment (`nav`, `finder`, `labels`). */
const slotGroup = (slot: string): string => {
  const parts = slot.split(".");
  if (parts[0] === "custom") return slot;
  if (parts[0] === "photos") return parts[1] === "custom" ? parts.slice(0, 3).join(".") : parts.slice(0, 2).join(".");
  return parts[0]!;
};

/** A pack on an industry look it is not offered on yet: what it lacks there. */
export type CrossLookGap = {
  niche: string;
  look: string;
  /** Every slot the look declares that the pack lacks, after the derivations. */
  missing: string[];
  /** `missing` by group (`nav`, `photos.look`, `custom.finder-title`). */
  groups: Record<string, string[]>;
  /** When nothing is missing: why the look is still not offered (`builtProblems`). */
  problems?: string[];
};

/**
 * For the content work of F-139: every pack × edition-ready look of its
 * industry outside its `looks` that is not offered, with what the pack still
 * has to write for it. Builds the pairs it has to; not for request paths.
 */
export function crossLookGaps(editions: readonly Edition[] = EDITIONS): CrossLookGap[] {
  const gaps: CrossLookGap[] = [];
  for (const edition of editions) {
    for (const look of editionReadyLooks()) {
      if (edition.looks.includes(look) || !sameIndustry(edition.niche, look) || isIndustryLook(edition, look)) continue;
      const missing = packGaps(edition, look) ?? [];
      const groups: Record<string, string[]> = {};
      for (const slot of missing) (groups[slotGroup(slot)] ??= []).push(slot);
      const problems = missing.length ? [] : builtProblems(edition, look);
      gaps.push({ niche: edition.niche, look, missing, groups, ...(problems.length && { problems }) });
    }
  }
  return gaps;
}

/** A niche's editions: its pack on each look it may be shown on, approved looks first (best first), then its industry looks. */
export function editionsForNiche(nicheId: string, editions: readonly Edition[] = EDITIONS): { edition: Edition; look: string }[] {
  const edition = editions.find((e) => e.niche === nicheId);
  return edition ? looksOfPack(edition).map((look) => ({ edition, look })) : [];
}

// ── Galleries, previews and installs (plan §4.5) ────────────────────────────
// `editions` is a parameter only so tests can pass packs; callers leave it out.

/**
 * The pack of a niche when it may be shown on a look: the niche exists, the
 * look is edition-ready and the pack is approved on it or the look is one of
 * its industry looks (`isIndustryLook`, F-139). Anything else (an unknown id,
 * a client's made-up value) is undefined, and the caller keeps the look's
 * own content.
 */
export function editionOnLook(templateKey: string, nicheId: unknown, editions: readonly Edition[] = EDITIONS): Edition | undefined {
  if (typeof nicheId !== "string" || !getNiche(nicheId) || !isEditionReady(templateKey)) return undefined;
  const edition = editions.find((e) => e.niche === nicheId);
  return edition && packOnLook(edition, templateKey) ? edition : undefined;
}

/** The look built with a niche's edition, or undefined when `editionOnLook` finds none or the pack cannot be built on it. */
export function templateWithEdition(templateKey: string, nicheId: unknown, editions: readonly Edition[] = EDITIONS): TemplateDefinition | undefined {
  const edition = editionOnLook(templateKey, nicheId, editions);
  const template = edition && getCodeTemplate(templateKey);
  if (!edition || !template) return undefined;
  try {
    return applyEdition(template, edition);
  } catch {
    return undefined;
  }
}

// ── The AI store builder (plan task 7, kit/README.md "AI builder and Liquid themes") ──

/** A Liquid template (a catalog one by its key, any other by its config: tests pass themes they never register). */
const isLiquid = (template: TemplateDefinition): boolean =>
  getCodeTemplate(template.key) === template ? isLiquidTemplate(template.key) : isLiquidConfig(template.config());

/**
 * The Liquid templates the AI store builder offers like a tree template,
 * installed as is with their own content (no pack): Tallaby Classic, a tree
 * until v11 (F-143l, 2026-12-15) and offered as one before. Its content is
 * generic shop wording true for any store, so it needs no pack (a new store's
 * seeding adds a niche's hero through `classic/niche-content.ts`, separately).
 * Every other hand-written Liquid template stays out (it is written for one
 * trade). Never add a template whose demo copy names one trade or shop.
 */
export const BUILDER_AS_IS_TEMPLATES: readonly string[] = [CLASSIC_KEY];

/** Does the builder fill this template only through a niche pack (the v2 shortlist marks those `liquid`)? A Liquid template, except those installed as is. */
export function builderNeedsPack(template: TemplateDefinition): boolean {
  return isLiquid(template) && !BUILDER_AS_IS_TEMPLATES.includes(template.key);
}

/**
 * May the AI store builder offer this template to a store of this niche? A
 * tree template, or one installed as is (`BUILDER_AS_IS_TEMPLATES`): always
 * (the site copy step rewrites a tree's texts). Any other Liquid template:
 * only a theme that takes packs and has this niche's pack on it
 * (`editionOnLook`), since the builder fills a Liquid theme only through the
 * pack (`applyEdition` writes its copy and photos into the bound settings);
 * the other hand-written Liquid templates take no packs and are never offered.
 */
export function builderOffers(template: TemplateDefinition, nicheId: unknown, editions: readonly Edition[] = EDITIONS): boolean {
  return !builderNeedsPack(template) || editionOnLook(template.key, nicheId, editions) !== undefined;
}

/** The templates the builder chooses from before it knows the niche: every tree template, every Liquid theme that takes packs and Tallaby Classic. */
export function builderTemplates(templates: readonly TemplateDefinition[] = CODE_TEMPLATES): TemplateDefinition[] {
  return templates.filter((template) => !builderNeedsPack(template) || isEditionReady(template.key));
}

/**
 * The templates the first AI builder's shortlist offers a store of this niche
 * (ROADMAP F-143m, the rule of the v2 shortlist's `rank`). When the niche's
 * pack is on a template of the pool (`builderTemplates`), only what
 * `builderOffers` allows: a Liquid theme with that pack on it, as before. When
 * it is on none (the niche is unknown, has no pack, or its pack is on no
 * template here), the whole pool: a Liquid theme then has no edition for the
 * niche (`editionOnLook`) and installs with its own demo content, like a
 * gallery install with no edition. Hand-written Liquid templates stay out,
 * except Tallaby Classic (`BUILDER_AS_IS_TEMPLATES`), offered as before v11.
 */
export function builderChoices(templates: readonly TemplateDefinition[], nicheId: unknown, editions: readonly Edition[] = EDITIONS): TemplateDefinition[] {
  const pool = builderTemplates(templates);
  const packOnPool = pool.some((template) => editionOnLook(template.key, nicheId, editions) !== undefined);
  return packOnPool ? pool.filter((template) => builderOffers(template, nicheId, editions)) : pool;
}

/**
 * A Liquid theme's shop name swap for an install (`prepareTemplateForStore`
 * `shopName`): the demo shop name its copy may carry and the settings it binds
 * to a slot that names the shop (`shopNameTargets`), the only ones the swap
 * touches. With a niche whose pack is on the theme the name is the pack's demo
 * shop as built for that look, else the theme's own. Undefined for a tree
 * template, a hand-written Liquid template and a theme that binds no such
 * slot: they keep their copy as it is. `editions` and `templateOf` are
 * parameters only so tests can pass a pack and a theme they never register.
 */
export function themeShopName(
  templateKey: string,
  nicheId?: string | null,
  editions: readonly Edition[] = EDITIONS,
  templateOf: (key: string) => TemplateDefinition | undefined = getCodeTemplate,
): ShopNameSwap | undefined {
  const template = templateOf(templateKey);
  if (!template || !isLiquid(template) || !isEditionReady(templateKey)) return undefined;
  const targets = shopNameTargets(templateKey);
  if (!targets.length) return undefined;
  const edition = nicheId ? editionOnLook(templateKey, nicheId, editions) : undefined;
  if (!edition) return { demo: template.demo.store.name, targets };
  try {
    return { demo: applyEdition(template, edition).demo.store.name, targets };
  } catch {
    // A pack that does not build on the theme is never installed on it (`codeTemplateConfig` is null).
    return undefined;
  }
}

/** A niche as a gallery chip or filter option. */
export type NicheOption = { id: string; name: { ar: string; en: string } };

const option = (niche: Niche): NicheOption => ({ id: niche.id, name: niche.name });

/** The editions a template card offers: those approved on it, then its industry ones (F-139), each in gallery order (empty for a look with none). */
export function editionOptions(templateKey: string, editions: readonly Edition[] = EDITIONS): NicheOption[] {
  return editionsForLook(templateKey, editions).flatMap((edition) => {
    const niche = getNiche(edition.niche);
    return niche ? [option(niche)] : [];
  });
}

/**
 * The niches a gallery offers under an industry: those with a pack on at
 * least one edition-ready look, so a niche filter never leads to a list
 * without that niche. In the niche list's order.
 */
export function offeredNiches(industryId: string | null | undefined, editions: readonly Edition[] = EDITIONS): NicheOption[] {
  if (!industryId) return [];
  const ready = new Set(editions.filter((edition) => looksOfPack(edition).length > 0).map((edition) => edition.niche));
  return nichesOfIndustry(industryId)
    .filter((niche) => ready.has(niche.id))
    .map(option);
}

/** The store's own niche (`matchNiche`) when the gallery offers it, else null ("All"). */
export function defaultNiche(store: MatchNicheInput, offered: readonly NicheOption[]): string | null {
  if (!offered.length) return null;
  const match = matchNiche(store);
  return match && offered.some((niche) => niche.id === match.nicheId) ? match.nicheId : null;
}

/**
 * A gallery list with a niche chosen: the looks that have its edition first,
 * its approved looks first (best first, the pack's order), then its industry
 * looks (F-139), then the others as they were.
 */
export function nicheFirst<T extends { key: string }>(templates: readonly T[], nicheId: string | null | undefined, editions: readonly Edition[] = EDITIONS): T[] {
  const edition = nicheId ? editions.find((e) => e.niche === nicheId) : undefined;
  const looks = edition ? looksOfPack(edition) : [];
  if (!looks.length) return [...templates];
  const lead = looks.flatMap((look) => templates.filter((template) => template.key === look));
  return [...lead, ...templates.filter((template) => !looks.includes(template.key))];
}
