/**
 * Deletes broken entries from Next's image optimizer disk cache before the
 * server starts (incident 2026-12-09).
 *
 * Next 16.3 replays every entry of `.next/cache/images` into its disk LRU on
 * start (next/dist/server/lib/disk-lru-cache.external.js). One empty file (a
 * write cut short by a container kill: writeFile truncates, then writes) makes
 * that replay throw ("calculateSize returned 0"), and the failed promise is kept
 * for the life of the process: every image write fails, each one logs an
 * unhandledRejection, and nothing is cached, so every `/_next/image` request
 * downloads and re-encodes its photo with sharp again. On 2026-12-09 that load
 * came with every store page hanging (Cloudflare 524) until a restart.
 *
 * An entry is a folder `<cacheKey>/` holding one file
 * `<maxAge>.<expireAt>.<etag>.<upstreamEtag>.<ext>`. A folder with no file, an
 * empty file or something that isn't a file is removed; good entries are kept.
 * Never throws and always exits 0, so a cache problem never blocks the start.
 *
 * Usage (Dockerfile CMD): node prune-image-cache.mjs <cacheDir>
 */
/* global process */
import { promises as fs } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** @returns {Promise<{ checked: number; removed: number }>} */
export async function pruneBrokenImageCacheEntries(cacheDir) {
  let keys;
  try {
    keys = await fs.readdir(cacheDir);
  } catch {
    return { checked: 0, removed: 0 };
  }
  let checked = 0;
  let removed = 0;
  for (const key of keys) {
    const dir = path.join(cacheDir, key);
    let files;
    try {
      files = await fs.readdir(dir);
    } catch {
      continue; // not a folder: Next ignores it too
    }
    checked += 1;
    let broken = files.length === 0;
    for (const file of files) {
      if (broken) break;
      try {
        const stat = await fs.stat(path.join(dir, file));
        broken = !stat.isFile() || stat.size === 0;
      } catch {
        broken = true;
      }
    }
    if (broken) {
      try {
        await fs.rm(dir, { recursive: true, force: true });
        removed += 1;
      } catch {
        // leave it; the next start tries again
      }
    }
  }
  return { checked, removed };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const cacheDir = process.argv[2] ?? path.join(process.cwd(), ".next", "cache", "images");
  try {
    const { checked, removed } = await pruneBrokenImageCacheEntries(cacheDir);
    if (removed > 0) console.log(`[prune-image-cache] removed ${removed} broken of ${checked} entries in ${cacheDir}`);
  } catch (error) {
    console.error("[prune-image-cache] skipped:", error);
  }
}
