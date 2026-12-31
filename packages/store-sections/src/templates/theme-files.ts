/**
 * Every template as a theme of files (ROADMAP F-148): the same look with
 * shared section files and its own shop pages. Used only while the
 * `theme_files` switch is on. A new theme's look is compared first:
 * `scripts/compare-code.mjs --theme-pages <key>`.
 */
import type { SiteConfig } from "../config/schema";
import { CLASSIC_KEY } from "./classic";
import { classicThemeConfig } from "./classic/theme";
import { flagshipThemeConfig } from "./flagship-files";

/** `base` (the template's site, with a niche's content or without) as a theme of files. Throws for a site it can't convert. */
export const themeFilesConfig = (key: string, base: SiteConfig): SiteConfig => (key === CLASSIC_KEY ? classicThemeConfig(base) : flagshipThemeConfig(key, base));
