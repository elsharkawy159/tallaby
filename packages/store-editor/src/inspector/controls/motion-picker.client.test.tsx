import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ANIMATION_DEFAULTS, SHELL_ANIMATIONS, SHELL_SCROLL_EFFECTS } from "@workspace/store-sections/render";
import { MotionPicker } from "./motion-picker.client";

describe("MotionPicker (F-191)", () => {
  it("shows the current choice, named by its label", () => {
    const html = renderToString(
      <MotionPicker label="Animation" value="fade" onChange={() => {}} options={[{ value: "none", label: "None" }, { value: "fade", label: "Fade in" }]} />,
    );
    expect(html).toContain("Fade in");
    expect(html).not.toContain(">None<");
    expect(html).toMatch(/aria-labelledby="(\S+)-label \1-value"/);
  });

  it("has a moving preview for every motion", () => {
    const css = readFileSync(new URL("../../editor-chrome.css", import.meta.url), "utf8");
    const still = new Set(["none", "inherit"]);
    for (const motion of new Set([...SHELL_ANIMATIONS, ...ANIMATION_DEFAULTS, ...SHELL_SCROLL_EFFECTS])) {
      if (!still.has(motion)) expect(css, motion).toMatch(new RegExp(`\\[data-motion="${motion}"\\][^{]*\\{ animation-name`));
    }
  });
});
