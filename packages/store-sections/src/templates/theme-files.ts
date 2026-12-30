/**
 * Which templates are also themes of files (ROADMAP F-148): the same look with
 * shared section files and its own shop pages. Tallaby Classic and
 * the flagships of `FLAGSHIP_FILE_THEMES`; the others wait their turn. Used only while the `theme_files` switch is on.
 */
import type { SiteConfig } from "../config/schema";
import { CLASSIC_KEY } from "./classic";
import { classicThemeConfig } from "./classic/theme";
import { FLAGSHIP_FILE_THEMES, flagshipThemeConfig } from "./flagship-files";

/** `base` (the template's site, with a niche's content or without) as a theme of files, or null for a template that isn't one yet. */
export const themeFilesConfig = (key: string, base: SiteConfig): SiteConfig | null =>
  key === CLASSIC_KEY ? classicThemeConfig(base) : FLAGSHIP_FILE_THEMES.includes(key) ? flagshipThemeConfig(key, base) : null;
