import sharp from "sharp";
import { crc32 } from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rows: [] as { storagePath: string; filename: string; mimeType: string; altText: unknown }[],
  select: vi.fn(),
  download: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  record: vi.fn(),
  deleteAsset: vi.fn(),
}));

vi.mock("@workspace/db", () => ({
  db: {
    select: (...args: unknown[]) => {
      mocks.select(...args);
      return { from: () => ({ where: async () => mocks.rows }) };
    },
  },
  and: () => null,
  eq: () => null,
  inArray: () => null,
  isNull: () => null,
  or: () => null,
  mediaAssets: {},
}));
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({ storage: { from: () => ({ download: mocks.download, upload: mocks.upload, remove: mocks.remove }) } }),
}));
vi.mock("./server", () => ({ recordMediaAsset: mocks.record, deleteMediaAsset: mocks.deleteAsset }));

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://x.supabase.co";
const { applyImageEdits, cropBox, editStoreImage } = await import("./image-edit.server");

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const ID = "44444444-4444-4444-8444-444444444444";
const PATH = `${SELLER}/${STORE}/${ID}.png`;

/** A 300×200 PNG: left half red, right half blue. */
async function halves(width = 300, height = 200): Promise<Uint8Array> {
  const half = await sharp({ create: { width: width / 2, height, channels: 3, background: "#0000ff" } }).png().toBuffer();
  return new Uint8Array(
    await sharp({ create: { width, height, channels: 3, background: "#ff0000" } })
      .composite([{ input: half, left: width / 2, top: 0 }])
      .png()
      .toBuffer(),
  );
}

async function pixel(bytes: Uint8Array, x: number, y: number): Promise<number[]> {
  const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  const at = (y * info.width + x) * info.channels;
  return [data[at]!, data[at + 1]!, data[at + 2]!];
}

/** A small PNG whose header claims a huge size (the pixel limit reads the header only). */
async function claimsHuge(width = 10_000, height = 10_000): Promise<Uint8Array> {
  const png = Buffer.from(await sharp({ create: { width: 2, height: 2, channels: 3, background: "#fff" } }).png().toBuffer());
  png.writeUInt32BE(width, 16);
  png.writeUInt32BE(height, 20);
  png.writeUInt32BE(crc32(png.subarray(12, 29)) >>> 0, 29);
  return new Uint8Array(png);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rows = [{ storagePath: PATH, filename: "logo.png", mimeType: "image/png", altText: {} }];
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.deleteAsset.mockResolvedValue({ success: true, data: { storagePath: "x" } });
  let n = 0;
  mocks.record.mockImplementation(async () => ({ success: true, data: { id: `row-${++n}` } }));
});

describe("cropBox", () => {
  it("takes the largest box of the ratio, centred and kept inside", () => {
    expect(cropBox(300, 200, "1:1")).toEqual({ left: 50, top: 0, width: 200, height: 200 });
    expect(cropBox(300, 200, "1:1", { x: 0, y: 0.5 })).toEqual({ left: 0, top: 0, width: 200, height: 200 });
    expect(cropBox(300, 200, "1:1", { x: 1, y: 0.5 })).toEqual({ left: 100, top: 0, width: 200, height: 200 });
    expect(cropBox(300, 200, "3:1")).toEqual({ left: 0, top: 50, width: 300, height: 100 });
  });
});

describe("applyImageEdits", () => {
  it("crops a 300×200 image to 1:1 as 200×200 WebP", async () => {
    const result = await applyImageEdits(await halves(), [{ kind: "crop", ratio: "1:1" }]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.images).toHaveLength(1);
    expect(result.images[0]).toMatchObject({ mime: "image/webp", width: 200, height: 200, label: "edited" });
    expect((await sharp(result.images[0]!.bytes).metadata()).format).toBe("webp");
  });

  it("moves the crop with the focus", async () => {
    const left = await applyImageEdits(await halves(), [{ kind: "crop", ratio: "1:1", focus: { x: 0, y: 0.5 } }]);
    const right = await applyImageEdits(await halves(), [{ kind: "crop", ratio: "1:1", focus: { x: 1, y: 0.5 } }]);
    if (!left.ok || !right.ok) throw new Error("edit failed");
    // The left crop starts red, the right crop ends blue.
    const [lr, , lb] = await pixel(left.images[0]!.bytes, 5, 100);
    const [rr, , rb] = await pixel(right.images[0]!.bytes, 195, 100);
    expect(lr).toBeGreaterThan(200);
    expect(lb).toBeLessThan(50);
    expect(rb).toBeGreaterThan(200);
    expect(rr).toBeLessThan(50);
  });

  it("resizes inside the longest side and never enlarges", async () => {
    const small = await applyImageEdits(await halves(), [{ kind: "resize", maxSide: 150 }]);
    const big = await applyImageEdits(await halves(), [{ kind: "resize", maxSide: 2000 }]);
    if (!small.ok || !big.ok) throw new Error("edit failed");
    expect(small.images[0]).toMatchObject({ width: 150, height: 100 });
    expect(big.images[0]).toMatchObject({ width: 300, height: 200 });
  });

  it("trims a plain border", async () => {
    const inner = await sharp({ create: { width: 40, height: 20, channels: 3, background: "#000" } }).png().toBuffer();
    const framed = await sharp({ create: { width: 100, height: 100, channels: 3, background: "#ffffff" } })
      .composite([{ input: inner, left: 30, top: 40 }])
      .png()
      .toBuffer();
    const result = await applyImageEdits(new Uint8Array(framed), [{ kind: "trim" }]);
    if (!result.ok) throw new Error("edit failed");
    expect(result.images[0]).toMatchObject({ width: 40, height: 20 });
  });

  it("makes a favicon set of three PNG sizes", async () => {
    const result = await applyImageEdits(await halves(), [{ kind: "crop", ratio: "1:1" }, { kind: "favicon" }]);
    if (!result.ok) throw new Error("edit failed");
    expect(result.images.map((image) => [image.mime, image.width, image.height, image.label])).toEqual([
      ["image/png", 32, 32, "favicon-32"],
      ["image/png", 180, 180, "favicon-180"],
      ["image/png", 512, 512, "favicon-512"],
    ]);
    for (const image of result.images) {
      const meta = await sharp(image.bytes).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual(["png", image.width, image.height]);
    }
  });

  it("refuses an image over the pixel limit", async () => {
    expect(await applyImageEdits(await claimsHuge(), [{ kind: "resize", maxSide: 512 }])).toEqual({ ok: false, error: "too_large" });
  });

  it("refuses an image over 24 MP from its header alone, without decoding it", async () => {
    // 5000×5000 = 25 MP claimed by a 2×2 file: decoding it would fail as broken, not as too large.
    expect(await applyImageEdits(await claimsHuge(5000, 5000), [{ kind: "crop", ratio: "1:1" }])).toEqual({ ok: false, error: "too_large" });
    expect(await applyImageEdits(await claimsHuge(5000, 5000), [{ kind: "trim" }])).toEqual({ ok: false, error: "too_large" });
  });

  it("edits a flat 24 MP image (crop, resize, favicon) inside the output cap", async () => {
    const flat = new Uint8Array(await sharp({ create: { width: 6000, height: 4000, channels: 3, background: "#ff0000" } }).png({ compressionLevel: 1 }).toBuffer());
    const cropped = await applyImageEdits(flat, [{ kind: "crop", ratio: "16:9" }]);
    if (!cropped.ok) throw new Error(cropped.error);
    expect(cropped.images[0]).toMatchObject({ width: 4096, height: 2304 });
    const resized = await applyImageEdits(flat, [{ kind: "trim" }, { kind: "resize", maxSide: 600 }]);
    if (!resized.ok) throw new Error(resized.error);
    expect(resized.images[0]).toMatchObject({ width: 600, height: 400 });
    const icons = await applyImageEdits(flat, [{ kind: "crop", ratio: "1:1" }, { kind: "favicon" }]);
    if (!icons.ok) throw new Error(icons.error);
    expect(icons.images.map((image) => image.width)).toEqual([32, 180, 512]);
  }, 30_000);

  it("plans the geometry on the upright image (EXIF orientation)", async () => {
    // Stored 300×200 with orientation 6 (rotate 90°): upright it is 200×300.
    const rotated = await sharp(Buffer.from(await halves())).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const result = await applyImageEdits(new Uint8Array(rotated), [{ kind: "crop", ratio: "4:5" }]);
    if (!result.ok) throw new Error(result.error);
    expect(result.images[0]).toMatchObject({ width: 200, height: 250 });
  });

  it("chains crop after resize and trim after crop on the original's pixels", async () => {
    const inner = await sharp({ create: { width: 40, height: 20, channels: 3, background: "#000" } }).png().toBuffer();
    const framed = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#ffffff" } })
      .composite([{ input: inner, left: 130, top: 40 }])
      .png()
      .toBuffer();
    // Crop the right square (100..200), then trim: only the black box is left.
    const result = await applyImageEdits(new Uint8Array(framed), [{ kind: "crop", ratio: "1:1", focus: { x: 1, y: 0.5 } }, { kind: "trim" }]);
    if (!result.ok) throw new Error(result.error);
    expect(result.images[0]).toMatchObject({ width: 40, height: 20 });
    const [r, g, b] = await pixel(result.images[0]!.bytes, 20, 10);
    expect(Math.max(r!, g!, b!)).toBeLessThan(40);
    const both = await applyImageEdits(await halves(), [{ kind: "resize", maxSide: 150 }, { kind: "crop", ratio: "1:1" }]);
    if (!both.ok) throw new Error(both.error);
    expect(both.images[0]).toMatchObject({ width: 100, height: 100 });
  });

  it("refuses an animated image", async () => {
    const frame = (color: string) => sharp({ create: { width: 10, height: 10, channels: 3, background: color } }).png().toBuffer();
    const gif = await sharp([await frame("#f00"), await frame("#00f")], { join: { animated: true } }).gif().toBuffer();
    expect((await sharp(gif).metadata()).pages).toBe(2);
    expect(await applyImageEdits(new Uint8Array(gif), [{ kind: "trim" }])).toEqual({ ok: false, error: "unsupported" });
  });

  it("refuses broken bytes and bad ops", async () => {
    expect(await applyImageEdits(new Uint8Array([1, 2, 3]), [{ kind: "trim" }])).toEqual({ ok: false, error: "unsupported" });
    const png = await halves();
    expect(await applyImageEdits(png, [])).toEqual({ ok: false, error: "unsupported" });
    expect(await applyImageEdits(png, [{ kind: "resize", maxSide: 10 }])).toEqual({ ok: false, error: "unsupported" });
    expect(await applyImageEdits(png, [{ kind: "favicon" }, { kind: "trim" }])).toEqual({ ok: false, error: "unsupported" });
    expect(await applyImageEdits(png, [{ kind: "crop", ratio: "2:1" as "1:1" }])).toEqual({ ok: false, error: "unsupported" });
  });
});

describe("editStoreImage", () => {
  const blob = (bytes: Uint8Array) => new Blob([new Uint8Array(bytes)], { type: "image/png" });

  it("refuses another seller's or store's path before any read", async () => {
    for (const path of [`${OTHER}/${STORE}/${ID}.png`, `${SELLER}/${OTHER}/${ID}.png`, "../etc/passwd", ""]) {
      expect(await editStoreImage(SELLER, STORE, path, [{ kind: "trim" }])).toEqual({ ok: false, error: "not_found" });
    }
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.download).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("refuses a path with no media row of this store", async () => {
    mocks.rows = [];
    expect(await editStoreImage(SELLER, STORE, PATH, [{ kind: "trim" }])).toEqual({ ok: false, error: "not_found" });
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("refuses an oversized file and an over-limit image, writing nothing", async () => {
    mocks.download.mockResolvedValueOnce({ data: blob(new Uint8Array(6 * 1024 * 1024)), error: null });
    expect(await editStoreImage(SELLER, STORE, PATH, [{ kind: "trim" }])).toEqual({ ok: false, error: "too_large" });
    mocks.download.mockResolvedValueOnce({ data: blob(await claimsHuge()), error: null });
    expect(await editStoreImage(SELLER, STORE, PATH, [{ kind: "trim" }])).toEqual({ ok: false, error: "too_large" });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.record).not.toHaveBeenCalled();
  });

  it("writes the favicon set as new media of this store and keeps the original", async () => {
    mocks.download.mockResolvedValueOnce({ data: blob(await halves()), error: null });
    const result = await editStoreImage(SELLER, STORE, PATH, [{ kind: "crop", ratio: "1:1" }, { kind: "favicon" }]);
    if (!result.ok) throw new Error(result.error);
    expect(result.outputs.map((output) => [output.width, output.height])).toEqual([
      [32, 32],
      [180, 180],
      [512, 512],
    ]);
    for (const output of result.outputs) {
      expect(output.path).toMatch(new RegExp(`^${SELLER}/${STORE}/[0-9a-f-]{36}\\.png$`));
      expect(output.path).not.toBe(PATH);
      expect(output.url).toBe(`https://x.supabase.co/storage/v1/object/public/store-media/${output.path}`);
    }
    expect(mocks.upload).toHaveBeenCalledTimes(3);
    expect(mocks.record.mock.calls.map((call) => call[2].filename)).toEqual(["logo-favicon-32.png", "logo-favicon-180.png", "logo-favicon-512.png"]);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("removes what it wrote when a later file can't be recorded", async () => {
    mocks.download.mockResolvedValueOnce({ data: blob(await halves()), error: null });
    mocks.record
      .mockResolvedValueOnce({ success: true, data: { id: "row-1" } })
      .mockResolvedValueOnce({ success: false, error: "too_many" });
    expect(await editStoreImage(SELLER, STORE, PATH, [{ kind: "favicon" }])).toEqual({ ok: false, error: "failed" });
    expect(mocks.deleteAsset).toHaveBeenCalledWith(SELLER, STORE, "row-1", expect.any(Function));
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    expect(mocks.remove.mock.calls[0]![0]).toHaveLength(1);
  });
});
