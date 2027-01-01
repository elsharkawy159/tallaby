import { contrastRatio } from "@workspace/store-sections/palette";
import { describe, expect, it } from "vitest";
import { chatColors, chatTokens } from "./look.lib";

describe("the chat's look", () => {
  it("has text that can be read on every colour", () => {
    const steps = ["00", "33", "66", "80", "99", "cc", "ff"];
    for (const r of steps) for (const g of steps) for (const b of steps) {
      const color = `#${r}${g}${b}`;
      expect(contrastRatio(chatColors(color).ink, color), color).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the storefront's ink where it is clear", () => {
    expect(chatColors("#145163").ink).toBe("#ffffff");
    expect(chatColors("#f5d90a").ink).toBe("#10242b");
  });

  it("follows the store page without a theme, and can be read in light and dark", () => {
    expect(chatTokens(null)["--s-surface"]).toBe("var(--sf-paper)");
    for (const theme of ["light", "dark"] as const) {
      const tokens = chatTokens(theme);
      for (const text of ["--s-ink", "--s-muted"] as const) expect(contrastRatio(tokens[text]!, tokens["--s-surface"]!), `${theme} ${text}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
