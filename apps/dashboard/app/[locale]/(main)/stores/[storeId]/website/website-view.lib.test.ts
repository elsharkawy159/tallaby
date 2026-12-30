import { describe, expect, it } from "vitest";
import { hasDraftView } from "./website-view.lib";

const live = { previewEnabled: true, readOnly: false, isLive: true, hasUnpublishedChanges: false };

describe("hasDraftView", () => {
  it("offers the draft only while it differs from the live site", () => {
    expect(hasDraftView(live)).toBe(false);
    expect(hasDraftView({ ...live, hasUnpublishedChanges: true })).toBe(true);
  });
  it("offers it while nothing is live", () => {
    expect(hasDraftView({ ...live, isLive: false })).toBe(true);
  });
  it("never offers a preview that can't be made", () => {
    expect(hasDraftView({ ...live, hasUnpublishedChanges: true, previewEnabled: false })).toBe(false);
    expect(hasDraftView({ ...live, hasUnpublishedChanges: true, readOnly: true })).toBe(false);
  });
});
