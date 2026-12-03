import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { shrinkStoredPhoto, type StoredPhoto } from "./shrink-photo.server";

const photo = (bytes: Buffer, mime: StoredPhoto["mime"], ext: StoredPhoto["ext"]): StoredPhoto => ({ bytes: new Uint8Array(bytes), mime, ext });

/** Smooth random colours: compresses like a photo, not like a flat fill. */
const scene = (width: number, height: number) => {
  const small = Buffer.from(Array.from({ length: 40 * 30 * 3 }, (_, i) => (i * 7919 + ((i * i) % 251)) % 256));
  return sharp(small, { raw: { width: 40, height: 30, channels: 3 } }).resize(width, height, { fit: "fill", kernel: "cubic" });
};

describe("shrinkStoredPhoto", { timeout: 30_000 }, () => {
  it("turns a rotated phone photo upright, inside 2,000 px, with no metadata", async () => {
    // Orientation 6: the pixels lie on their side, left half red, right half blue.
    const half = (color: string) => sharp({ create: { width: 1500, height: 2000, channels: 3, background: color } }).png().toBuffer();
    const jpeg = await scene(3000, 2000)
      .composite([{ input: await half("#ff0000"), left: 0, top: 0 }, { input: await half("#0000ff"), left: 1500, top: 0 }])
      .jpeg({ quality: 100 })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const stored = await shrinkStoredPhoto(photo(jpeg, "image/jpeg", "jpg"), "catalog");
    expect(stored).toMatchObject({ mime: "image/jpeg", ext: "jpg", width: 1333, height: 2000 });
    const meta = await sharp(stored.bytes).metadata();
    expect([meta.format, meta.width, meta.height, meta.orientation, meta.exif]).toEqual(["jpeg", 1333, 2000, undefined, undefined]);
    // Turned 90° clockwise, the left half is now the top.
    const { data, info } = await sharp(stored.bytes).raw().toBuffer({ resolveWithObject: true });
    const top = data.subarray(0, 3);
    const bottom = data.subarray((info.height - 1) * info.width * info.channels);
    expect(top[0]).toBeGreaterThan(200);
    expect(bottom[2]).toBeGreaterThan(200);
  });

  it("keeps transparency: PNG for a logo, WebP for store media", async () => {
    const mask = Buffer.from('<svg width="1600" height="800"><circle cx="800" cy="400" r="350"/></svg>');
    const png = await scene(1600, 800).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    const logo = await shrinkStoredPhoto(photo(png, "image/png", "png"), "logo");
    expect(logo).toMatchObject({ mime: "image/png", ext: "png", width: 1000, height: 500 });
    const media = await shrinkStoredPhoto(photo(png, "image/png", "png"), "photo");
    expect(media).toMatchObject({ mime: "image/webp", ext: "webp", width: 1600 });
    for (const stored of [logo, media]) {
      const { data } = await sharp(stored.bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      expect(data[3]).toBe(0);
    }
  });

  it("stores an opaque PNG product photo as JPEG", async () => {
    const png = await scene(1800, 1200).png().toBuffer();
    const stored = await shrinkStoredPhoto(photo(png, "image/png", "png"), "catalog");
    expect(stored).toMatchObject({ mime: "image/jpeg", ext: "jpg" });
    expect(stored.bytes.byteLength).toBeLessThan(png.byteLength * 0.9);
  });

  it("gives back the original when it is small, animated or broken", async () => {
    const frames = await Promise.all(["#f00", "#0f0"].map((background) => sharp({ create: { width: 300, height: 300, channels: 3, background } }).png().toBuffer()));
    const animated = sharp(frames, { join: { animated: true } });
    const jpeg = await scene(3000, 2000).jpeg({ quality: 95 }).toBuffer();
    const originals = [
      photo(await scene(600, 400).jpeg().toBuffer(), "image/jpeg", "jpg"),
      photo(await animated.clone().gif().toBuffer(), "image/jpeg", "jpg"),
      photo(await animated.clone().webp().toBuffer(), "image/webp", "webp"),
    ];
    for (const original of originals) expect(await shrinkStoredPhoto(original, "photo")).toBe(original);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const cut = photo(jpeg.subarray(0, jpeg.byteLength / 2), "image/jpeg", "jpg");
    expect(await shrinkStoredPhoto(cut, "catalog")).toBe(cut);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("refuses to open a decompression bomb", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const bomb = photo(await sharp({ create: { width: 10_000, height: 7_000, channels: 3, background: "#fff" } }).png().toBuffer(), "image/png", "png");
    expect(await shrinkStoredPhoto(bomb, "catalog")).toBe(bomb);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("converts a small WebP only when a product feed needs it", async () => {
    const original = photo(await scene(600, 400).webp().toBuffer(), "image/webp", "webp");
    expect(await shrinkStoredPhoto(original, "catalog")).toBe(original);
    expect(await shrinkStoredPhoto(original, "catalog", { noWebp: true })).toMatchObject({ mime: "image/jpeg", ext: "jpg", width: 600, height: 400 });
  });
});
