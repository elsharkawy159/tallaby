import { describe, expect, it } from "vitest";
import type { ServiceContent } from "@workspace/lib/freelancers";
import { changedParts, isNewAccount } from "./freelancers.lib";

const live: ServiceContent = { title: "Meta ads", category: "media_buying", description: "I run ads.", coverPath: "a.png", galleryPaths: ["b.png"], faqs: [] };

describe("changedParts", () => {
  it("names only what an edit changed", () => {
    expect(changedParts(live, { ...live, title: "TikTok ads", coverPath: "c.png" })).toEqual(["title", "pictures"]);
    expect(changedParts(live, { ...live, category: "design", description: "More.", galleryPaths: [] })).toEqual(["category", "description", "pictures"]);
    expect(changedParts(live, { ...live, faqs: [{ q: "How long?", a: "A week" }] })).toEqual(["questions"]);
    expect(changedParts(live, { ...live })).toEqual([]);
  });

  it("a new service has nothing to compare", () => {
    expect(changedParts(null, live)).toEqual([]);
  });
});

describe("isNewAccount", () => {
  const now = Date.parse("2026-12-27T10:00:00Z");
  it("is the first 30 days", () => {
    expect(isNewAccount("2026-12-01T10:00:00Z", now)).toBe(true);
    expect(isNewAccount("2026-11-20T10:00:00Z", now)).toBe(false);
  });
});
