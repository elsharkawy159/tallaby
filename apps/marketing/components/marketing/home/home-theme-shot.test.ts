import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HOME_SHOT_THEMES, themeShotPath } from "./home-theme-shot";

describe("home page theme screenshots", () => {
  const files = [...HOME_SHOT_THEMES.steps, HOME_SHOT_THEMES.ai].flatMap((theme) => ["ar", "en"].map((locale) => themeShotPath(theme, locale)));
  const large = ["ar", "en"].map((locale) => themeShotPath(HOME_SHOT_THEMES.editor, locale, true));

  it.each([...files, ...large])("%s exists", (file) => {
    expect(existsSync(path.join(process.cwd(), "public", file.split("?")[0]!))).toBe(true);
  });
});
