import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { applyShrink, keyOf, looksTheSame, maxSideFor, openBackup, pickSample, restoreOriginals, shrinkSameFormat, type ObjectStore, type StoredObject } from "./shrink-stored-images.lib";

const scene = (width: number, height: number) => {
  const small = Buffer.from(Array.from({ length: 40 * 30 * 3 }, (_, i) => (i * 7919 + ((i * i) % 251)) % 256));
  return sharp(small, { raw: { width: 40, height: 30, channels: 3 } }).resize(width, height, { fit: "fill", kernel: "cubic" });
};

const object = (bucket: string, objectPath: string, bytes = 1, contentType = "image/jpeg"): StoredObject => ({ bucket, path: objectPath, bytes, contentType, cacheControl: "max-age=31536000" });

let big: Buffer;
let dir: string;
beforeAll(async () => {
  big = await scene(2600, 1300).jpeg({ quality: 98 }).toBuffer();
});
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "shrink-"));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

function fakeStore(files: Record<string, Buffer>) {
  const held = new Map(Object.entries(files));
  const writes: { key: string; contentType: string; cacheControl: string }[] = [];
  const store: ObjectStore = {
    read: async (o) => {
      const bytes = held.get(keyOf(o));
      if (!bytes) throw new Error("GET answered 404");
      return bytes;
    },
    write: async (o, bytes) => {
      writes.push({ key: keyOf(o), contentType: o.contentType, cacheControl: o.cacheControl });
      held.set(keyOf(o), bytes);
    },
  };
  return { held, writes, store };
}

describe("planning", () => {
  it("gives logos 1,000 px and everything else, category images too, 2,000 px", () => {
    const categories = new Set(["logos/s/category.png"]);
    expect(maxSideFor(object("sellers", "logos/s/logo.png"), categories)).toBe(1000);
    expect(maxSideFor(object("sellers", "logos/s/category.png"), categories)).toBe(2000);
    expect(maxSideFor(object("sellers", "banners/s/a.png"), categories)).toBe(2000);
    expect(maxSideFor(object("products", "logos/a.png"), categories)).toBe(2000);
  });

  it("samples every bucket, over its range of sizes, within the cap", () => {
    const objects = [...Array.from({ length: 100 }, (_, i) => object("products", `p${i}`, 1000 + i)), ...Array.from({ length: 10 }, (_, i) => object("sellers", `s${i}`, 1000)), object("store-media", "m", 1000)];
    const sample = pickSample(objects, 30);
    expect(sample.length).toBeLessThanOrEqual(30);
    expect(new Set(sample.map(keyOf)).size).toBe(sample.length);
    expect(new Set(sample.map((o) => o.bucket)).size).toBe(3);
    expect(pickSample(objects, 2)).toHaveLength(2);
  });
});

describe("shrinkSameFormat", { timeout: 30_000 }, () => {
  it("keeps the format: JPEG, WebP, and a full-colour PNG when 256 colours would show", async () => {
    expect(await shrinkSameFormat(big, 2000)).toMatchObject({ action: "shrink", type: "image/jpeg", width: 2000, height: 1000 });
    expect(await shrinkSameFormat(await scene(2600, 1300).webp({ quality: 98 }).toBuffer(), 2000)).toMatchObject({ type: "image/webp", width: 2000 });
    expect(await shrinkSameFormat(await scene(1400, 700).png().toBuffer(), 1000)).toMatchObject({ type: "image/png", width: 1000, palette: false });
  });

  it("uses 256 colours for a flat logo and keeps its transparency", async () => {
    const svg = Buffer.from('<svg width="3000" height="3000"><circle cx="1500" cy="1500" r="1200" fill="#0a7d5a"/><rect x="1200" y="900" width="600" height="1200" fill="#fff"/></svg>');
    const logo = await sharp(svg).png({ compressionLevel: 0 }).toBuffer();
    const result = await shrinkSameFormat(logo, 1000);
    expect(result).toMatchObject({ action: "shrink", type: "image/png", width: 1000, palette: true });
    if (result.action !== "shrink") return;
    expect((await sharp(result.bytes).ensureAlpha().raw().toBuffer())[3]).toBe(0);
  });

  it("keeps small photos, other formats, and refuses a broken one", async () => {
    expect(await shrinkSameFormat(await scene(300, 200).jpeg().toBuffer(), 2000)).toEqual({ action: "keep", reason: "small" });
    expect(await shrinkSameFormat(Buffer.from("GIF89a"), 2000)).toEqual({ action: "keep", reason: "format" });
    await expect(shrinkSameFormat(big.subarray(0, big.length / 2), 2000)).rejects.toThrow();
  });

  it("compares what is seen", () => {
    expect(looksTheSame(Uint8Array.from([9, 9, 9, 0]), Uint8Array.from([200, 0, 0, 0]), 1)).toBe(true);
    expect(looksTheSame(Uint8Array.from([9, 9, 9, 255]), Uint8Array.from([60, 9, 9, 255]), 1)).toBe(false);
    // One 16 px square of 64×64 with a light tint: the mean is tiny, the eye sees it.
    const plain = new Uint8Array(64 * 64 * 4).fill(200);
    const tinted = plain.slice();
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) tinted[(y * 64 + x) * 4] = 212;
    expect(looksTheSame(plain, plain, 64)).toBe(true);
    expect(looksTheSame(plain, tinted, 64)).toBe(false);
  });
});

describe("apply and restore", { timeout: 30_000 }, () => {
  const a = object("products", "s/2026-01-01/a.jpg");
  const b = object("sellers", "banners/s/b.jpg");
  const run = async (store: ObjectStore, objects: StoredObject[], options: { limit?: number } = {}) =>
    applyShrink(objects, () => 2000, { store, backup: await openBackup(dir), delayMs: 0, ...options });

  it("backs up, then overwrites with the same type and cache header, and puts everything back", async () => {
    const { held, writes, store } = fakeStore({ [keyOf(a)]: big });
    expect(await run(store, [a])).toMatchObject({ done: 1, failed: 0, before: big.length });
    expect(held.get(keyOf(a))!.length).toBeLessThan(big.length * 0.9);
    expect(writes).toEqual([{ key: keyOf(a), contentType: "image/jpeg", cacheControl: "max-age=31536000" }]);
    expect((await readFile(path.join(dir, "products/s/2026-01-01/a.jpg"))).equals(big)).toBe(true);

    expect(await restoreOriginals(() => true, { store, backup: await openBackup(dir), delayMs: 0 })).toMatchObject({ done: 1 });
    expect(held.get(keyOf(a))!.equals(big)).toBe(true);
    expect(await restoreOriginals(() => true, { store, backup: await openBackup(dir), delayMs: 0 })).toMatchObject({ done: 0, skipped: 1 });
    // After a restore the photo can be shrunk again, from the same backup.
    expect(await run(store, [a])).toMatchObject({ done: 1 });
  });

  it("continues where it stopped", async () => {
    const { store, writes } = fakeStore({ [keyOf(a)]: big, [keyOf(b)]: big });
    expect(await run(store, [a, b], { limit: 1 })).toMatchObject({ done: 1 });
    expect(await run(store, [a, b], { limit: 1 })).toMatchObject({ done: 1, skipped: 1 });
    expect(writes.map((w) => w.key)).toEqual([keyOf(a), keyOf(b)]);
  });

  it("never replaces a backup when a run was cut after the overwrite", async () => {
    const { store, writes } = fakeStore({ [keyOf(a)]: big });
    await run(store, [a]);
    // The progress line was lost, its half is still in the file.
    await writeFile(path.join(dir, "progress.jsonl"), '{"key":"products/s');
    expect(await run(store, [a])).toMatchObject({ done: 1, failed: 0 });
    expect(writes).toHaveLength(1);
    expect((await readFile(path.join(dir, "products/s/2026-01-01/a.jpg"))).equals(big)).toBe(true);
    expect(await run(store, [a])).toMatchObject({ skipped: 1 });
  });

  it("puts the original back when the stored photo is not the one it sent", async () => {
    const { held, store } = fakeStore({ [keyOf(a)]: big });
    const broken: ObjectStore = { ...store, write: (o, bytes) => store.write(o, bytes.equals(big) ? bytes : bytes.subarray(0, 100)) };
    expect(await run(broken, [a])).toMatchObject({ done: 0, failed: 1 });
    expect(held.get(keyOf(a))!.equals(big)).toBe(true);
  });

  it("overwrites nothing without a good backup", async () => {
    const { store, writes } = fakeStore({ [keyOf(a)]: big });
    const backup = await openBackup(dir);
    const failing = { ...backup, save: async () => Promise.reject(new Error("disk full")) };
    expect(await applyShrink([a], () => 2000, { store, backup: failing, delayMs: 0 })).toMatchObject({ failed: 1 });
    expect(writes).toEqual([]);

    await run(store, [a]);
    await writeFile(path.join(dir, "products/s/2026-01-01/a.jpg"), "changed");
    expect(await restoreOriginals(() => true, { store, backup: await openBackup(dir), delayMs: 0 })).toMatchObject({ done: 0, failed: 1 });
  });

  it("stops after three failures in a row", async () => {
    const { store } = fakeStore({ [keyOf(b)]: big });
    const missing = [1, 2, 3, 4].map((n) => object("products", `${n}.jpg`));
    expect(await run(store, [...missing, b])).toMatchObject({ failed: 3, done: 0, stopped: true });
    expect(await run(store, [missing[0]!, missing[1]!, b, missing[2]!, missing[3]!])).toMatchObject({ failed: 4, done: 1, stopped: false });
  });

  it("keeps two names apart that are one file on Windows", async () => {
    const other = await scene(2500, 1250).jpeg({ quality: 98 }).toBuffer();
    const backup = await openBackup(dir);
    const names = [object("products", "x/A.jpg"), object("products", "x/a.jpg"), object("products", "x/../a:b.jpg")];
    await backup.save(names[0]!, big);
    await backup.save(names[1]!, other);
    await backup.save(names[2]!, other);
    const again = await openBackup(dir);
    expect((await again.readOriginal(again.entries.get(keyOf(names[0]!))!)).equals(big)).toBe(true);
    expect((await again.readOriginal(again.entries.get(keyOf(names[1]!))!)).equals(other)).toBe(true);
    expect(again.entries.get(keyOf(names[2]!))!.file).toBe("products/x/%2E%2E/a%3ab.jpg");
  });
});
