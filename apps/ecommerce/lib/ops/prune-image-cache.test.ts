import { mkdtemp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { pruneBrokenImageCacheEntries } from "../../scripts/prune-image-cache.mjs";

let root: string | undefined;

afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = undefined;
});

async function entry(dir: string, key: string, bytes: number | null) {
  await mkdir(path.join(dir, key), { recursive: true });
  if (bytes !== null) {
    await writeFile(path.join(dir, key, `2592000.1799999999999.etag.up.webp`), Buffer.alloc(bytes, 1));
  }
}

describe("pruneBrokenImageCacheEntries", () => {
  it("removes empty files and empty folders and keeps good entries", async () => {
    root = await mkdtemp(path.join(tmpdir(), "img-cache-"));
    await entry(root, "good", 120);
    await entry(root, "empty-file", 0);
    await entry(root, "no-file", null);
    await writeFile(path.join(root, "stray.txt"), "x");

    const result = await pruneBrokenImageCacheEntries(root);

    expect(result).toEqual({ checked: 3, removed: 2 });
    expect((await readdir(root)).sort()).toEqual(["good", "stray.txt"]);
  });

  it("does nothing when the cache folder does not exist", async () => {
    const result = await pruneBrokenImageCacheEntries(path.join(tmpdir(), "no-such-cache-dir-xyz"));
    expect(result).toEqual({ checked: 0, removed: 0 });
  });
});
