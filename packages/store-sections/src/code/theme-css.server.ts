/**
 * `assets/theme.css` with the theme's settings in it (theme files, F-148):
 * `{{ settings.<id> }}`, `{% if %}` and the other tags without data, so one
 * setting can change every page. Server only (the Liquid engine). What comes out
 * is ordinary CSS that `scopeCss` cleans, whatever a setting holds.
 */
import { MAX_THEME_CSS_BYTES, type ThemeFiles } from "../config/theme-files";
import type { CodeIssue } from "./code-issues";
import type { LiquidScope } from "./liquid-objects";
import { checkLiquidSource, renderLiquid } from "./liquid.server";
import { checkCss } from "./scope-css";
import { designSettings, readThemeSettings, type SettingsDesign } from "./theme-settings";

type CssTheme = Pick<ThemeFiles, "css" | "settings">;

const hasLiquid = (css: string) => css.includes("{{") || css.includes("{%");
/** Liquid writes values for HTML; in a stylesheet they are plain text. */
const plainText = (css: string) => css.replace(/&#39;/g, "'").replace(/&#34;|&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Fonts are left out: they differ by language, and `var(--sf-font-heading)` and `var(--sf-font-body)` follow it. */
function cssSettings(theme: CssTheme, designSystem: SettingsDesign | undefined): Record<string, unknown> {
  const { font_heading: _h, font_body: _b, font_arabic: _a, ...design } = designSettings(designSystem, "ar");
  return { ...readThemeSettings(theme.settings).values, ...design };
}

function render(theme: CssTheme, designSystem: SettingsDesign | undefined): { css: string; error?: string } {
  if (!hasLiquid(theme.css)) return { css: theme.css };
  const scope = { settings: cssSettings(theme, designSystem) } as unknown as LiquidScope;
  const run = () => renderLiquid(theme.css, scope, { locale: "ar", currency: "EGP" });
  let result = run();
  // The time limit is wall-clock: on a busy server a good stylesheet can pass it once, and the whole store would lose its look.
  if (result.error?.code === "time_limit") result = run();
  const { html, error, elements } = result;
  if (error) return { css: "", error: error.message };
  if (elements) return { css: "", error: "store_element doesn't work in theme.css." };
  return { css: plainText(html) };
}

/** The stylesheet for a page; empty when its Liquid fails. */
export const renderThemeCss = (theme: CssTheme, designSystem?: SettingsDesign): string => render(theme, designSystem).css;

/** What is wrong with the stylesheet: its Liquid first, then the CSS it writes with the theme's current settings. */
export function checkThemeCss(theme: CssTheme): CodeIssue[] {
  if (hasLiquid(theme.css)) {
    const issues = checkLiquidSource(theme.css);
    if (issues.length) return issues;
  }
  const { css, error } = render(theme, undefined);
  if (error) return [{ code: "css_invalid", message: error }];
  return checkCss(css, MAX_THEME_CSS_BYTES).map((issue) => ({ code: "css_invalid", ...issue }));
}
