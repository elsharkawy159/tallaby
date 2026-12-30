import { describe, expect, it } from "vitest";
import { applyThemeChange, themeFilesSchema } from "./theme-files";
import { DEFAULT_THEME_LAYOUT, LAYOUT_MARKERS, LAYOUT_SLOTS, layoutParts, layoutSection, layoutSlotSource } from "./theme-layout";

const [header, content, footer] = LAYOUT_MARKERS;

describe("layout/theme.liquid", () => {
  it("draws nothing of its own by default", () => {
    for (const slot of LAYOUT_SLOTS) {
      expect(layoutSection({ layout: DEFAULT_THEME_LAYOUT }, slot)).toBeNull();
      expect(layoutSection({}, slot)).toBeNull();
    }
  });

  it("draws what is around each marker, in its place", () => {
    const layout = `<p>a</p>${header}<p>b</p>${content}<p>c</p>${footer}<p>d</p>`;
    expect(LAYOUT_SLOTS.map((slot) => layoutSlotSource(layout, slot))).toEqual(["<p>a</p>", "<p>b</p>", "<p>c</p>", "<p>d</p>"]);
    expect(layoutSection({ layout }, 2)?.componentTree?.[0]?.children[0]?.props.source).toBe("<p>c</p>");
  });

  it("needs each marker once and in order", () => {
    for (const bad of ["", `${header}${content}`, `${content}${header}${footer}`, `${header}${content}${content}${footer}`]) {
      expect(layoutParts(bad).issue?.code).toBe("layout_markers");
      expect(layoutSlotSource(bad, 0)).toBe("");
    }
    expect(layoutParts(`{%- sections "header-group" -%}{{content_for_layout}}{% sections 'footer-group' %}`).parts).toHaveLength(4);
  });

  it("keeps a part's lines, so a problem in it has its own place", () => {
    const { parts } = layoutParts(`a\n${header}\n${content}\n  bad\n${footer}`);
    expect(parts![2]!.split("\n")[3]).toBe("  bad");
  });

  it("stays when another file changes", () => {
    const theme = themeFilesSchema.parse({ version: 1, layout: DEFAULT_THEME_LAYOUT });
    expect(applyThemeChange(theme, { css: "a{}" }).layout).toBe(DEFAULT_THEME_LAYOUT);
    expect(applyThemeChange(themeFilesSchema.parse({ version: 1 }), { css: "" })).not.toHaveProperty("layout");
  });
});
