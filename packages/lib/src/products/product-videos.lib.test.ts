import { describe, expect, it } from "vitest";
import { isOwnProductVideoPath, isVideoFile, parseProductVideos, productVideoProblem, PRODUCT_VIDEO_MAX_MB } from "./product-videos.lib";

const SELLER = "11111111-1111-4111-8111-11111111111a";
const MB = 1024 * 1024;

describe("product videos", () => {
  it("takes MP4 up to the limit and refuses the rest", () => {
    expect(productVideoProblem({ name: "a.mp4", type: "video/mp4", size: PRODUCT_VIDEO_MAX_MB * MB })).toBeNull();
    expect(productVideoProblem({ name: "A.MP4", type: "", size: 1 })).toBeNull();
    expect(productVideoProblem({ name: "a.mp4", type: "video/mp4", size: PRODUCT_VIDEO_MAX_MB * MB + 1 })).toBe("size");
    expect(productVideoProblem({ name: "a.mp4", type: "video/mp4", size: 0 })).toBe("size");
    expect(productVideoProblem({ name: "a.mov", type: "video/quicktime", size: 1 })).toBe("type");
    expect(productVideoProblem({ name: "a.mp4", type: "text/html", size: 1 })).toBe("type");
  });

  it("tells a video from a photo", () => {
    expect(isVideoFile({ name: "a.mov", type: "" })).toBe(true);
    expect(isVideoFile({ name: "a.heic", type: "" })).toBe(false);
  });

  it("accepts only this seller's own uploads", () => {
    expect(isOwnProductVideoPath(SELLER, `${SELLER}/2026-12-04/1796342400000-clip.mp4`)).toBe(true);
    for (const path of [
      "22222222-2222-4222-8222-222222222222/2026-12-04/1-clip.mp4",
      `${SELLER}/2026-12-04/clip.jpg`,
      `${SELLER}/2026-12-04/../x.mp4`,
      `${SELLER}/x/2026-12-04/clip.mp4`,
      "https://example.com/clip.mp4",
      "",
    ]) {
      expect(isOwnProductVideoPath(SELLER, path)).toBe(false);
    }
  });

  it("reads the column safely", () => {
    expect(parseProductVideos(["a.mp4", 3, "", "b.mp4", "c.mp4"])).toEqual(["a.mp4", "b.mp4"]);
    expect(parseProductVideos(null)).toEqual([]);
    expect(parseProductVideos("a.mp4")).toEqual([]);
  });
});
