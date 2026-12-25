import { describe, expect, it } from "vitest";
import { SITE_SETTINGS_SECTIONS, siteSettingsSection } from "./site-settings.lib";

describe("siteSettingsSection", () => {
  it("reads ?section= and starts at the store details", () => {
    for (const section of SITE_SETTINGS_SECTIONS) expect(siteSettingsSection(section)).toBe(section);
    for (const value of [null, undefined, "", "nope"]) expect(siteSettingsSection(value)).toBe("details");
  });
});
