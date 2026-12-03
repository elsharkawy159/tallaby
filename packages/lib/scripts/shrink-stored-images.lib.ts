/**
 * The working parts of `shrink-stored-images.ts`: what to do with one stored
 * photo, the local backup, and the apply and restore runs. Storage is passed in,
 * so the tests use a fake one.
 */
import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type Sharp } from "sharp";
import { isWorthStoring, needsShrinking, PHOTO_QUALITY, PHOTO_RULES, shrinkableType, type EncodedPhotoType } from "../src/images/shrink.lib";

export type StoredObject = {
  bucket: string;
  path: string;
  bytes: number;
  contentType: string;
  /** The stored header value as it is ("max-age=31536000"); written back unchanged. */
  cacheControl: string;
};

export type ObjectStore = {
  read: (object: Pick<StoredObject, "bucket" | "path">) => Promise<Buffer>;
  write: (object: Pick<StoredObject, "bucket" | "path" | "contentType" | "cacheControl">, bytes: Buffer) => Promise<void>;
};

/** sharp's own default: our own files, one at a time, on a desktop (one stored photo is over 100 megapixels). */
const MAX_INPUT_PIXELS = 268_402_689;
const OPEN = { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" } as const;

export const keyOf = (object: Pick<StoredObject, "bucket" | "path">) => `${object.bucket}/${object.path}`;
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

// ── One photo ───────────────────────────────────────────────────────────────

/** Category images share the `logos/` folder but are shown large, so they get the photo size. */
export function maxSideFor(object: Pick<StoredObject, "bucket" | "path">, categoryImages: ReadonlySet<string>): number {
  const isLogo = object.bucket === "sellers" && object.path.startsWith("logos/") && !categoryImages.has(object.path);
  return PHOTO_RULES[isLogo ? "logo" : "catalog"].maxSide;
}

/** The side of the squares whose average colour is compared. */
const TILE = 16;

/**
 * Whether two RGBA images of one size can't be told apart: a mean difference
 * under 1 level of 255, at most 1 pixel in 500 off by more than 16, and no
 * 16 px square whose average colour moved by more than 5 (256 colours can tint a
 * small area, and the colour of a product matters). Colour under transparency
 * doesn't count.
 */
export function looksTheSame(a: Uint8Array, b: Uint8Array, width: number): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  const pixels = a.length / 4;
  const columns = Math.ceil(width / TILE);
  const tiles = columns * Math.ceil(pixels / width / TILE);
  const shift = new Float64Array(tiles * 3);
  const count = new Uint32Array(tiles);
  let total = 0;
  let far = 0;
  for (let pixel = 0; pixel < pixels; pixel++) {
    const i = pixel * 4;
    const tile = Math.floor(pixel / width / TILE) * columns + Math.floor((pixel % width) / TILE);
    const alphaA = a[i + 3]!;
    const alphaB = b[i + 3]!;
    let worst = Math.abs(alphaA - alphaB);
    total += worst;
    for (let c = 0; c < 3; c++) {
      const diff = (a[i + c]! * alphaA - b[i + c]! * alphaB) / 255;
      shift[tile * 3 + c]! += diff;
      total += Math.abs(diff);
      worst = Math.max(worst, Math.abs(diff));
    }
    count[tile]!++;
    if (worst > 16) far++;
  }
  // A strip narrower than a whole square has too few pixels for an average.
  return total / a.length < 1 && far <= pixels / 500 && shift.every((sum, i) => count[Math.floor(i / 3)]! < (TILE * TILE) / 2 || Math.abs(sum) <= 5 * count[Math.floor(i / 3)]!);
}

export type ShrinkResult =
  | { action: "keep"; reason: "format" | "small" | "no_gain" }
  | { action: "shrink"; bytes: Buffer; type: EncodedPhotoType; width: number; height: number; palette: boolean };

/** The same photo in the same format, smaller. Throws when the photo can't be opened. */
export async function shrinkSameFormat(original: Buffer, maxSide: number): Promise<ShrinkResult> {
  const type = shrinkableType(original);
  if (!type) return { action: "keep", reason: "format" };
  const { width = 0, height = 0 } = await sharp(original, OPEN).metadata();
  if (!needsShrinking({ bytes: original.byteLength, width, height }, maxSide)) return { action: "keep", reason: "small" };

  const { data, info } = await sharp(original, OPEN)
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = () => sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });

  let bytes: Buffer;
  let palette = false;
  if (type === "image/jpeg") bytes = await pixels().jpeg({ quality: PHOTO_QUALITY, progressive: true, mozjpeg: true }).toBuffer();
  else if (type === "image/webp") bytes = await pixels().webp({ quality: PHOTO_QUALITY }).toBuffer();
  else {
    bytes = await pixels().png({ compressionLevel: 9 }).toBuffer();
    // 256 colours only when nobody can see it; a photo stays a full-colour PNG.
    const quantised = await pixels().png({ palette: true, quality: 95, compressionLevel: 9, effort: 8 }).toBuffer();
    const rgba = (image: Sharp) => image.ensureAlpha().toColourspace("srgb").raw().toBuffer();
    if (quantised.byteLength < bytes.byteLength && looksTheSame(await rgba(pixels()), await rgba(sharp(quantised)), info.width)) {
      bytes = quantised;
      palette = true;
    }
  }
  if (!isWorthStoring(original.byteLength, bytes.byteLength)) return { action: "keep", reason: "no_gain" };
  return { action: "shrink", bytes, type, width: info.width, height: info.height, palette };
}

// ── The sample of a dry run ─────────────────────────────────────────────────

/** Evenly spread over the sizes of each bucket, and over the buckets by their share of the bytes (at least 5 each). */
export function pickSample(objects: readonly StoredObject[], size: number): StoredObject[] {
  const buckets = [...new Set(objects.map((o) => o.bucket))];
  const all = objects.reduce((sum, o) => sum + o.bytes, 0);
  const spare = Math.max(0, size - 5 * buckets.length);
  return buckets.flatMap((bucket) => {
    const own = objects.filter((o) => o.bucket === bucket).sort((a, b) => a.bytes - b.bytes);
    const share = own.reduce((sum, o) => sum + o.bytes, 0) / all;
    const count = Math.min(own.length, size, 5 + Math.floor(spare * share));
    return Array.from({ length: count }, (_, i) => own[Math.floor(((i + 0.5) * own.length) / count)]!);
  }).slice(0, size);
}

// ── Backup folder ───────────────────────────────────────────────────────────

type BackupEntry = StoredObject & { sha256: string; file: string };
type Progress = { key: string; status: "done" | "kept" | "restored"; before?: number; after?: number; reason?: string };

/** One JSON object per line. A half-written last line (the run was cut) is ignored. */
async function readLines<T>(file: string): Promise<T[]> {
  const text = await readFile(file, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  return text.split("\n").flatMap((line) => {
    try {
      return line ? [JSON.parse(line) as T] : [];
    } catch {
      return [];
    }
  });
}

/** A path segment that is also a file name on Windows. */
const safeSegment = (segment: string) =>
  segment === "." || segment === ".." ? segment.replace(/\./g, "%2E") : segment.replace(/[<>:"|?*\\%\u0000-\u001f]|[. ]$/g, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`);

/**
 * `<dir>/<bucket>/<path>` for every original, `manifest.jsonl` (what each was:
 * type, cache header, checksum) and `progress.jsonl` (what the runs did).
 */
export async function openBackup(dir: string) {
  await mkdir(dir, { recursive: true });
  const manifestFile = path.join(dir, "manifest.jsonl");
  const progressFile = path.join(dir, "progress.jsonl");
  // A line cut off by a crash must not swallow the next one.
  for (const file of [manifestFile, progressFile]) {
    const text = await readFile(file, "utf8").catch(() => "");
    if (text && !text.endsWith("\n")) await appendFile(file, "\n");
  }
  const entries = new Map((await readLines<BackupEntry>(manifestFile)).map((entry) => [keyOf(entry), entry]));
  const progress = new Map((await readLines<Progress>(progressFile)).map((line) => [line.key, line]));

  const readOriginal = async (entry: BackupEntry) => {
    const bytes = await readFile(path.join(dir, entry.file));
    if (sha256(bytes) !== entry.sha256) throw new Error("the backup file does not match its checksum");
    return bytes;
  };

  return {
    entries,
    progress,
    readOriginal,
    /** Saves the original and reads it back before it counts. Never replaces an earlier backup. */
    async save(object: StoredObject, bytes: Buffer): Promise<void> {
      const key = keyOf(object);
      if (entries.has(key)) throw new Error("already backed up");
      const checksum = sha256(bytes);
      let file = [object.bucket, ...object.path.split("/")].map(safeSegment).join("/");
      // Two names that differ only in case are one file on Windows and macOS.
      if (await stat(path.join(dir, file)).then(() => true, () => false)) file = `${file}.${checksum.slice(0, 12)}`;
      const target = path.join(dir, file);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(`${target}.part`, bytes);
      await rename(`${target}.part`, target);
      const entry: BackupEntry = { ...object, bytes: bytes.byteLength, sha256: checksum, file };
      await readOriginal(entry);
      await appendFile(manifestFile, `${JSON.stringify(entry)}\n`);
      entries.set(key, entry);
    },
    async record(line: Progress): Promise<void> {
      await appendFile(progressFile, `${JSON.stringify(line)}\n`);
      progress.set(line.key, line);
    },
  };
}

export type Backup = Awaited<ReturnType<typeof openBackup>>;

// ── Runs ────────────────────────────────────────────────────────────────────

export const MAX_FAILURES_IN_A_ROW = 3;

type RunOptions = { store: ObjectStore; backup: Backup; limit?: number; delayMs?: number; log?: (line: string) => void };
export type RunTotals = { done: number; kept: number; skipped: number; failed: number; before: number; after: number; stopped: boolean };

/** Runs `step` on each item, one at a time, and stops after 3 failures in a row. `step` says whether it used storage. */
async function eachObject<T extends Pick<StoredObject, "bucket" | "path">>(
  items: readonly T[],
  { limit = Infinity, delayMs = 250, log = () => {} }: RunOptions,
  step: (item: T, totals: RunTotals) => Promise<"skipped" | "worked">,
): Promise<RunTotals> {
  const totals: RunTotals = { done: 0, kept: 0, skipped: 0, failed: 0, before: 0, after: 0, stopped: false };
  let worked = 0;
  let inARow = 0;
  for (const item of items) {
    if (worked >= limit) break;
    try {
      if ((await step(item, totals)) === "skipped") {
        totals.skipped++;
        continue;
      }
      inARow = 0;
    } catch (error) {
      totals.failed++;
      inARow++;
      log(`FAILED ${keyOf(item)}: ${errorText(error)}`);
      if (inARow >= MAX_FAILURES_IN_A_ROW) {
        totals.stopped = true;
        log(`Stopped: ${MAX_FAILURES_IN_A_ROW} failures in a row.`);
        break;
      }
    }
    worked++;
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return totals;
}

/** Backs up, overwrites and checks each photo. Run it again with the same backup folder to continue. */
export function applyShrink(objects: readonly StoredObject[], maxSide: (object: StoredObject) => number, options: RunOptions): Promise<RunTotals> {
  const { store, backup, log = () => {} } = options;
  return eachObject(objects, options, async (object, totals) => {
    const key = keyOf(object);
    const earlier = backup.progress.get(key)?.status;
    if (earlier === "done" || earlier === "kept") return "skipped";

    const current = await store.read(object);
    const saved = backup.entries.get(key);
    if (saved && saved.sha256 !== sha256(current)) {
      // An earlier run was cut between the overwrite and its progress line: the original is safe, don't touch it.
      await sharp(current, OPEN).stats();
      await backup.record({ key, status: "done", before: saved.bytes, after: current.byteLength, reason: "resumed" });
      totals.done++;
      totals.before += saved.bytes;
      totals.after += current.byteLength;
      return "worked";
    }

    const result = await shrinkSameFormat(current, maxSide(object));
    if (result.action === "keep") {
      await backup.record({ key, status: "kept", reason: result.reason });
      totals.kept++;
      return "worked";
    }

    if (saved) await backup.readOriginal(saved);
    else await backup.save(object, current);

    try {
      await store.write(object, result.bytes);
      const stored = await store.read(object);
      const { width, height } = await sharp(stored, OPEN).metadata();
      if (sha256(stored) !== sha256(result.bytes) || width !== result.width || height !== result.height) throw new Error("the stored photo is not the one that was sent");
    } catch (error) {
      // The write may have landed: put the original back before reporting it.
      await store.write(object, current).catch((second) => log(`ORIGINAL NOT PUT BACK ${key}: ${errorText(second)} (it is in the backup folder; use --restore)`));
      throw error;
    }
    await backup.record({ key, status: "done", before: current.byteLength, after: result.bytes.byteLength });
    totals.done++;
    totals.before += current.byteLength;
    totals.after += result.bytes.byteLength;
    log(`${key}: ${Math.round(current.byteLength / 1024)} KB -> ${Math.round(result.bytes.byteLength / 1024)} KB`);
    return "worked";
  });
}

/** Puts the originals of a backup folder back, with their own type and cache header. */
export function restoreOriginals(selected: (entry: Pick<StoredObject, "bucket" | "path">) => boolean, options: RunOptions): Promise<RunTotals> {
  const { store, backup, log = () => {} } = options;
  return eachObject([...backup.entries.values()].filter(selected), options, async (entry, totals) => {
    const key = keyOf(entry);
    if (backup.progress.get(key)?.status === "restored") return "skipped";
    const original = await backup.readOriginal(entry);
    await store.write(entry, original);
    if (sha256(await store.read(entry)) !== entry.sha256) throw new Error("the stored photo is not the original");
    await backup.record({ key, status: "restored" });
    totals.done++;
    log(`${key}: restored`);
    return "worked";
  });
}
