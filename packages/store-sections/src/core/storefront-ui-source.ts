/**
 * The built-in storefront words this package prints itself, in English, by
 * the key a store language's `uiText` uses (ROADMAP.md F-144a): `section.<key>`
 * for `SECTION_COPY` (`sectionText`) and `liquid.<key>` for Liquid's `t` words
 * (`STOREFRONT_STRINGS`). The shared storefront UI words job translates these
 * once per language; a word with no translation stays as today.
 */
import { STOREFRONT_STRINGS } from "../code/liquid-filters";
import { SECTION_COPY } from "./copy";

function buildSource(): Readonly<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(SECTION_COPY)) out[`section.${key}`] = value.en;
  for (const [key, value] of Object.entries(STOREFRONT_STRINGS)) out[`liquid.${key}`] = value.en;
  return Object.freeze(out);
}

export const STOREFRONT_UI_SOURCE: Readonly<Record<string, string>> = buildSource();
