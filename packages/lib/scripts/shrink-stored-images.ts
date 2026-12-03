/**
 * One-off: makes the photos that were stored before uploads were shrunk smaller
 * (docs/egress-audit.md §9). Buckets `products`, `sellers` (logos and banners)
 * and `store-media`; only JPEG, PNG and WebP files over 500 KB. The path, name,
 * content type and cache header stay the same (the URLs are stored in many
 * places), so a JPEG stays a JPEG, a PNG a PNG and a WebP a WebP. Longest side
 * 2,000 px, logos 1,000 px. GIF, SVG, AVIF and animated files are not touched,
 * and a photo that wouldn't get 10% smaller keeps its original.
 *
 * Dry run by default: lists counts and sizes, encodes a sample of at most 60
 * real photos in memory for the estimate, and writes nothing, here or there.
 *
 *   cd packages/lib
 *   npx tsx --env-file=<env file> scripts/shrink-stored-images.ts [--sample 60]
 *   npx tsx --env-file=<env file> scripts/shrink-stored-images.ts --apply --backup-dir <dir>
 *   npx tsx --env-file=<env file> scripts/shrink-stored-images.ts --restore --backup-dir <dir>
 *
 * `--bucket <name>`, `--prefix <path start>` and `--limit <n>` narrow any run;
 * `--delay <ms>` is the pause between files (default 250). Needs
 * NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and (except for --restore)
 * DATABASE_URL of the same project. THE LOCAL ENV FILES POINT AT PRODUCTION:
 * `--apply` and `--restore` there need the owner's go-ahead (CLAUDE.md rule 4).
 *
 * `--apply` saves each original in `--backup-dir` under its bucket path, reads it
 * back, overwrites the object, then downloads it again and checks it. It stops
 * after 3 failures in a row. Run it again with the same folder to continue
 * (`progress.jsonl`). Keep the folder: it is the only copy of the originals.
 * It downloads every file once and every changed file twice, which counts as
 * Supabase egress.
 *
 * WHEN THE SAVING SHOWS. The files are served with a one-year cache header, so a
 * copy that is already cached stays in use until it expires:
 * - Supabase's CDN (Cloudflare). On the Pro plan (Smart CDN) an overwritten file
 *   is dropped from the CDN by itself within about a minute. Without it, or to
 *   be sure, purge by URL, one call per file in `progress.jsonl`:
 *     curl -X DELETE "$NEXT_PUBLIC_SUPABASE_URL/storage/v1/cdn/<bucket>/<path>" \
 *       -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY"
 *   (or `.../cdn/<bucket>` for the whole bucket; both need the Pro plan).
 * - If one of our own Cloudflare zones ever sits in front: Caching > Configuration
 *   > Custom purge > URL, 30 URLs a call through the API.
 * - Visitors' browsers and Meta's, Google's and WhatsApp's own copies can't be
 *   purged; they keep the old (larger, same-looking) photo until it expires.
 * - The apps' resized `next/image` copies stay valid: they show the same photo.
 * `media_assets.bytes/width/height` (the sizes the media library shows) are not
 * updated.
 */
import { parseArgs } from "node:util";
import postgres from "postgres";
import { applyShrink, keyOf, maxSideFor, openBackup, pickSample, restoreOriginals, shrinkSameFormat, type ObjectStore, type RunTotals, type StoredObject } from "./shrink-stored-images.lib";

const BUCKETS = ["products", "sellers", "store-media"];
const MIN_BYTES = 500 * 1024;
const MAX_SAMPLE = 60;

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function readNumber(name: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) fail(`--${name} must be a whole number.`);
  return number;
}

function supabaseStore(url: string, key: string): ObjectStore {
  const address = (kind: string, { bucket, path }: { bucket: string; path: string }) =>
    `${url}/storage/v1/${kind}/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
  const headers = { authorization: `Bearer ${key}`, apikey: key };
  const send = async (target: string, init: RequestInit) => {
    const response = await fetch(target, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`${init.method} answered ${response.status}`);
    return response;
  };
  return {
    // A new `cacheNonce` each time, so the CDN can't answer with an older copy.
    read: async (object) =>
      Buffer.from(await (await send(`${address("object/authenticated", object)}?cacheNonce=${Date.now()}`, { method: "GET", headers })).arrayBuffer()),
    write: async (object, bytes) => {
      await send(address("object", object), {
        method: "POST",
        headers: { ...headers, "content-type": object.contentType, "cache-control": object.cacheControl, "x-upsert": "true" },
        body: new Uint8Array(bytes),
      });
    },
  };
}

/** The photos over the size, and the category images among the logos, read in one read-only transaction. */
async function listObjects(databaseUrl: string, buckets: string[], prefix: string) {
  const sql = postgres(databaseUrl, { prepare: false, max: 1 });
  try {
    return await sql.begin("read only", async (tx) => {
      const rows = await tx<{ bucket: string; path: string; bytes: string; contentType: string; cacheControl: string | null }[]>`
        SELECT bucket_id AS bucket, name AS path, metadata->>'size' AS bytes, metadata->>'mimetype' AS "contentType", metadata->>'cacheControl' AS "cacheControl"
        FROM storage.objects
        WHERE bucket_id = ANY(${buckets})
          AND (metadata->>'size')::bigint > ${MIN_BYTES}
          AND metadata->>'mimetype' IN ('image/jpeg', 'image/jpg', 'image/png', 'image/webp')
          AND (bucket_id <> 'sellers' OR name LIKE 'logos/%' OR name LIKE 'banners/%')
          AND starts_with(name, ${prefix})
        ORDER BY (metadata->>'size')::bigint DESC, bucket_id, name`;
      const categories = await tx<{ url: string }[]>`SELECT image_url AS url FROM seller_product_categories WHERE image_url LIKE '%/sellers/logos/%'`;
      return {
        objects: rows.map((row): StoredObject => ({ ...row, bytes: Number(row.bytes), cacheControl: row.cacheControl ?? "max-age=3600" })),
        categoryImages: new Set(categories.map(({ url }) => decodeURIComponent(url.slice(url.indexOf("/sellers/logos/") + "/sellers/".length).split("?")[0]!))),
      };
    });
  } finally {
    await sql.end();
  }
}

async function dryRun(objects: StoredObject[], maxSide: (object: StoredObject) => number, store: ObjectStore, sampleSize: number) {
  const groups = new Map<string, { files: number; bytes: number }>();
  for (const object of objects) {
    const group = groups.get(`${object.bucket} ${object.contentType}`) ?? { files: 0, bytes: 0 };
    groups.set(`${object.bucket} ${object.contentType}`, { files: group.files + 1, bytes: group.bytes + object.bytes });
  }
  console.log(`\nFiles over ${MIN_BYTES / 1024} KB:`);
  for (const [name, group] of [...groups].sort()) console.log(`  ${name}: ${group.files} files, ${mb(group.bytes)}`);
  console.log(`  total: ${objects.length} files, ${mb(objects.reduce((sum, o) => sum + o.bytes, 0))}`);

  const sample = pickSample(objects, sampleSize);
  console.log(`\nSample: ${sample.length} files, ${mb(sample.reduce((sum, o) => sum + o.bytes, 0))} to download. KB before -> after:`);
  const results: { object: StoredObject; after: number }[] = [];
  let failures = 0;
  for (const object of sample) {
    try {
      const original = await store.read(object);
      const result = await shrinkSameFormat(original, maxSide(object));
      const after = result.action === "shrink" ? result.bytes.byteLength : object.bytes;
      results.push({ object, after });
      const note = result.action === "shrink" ? `${result.type.slice(6)} ${result.width}x${result.height}${result.palette ? " 256 colours" : ""}` : `kept (${result.reason})`;
      // Names can hold a seller's words; the folder and size say enough.
      console.log(`  ${object.bucket}/${object.path.split("/")[0]!.slice(0, 8)}: ${Math.round(object.bytes / 1024)} -> ${Math.round(after / 1024)} ${note}`);
      failures = 0;
    } catch (error) {
      console.log(`  ${object.bucket}: could not be opened (${error instanceof Error ? error.message.split("\n")[0] : error})`);
      if (++failures >= 3) fail("Stopped: 3 failures in a row.");
    }
  }

  console.log("\nEstimate from the sample:");
  let before = 0;
  let after = 0;
  for (const bucket of new Set(objects.map((o) => o.bucket))) {
    const own = results.filter(({ object }) => object.bucket === bucket);
    const total = objects.filter((o) => o.bucket === bucket).reduce((sum, o) => sum + o.bytes, 0);
    if (!own.length) continue;
    const ratio = own.reduce((sum, r) => sum + r.after, 0) / own.reduce((sum, r) => sum + r.object.bytes, 0);
    before += total;
    after += total * ratio;
    console.log(`  ${bucket}: ${mb(total)} -> about ${mb(total * ratio)} (${Math.round((1 - ratio) * 100)}% less, ${own.filter((r) => r.after < r.object.bytes).length} of ${own.length} sampled files change)`);
  }
  console.log(`  total: ${mb(before)} -> about ${mb(after)}`);
  console.log("\nDry run: nothing was written. Run with --apply --backup-dir <dir> to do it.");
}

function report(totals: RunTotals) {
  console.log(`\n${totals.done} done, ${totals.kept} kept as they are, ${totals.skipped} skipped (done before), ${totals.failed} failed.`);
  if (totals.before) console.log(`${mb(totals.before)} -> ${mb(totals.after)}`);
  if (totals.failed) process.exitCode = 1;
}

async function main() {
  const { values } = parseArgs({
    options: {
      apply: { type: "boolean", default: false },
      restore: { type: "boolean", default: false },
      "backup-dir": { type: "string" },
      bucket: { type: "string" },
      prefix: { type: "string", default: "" },
      limit: { type: "string" },
      delay: { type: "string" },
      sample: { type: "string" },
    },
  });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const databaseUrl = process.env.DATABASE_URL;
  const dir = values["backup-dir"];
  const limit = readNumber("limit", values.limit);
  const delayMs = readNumber("delay", values.delay);
  const sampleSize = Math.min(MAX_SAMPLE, readNumber("sample", values.sample) ?? MAX_SAMPLE);
  if (!url || !key) fail("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  if (values.apply && values.restore) fail("Use --apply or --restore, not both.");
  if ((values.apply || values.restore) && !dir) fail("--apply and --restore need --backup-dir <dir>.");
  if (values.bucket && !BUCKETS.includes(values.bucket)) fail(`--bucket must be one of ${BUCKETS.join(", ")}.`);

  const host = new URL(url).hostname;
  console.log(`Project: ${host}\nMode: ${values.apply ? "APPLY (overwrites files)" : values.restore ? "RESTORE (overwrites files)" : "dry run (reads only)"}`);
  const store = supabaseStore(url, key);
  const log = (line: string) => console.log(line);

  if (values.restore) {
    const backup = await openBackup(dir!);
    if (!backup.entries.size) fail("That folder holds no backup.");
    const selected = (entry: { bucket: string; path: string }) => (!values.bucket || entry.bucket === values.bucket) && entry.path.startsWith(values.prefix);
    return report(await restoreOriginals(selected, { store, backup, limit, delayMs, log }));
  }

  if (!databaseUrl) fail("Set DATABASE_URL (the file list is read from storage.objects).");
  if (!databaseUrl.includes(host.split(".")[0]!)) fail("DATABASE_URL is not the database of this Supabase project.");
  const { objects, categoryImages } = await listObjects(databaseUrl, values.bucket ? [values.bucket] : BUCKETS, values.prefix);
  if (!objects.length) return console.log("No files match.");
  const maxSide = (object: StoredObject) => maxSideFor(object, categoryImages);

  if (!values.apply) return dryRun(limit === undefined ? objects : objects.slice(0, limit), maxSide, store, sampleSize);
  const backup = await openBackup(dir!);
  console.log(`${objects.length} files; the first is ${keyOf(objects[0]!)}.`);
  report(await applyShrink(objects, maxSide, { store, backup, limit, delayMs, log }));
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
