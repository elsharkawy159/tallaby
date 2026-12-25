/** The parts of the Website settings tab, in `?section=`. */
export const SITE_SETTINGS_SECTIONS = ["details", "brand", "social", "seo"] as const;
export type SiteSettingsSection = (typeof SITE_SETTINGS_SECTIONS)[number];

export function siteSettingsSection(value: string | null | undefined): SiteSettingsSection {
  return SITE_SETTINGS_SECTIONS.find((section) => section === value) ?? "details";
}
