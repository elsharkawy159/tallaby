import { describe, expect, it } from "vitest";
import { localePath, withoutLocale } from "./routing";

describe("the language switch", () => {
  it.each([
    ["/en", "/", "/en"],
    ["/", "/", "/en"],
    ["/en/jobs/x", "/jobs/x", "/en/jobs/x"],
    ["/jobs/english-teacher", "/jobs/english-teacher", "/en/jobs/english-teacher"],
    ["/enter", "/enter", "/en/enter"],
  ])("%s", (path, arabic, english) => {
    expect([localePath(withoutLocale(path), "ar"), localePath(withoutLocale(path), "en")]).toEqual([arabic, english]);
  });
});
