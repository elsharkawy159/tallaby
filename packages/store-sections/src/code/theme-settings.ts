/**
 * A theme's own settings (`config/settings_schema.json`, theme files F-148):
 * groups of the setting types a section has, whose values every file reads as
 * Liquid's `settings.<id>`. Pure and browser-safe.
 */
import type { ThemeFiles } from "../config/theme-files";
import type { CodeIssue } from "./code-issues";
import { normalizeSettings, parseSectionSchema, type SectionSchema, type SettingDef } from "./section-schema";

/** What Liquid's `settings` already holds: the store's design system. A theme setting can't take its place. */
export const DESIGN_SETTING_IDS = ["colors", "font_heading", "font_body", "font_arabic", "border_radius", "container_max_width", "section_padding_y"] as const;

export type ThemeSettingGroup = { name: SectionSchema["name"]; settings: SettingDef[] };

/** The groups that are valid, and what is wrong with the rest. */
export function themeSettingGroups(schema: ThemeFiles["settings"]["schema"]): { groups: ThemeSettingGroup[]; issues: CodeIssue[] } {
  const groups: ThemeSettingGroup[] = [];
  const issues: CodeIssue[] = [];
  const seen = new Set<string>(DESIGN_SETTING_IDS);
  for (const { name, settings } of schema) {
    const parsed = parseSectionSchema({ name, settings });
    issues.push(...parsed.issues);
    if (parsed.issues.length) continue;
    for (const { id } of parsed.schema.settings) {
      if (id && seen.has(id)) {
        const detail = `"${id}" is used by another theme setting`;
        issues.push({ code: "schema_invalid", message: `schema: ${detail}`, params: { detail } });
      }
      if (id) seen.add(id);
    }
    groups.push({ name: parsed.schema.name, settings: parsed.schema.settings });
  }
  return { groups, issues };
}

/** Every setting of a theme with its cleaned value. */
export function readThemeSettings(settings: ThemeFiles["settings"]): { defs: SettingDef[]; values: Record<string, unknown> } {
  const defs = themeSettingGroups(settings.schema).groups.flatMap((group) => group.settings);
  return { defs, values: normalizeSettings(defs, settings.values) };
}

/** A store's design system, or any object that looks like one (the editor's draft). */
export type SettingsDesign = { colors?: Record<string, unknown>; typography?: Record<string, unknown>; spacing?: Record<string, unknown> } | null;

/** Plain string and number values only, for Liquid's `settings` (the design system). */
function plainValues(source: Record<string, unknown> | undefined): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(source ?? {})) {
    if (typeof value === "string" || (typeof value === "number" && Number.isFinite(value))) out[key] = value;
  }
  return out;
}

export function designSettings(ds: SettingsDesign | undefined, locale: string): Record<string, unknown> {
  const typography = plainValues(ds?.typography);
  const spacing = plainValues(ds?.spacing);
  // English pages: the English fonts when the seller set them (owner, 2026-11-28).
  const en = locale === "en";
  return {
    colors: plainValues(ds?.colors),
    font_heading: (en ? typography.headingFontEn : undefined) ?? typography.headingFont ?? "",
    font_body: (en ? typography.bodyFontEn : undefined) ?? typography.bodyFont ?? "",
    font_arabic: typography.arabicFont ?? "",
    border_radius: spacing.borderRadius ?? null,
    container_max_width: spacing.containerMaxWidth ?? null,
    section_padding_y: spacing.sectionPaddingY ?? null,
  };
}
