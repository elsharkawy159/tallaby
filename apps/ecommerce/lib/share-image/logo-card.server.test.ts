import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { renderLogoCard } from "./logo-card.server";

const px = async (jpeg: Buffer, x: number, y: number) => {
  const { data, info } = await sharp(jpeg).raw().toBuffer({ resolveWithObject: true });
  const at = (y * info.width + x) * info.channels;
  return [...data.subarray(at, at + 3)];
};
const near = (got: number[], want: number[]) => got.every((v, i) => Math.abs(v - want[i]!) <= 8);
/** A see-through picture with a solid square of `color` in its middle. */
const seeThrough = (color: string) =>
  sharp({ create: { width: 400, height: 400, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: { create: { width: 200, height: 200, channels: 4, background: color } }, gravity: "centre" }])
    .png()
    .toBuffer();

describe("renderLogoCard", () => {
  it("makes a 1200×630 JPEG with the whole logo in the middle, on the logo's own background", async () => {
    const logo = await sharp({ create: { width: 300, height: 300, channels: 3, background: "#cc3366" } }).webp({ lossless: true }).toBuffer();
    const card = await renderLogoCard(logo);
    expect(await sharp(card).metadata()).toMatchObject({ format: "jpeg", width: 1200, height: 630 });
    expect(near(await px(card, 5, 5), [204, 51, 102])).toBe(true);
    expect(near(await px(card, 600, 315), [204, 51, 102])).toBe(true);
  });

  it("puts a see-through logo on white, and a white one on dark so it can be seen", async () => {
    const red = await renderLogoCard(await seeThrough("#cc0000"));
    expect(near(await px(red, 5, 5), [255, 255, 255])).toBe(true);
    const white = await renderLogoCard(await seeThrough("#ffffff"));
    expect(near(await px(white, 5, 5), [17, 24, 39])).toBe(true);
    expect(near(await px(white, 600, 315), [255, 255, 255])).toBe(true);
  });

  it("draws a black and white picture", async () => {
    const grey = await sharp({ create: { width: 50, height: 90, channels: 3, background: "#808080" } }).greyscale().png().toBuffer();
    expect(near(await px(await renderLogoCard(grey), 600, 315), [128, 128, 128])).toBe(true);
  });

  it("refuses something that is not a picture", async () => {
    await expect(renderLogoCard(Buffer.from("nope"))).rejects.toThrow();
  });
});
