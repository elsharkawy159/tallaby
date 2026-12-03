import { describe, expect, it } from "vitest";
import { encodingOrder, fitInside, hasTransparentPixel, isGoodEnough, isWorthStoring, needsShrinking, replaceExtension, shrinkableType } from "./shrink.lib";

const text = (value: string) => [...value].map((char) => char.charCodeAt(0));
const PNG = [0x89, ...text("PNG"), 0x0d, 0x0a, 0x1a, 0x0a];
const chunk = (type: string, length: number) => [0, 0, 0, length, ...text(type), ...Array<number>(length + 4).fill(0)];
const webp = (flags: number) => [...text("RIFF"), 0, 0, 0, 0, ...text("WEBPVP8X"), 10, 0, 0, 0, flags, 0, 0, 0];

describe("shrinkableType", () => {
  it.each([
    ["JPEG", [0xff, 0xd8, 0xff, 0xe1], "image/jpeg"],
    ["PNG", [...PNG, ...chunk("IHDR", 13), ...chunk("IDAT", 4)], "image/png"],
    ["WebP", [...text("RIFF"), 0, 0, 0, 0, ...text("WEBPVP8 ")], "image/webp"],
    ["transparent WebP", webp(0x10), "image/webp"],
  ])("takes a %s by its bytes", (_name, bytes, type) => {
    expect(shrinkableType(Uint8Array.from(bytes))).toBe(type);
  });

  it.each([
    ["animated WebP", webp(0x02)],
    ["animated PNG", [...PNG, ...chunk("IHDR", 13), ...chunk("acTL", 8), ...chunk("IDAT", 4)]],
    ["GIF", text("GIF89a")],
    ["SVG", text("<svg xmlns=")],
    ["ICO", [0, 0, 1, 0, 1, 0]],
    ["AVIF", [0, 0, 0, 28, ...text("ftypavif")]],
    ["empty file", []],
  ])("leaves a %s alone", (_name, bytes) => {
    expect(shrinkableType(Uint8Array.from(bytes))).toBeNull();
  });
});

describe("sizes", () => {
  it("fits the longest side, keeps the proportions and never enlarges", () => {
    expect(fitInside(6000, 4000, 2000)).toEqual({ width: 2000, height: 1333 });
    expect(fitInside(1000, 4000, 2000)).toEqual({ width: 500, height: 2000 });
    expect(fitInside(800, 600, 2000)).toEqual({ width: 800, height: 600 });
    expect(fitInside(9000, 2, 2000)).toEqual({ width: 2000, height: 1 });
  });

  it("works only on photos with too many pixels or bytes", () => {
    expect(needsShrinking({ bytes: 50_000, width: 1200, height: 900 }, 2000)).toBe(false);
    expect(needsShrinking({ bytes: 50_000, width: 2400, height: 900 }, 2000)).toBe(true);
    expect(needsShrinking({ bytes: 900_000, width: 1200, height: 900 }, 2000)).toBe(true);
  });

  it("stores a result only when it is at least 10% smaller", () => {
    expect(isWorthStoring(1000, 900)).toBe(true);
    expect(isWorthStoring(1000, 901)).toBe(false);
    expect(isWorthStoring(1000, 0)).toBe(false);
  });
});

describe("encodingOrder", () => {
  it("uses WebP only where every reader takes it", () => {
    expect(encodingOrder("photo", "image/jpeg", false)).toEqual(["image/webp", "image/jpeg"]);
    expect(encodingOrder("avatar", "image/png", false)).toEqual(["image/webp", "image/jpeg"]);
    expect(encodingOrder("catalog", "image/jpeg", false)).toEqual(["image/jpeg"]);
    expect(encodingOrder("catalog", "image/png", false)).toEqual(["image/jpeg"]);
    expect(encodingOrder("logo", "image/jpeg", false)).toEqual(["image/jpeg"]);
  });

  it("never sends transparency to JPEG", () => {
    for (const kind of ["photo", "catalog", "logo", "avatar"] as const) expect(encodingOrder(kind, "image/png", true)).not.toContain("image/jpeg");
  });

  it("keeps an opaque PNG logo a PNG while it is small", () => {
    const order = encodingOrder("logo", "image/png", false);
    expect(order).toEqual(["image/png", "image/jpeg"]);
    expect(isGoodEnough(order, "image/png", 100_000)).toBe(true);
    expect(isGoodEnough(order, "image/png", 900_000)).toBe(false);
    expect(isGoodEnough(["image/png"], "image/png", 900_000)).toBe(true);
  });
});

it("finds see-through pixels", () => {
  expect(hasTransparentPixel(Uint8Array.from([1, 2, 3, 255, 1, 2, 3, 254]), 4)).toBe(false);
  expect(hasTransparentPixel(Uint8Array.from([1, 2, 3, 255, 1, 2, 3, 0]), 4)).toBe(true);
  expect(hasTransparentPixel(Uint8Array.from([0, 255, 0, 128]), 2)).toBe(true);
});

it("names the file after its new format", () => {
  expect(replaceExtension("IMG_1.PNG", "jpg")).toBe("IMG_1.jpg");
  expect(replaceExtension("my.photo.jpeg", "webp")).toBe("my.photo.webp");
  expect(replaceExtension("blob", "webp")).toBe("blob.webp");
});
