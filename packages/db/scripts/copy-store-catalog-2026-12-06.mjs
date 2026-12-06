/**
 * One-off (owner request, 2026-12-06): copy the live catalog of one store into
 * another store, possibly of another seller: store categories (with their tree
 * and images), store brands, products (not in Trash) with their translations,
 * photos and manual category order. Every photo is copied in storage into the
 * target seller's own folder, so the copy never depends on the source seller.
 *
 * Not copied: reviews, questions, orders, carts, AI prompts, stock history
 * (the stock trigger writes one 'copy' movement per tracked product).
 * Brands and categories that already exist in the target (same name, same
 * parent) are reused. A SKU already used in the target (even in Trash) gets
 * "-1" (then "-2", ...) appended.
 *
 * Dry run by default: checks every photo and runs the inserts in a
 * transaction that is ROLLED BACK. `--apply` copies the photos, then commits.
 * Refuses to run twice: aborts if the target already has a live product with
 * a source SKU.
 *
 * Usage (from packages/db, with the production env):
 *   node --env-file=../../apps/dashboard/.env scripts/copy-store-catalog-2026-12-06.mjs <from-subdomain> <to-subdomain> [--apply]
 */
import postgres from "postgres";

const [from, to] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const apply = process.argv.includes("--apply");
const { DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL: SUPA, SUPABASE_SERVICE_ROLE_KEY: KEY } = process.env;
if (!from || !to || !DATABASE_URL || !SUPA || !KEY) {
  console.error("Usage: <from-subdomain> <to-subdomain> [--apply]; needs DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const sql = postgres(DATABASE_URL, { max: 1, prepare: false });
class Rollback extends Error {}

const stamp = "copy-2026-12-06";
const publicPrefix = `${SUPA}/storage/v1/object/public/`;

async function storageCopy(bucket, sourceKey, destinationKey) {
  const res = await fetch(`${SUPA}/storage/v1/object/copy`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ bucketId: bucket, sourceKey, destinationKey }),
  });
  if (res.ok) return "copied";
  const body = await res.text();
  if (/already exists|Duplicate/i.test(body)) return "exists";
  throw new Error(`copy ${bucket}/${sourceKey} failed: ${res.status} ${body.slice(0, 200)}`);
}

async function storageExists(bucket, key) {
  const res = await fetch(`${publicPrefix}${bucket}/${encodeURI(key)}`, { method: "HEAD" });
  return res.ok;
}

try {
  const stores = await sql`select id, seller_id, subdomain from stores where subdomain in (${from}, ${to})`;
  const src = stores.find((s) => s.subdomain === from);
  const dst = stores.find((s) => s.subdomain === to);
  if (!src || !dst || src.id === dst.id) throw new Error("Both stores must exist and differ.");
  console.log(`from ${from} (${src.id}, seller ${src.seller_id}) -> ${to} (${dst.id}, seller ${dst.seller_id})`);

  const products = await sql`select * from products where store_id = ${src.id} and deleted_at is null order by created_at, id`;
  const cats = await sql`select * from seller_product_categories where store_id = ${src.id}`;
  const brands = await sql`select * from seller_product_brands where store_id = ${src.id}`;

  // ── Photo plan: products bucket paths and sellers bucket public URLs. ──
  const files = new Map(); // "bucket\u0000oldKey" -> { bucket, oldKey, newKey }
  const planKey = (bucket, oldKey) => {
    const k = `${bucket}\u0000${oldKey}`;
    if (!files.has(k)) {
      const prefix = bucket === "products" ? `${src.seller_id}/` : null;
      let newKey;
      if (bucket === "products") {
        if (!oldKey.startsWith(prefix)) throw new Error(`Unexpected product photo path: ${oldKey}`);
        newKey = `${dst.seller_id}/${stamp}/${oldKey.slice(prefix.length).replaceAll("/", "-")}`;
      } else {
        const m = oldKey.match(/^(logos|banners)\/([^/]+)\/(.+)$/);
        if (!m || m[2] !== src.seller_id) throw new Error(`Unexpected sellers bucket path: ${oldKey}`);
        newKey = `${m[1]}/${dst.seller_id}/${stamp}-${m[3].replaceAll("/", "-")}`;
      }
      files.set(k, { bucket, oldKey, newKey });
    }
    return files.get(k).newKey;
  };
  const mapUrl = (url) => {
    if (!url) return url;
    if (!url.startsWith(publicPrefix)) return url; // external link: keep as is
    const rest = url.slice(publicPrefix.length);
    const bucket = rest.slice(0, rest.indexOf("/"));
    const key = decodeURI(rest.slice(bucket.length + 1));
    return `${publicPrefix}${bucket}/${planKey(bucket, key)}`;
  };
  const mapImages = (arr) =>
    (arr ?? []).map((p) => (/^https?:/.test(p) ? mapUrl(p) : planKey("products", p)));

  const newImages = new Map(products.map((p) => [p.id, mapImages(p.images)]));
  const newVideos = new Map(products.map((p) => [p.id, p.videos ? mapImages(p.videos) : p.videos]));
  const catImage = new Map(cats.map((c) => [c.id, mapUrl(c.image_url)]));
  const brandLogo = new Map(brands.map((b) => [b.id, mapUrl(b.logo_url)]));

  let missing = 0;
  for (const f of files.values()) if (!(await storageExists(f.bucket, f.oldKey))) { missing++; console.warn(`missing source file ${f.bucket}/${f.oldKey}`); }
  console.log(`files to copy: ${files.size}, missing at source: ${missing}`);
  if (missing) throw new Error("Some source files are missing; nothing changed.");

  if (apply) {
    const tally = { copied: 0, exists: 0 };
    for (const f of files.values()) tally[await storageCopy(f.bucket, f.oldKey, f.newKey)]++;
    console.log(`storage: ${tally.copied} copied, ${tally.exists} already there`);
  }

  await sql.begin(async (tx) => {
    const dupe = await tx`
      select count(*)::int n from products
      where store_id = ${dst.id} and deleted_at is null and sku in ${tx(products.map((p) => p.sku).filter(Boolean))}`;
    if (dupe[0].n > 0) throw new Error(`Target already has ${dupe[0].n} live products with source SKUs; already copied?`);

    await tx`select set_config('tallaby.stock_reason', 'copy', true), set_config('tallaby.stock_actor', '', true),
                    set_config('tallaby.stock_order_id', '', true), set_config('tallaby.stock_store_id', ${dst.id}, true)`;

    // Brands: reuse by name, else insert.
    const brandMap = new Map();
    let brandsNew = 0;
    for (const b of brands) {
      const [hit] = await tx`select id from seller_product_brands where store_id = ${dst.id} and lower(btrim(name)) = lower(btrim(${b.name}))`;
      if (hit) { brandMap.set(b.id, hit.id); continue; }
      const [row] = await tx`
        insert into seller_product_brands (seller_id, store_id, name, name_ar, logo_url, position)
        values (${dst.seller_id}, ${dst.id}, ${b.name}, ${b.name_ar}, ${brandLogo.get(b.id)}, ${b.position}) returning id`;
      brandMap.set(b.id, row.id); brandsNew++;
    }

    // Categories: parents first; reuse a same-name sibling, else insert.
    const catMap = new Map();
    let catsNew = 0;
    let pending = [...cats];
    while (pending.length) {
      const ready = pending.filter((c) => !c.parent_id || catMap.has(c.parent_id));
      if (!ready.length) throw new Error("Category tree has a parent outside the source store.");
      for (const c of ready) {
        const parent = c.parent_id ? catMap.get(c.parent_id) : null;
        const [hit] = await tx`
          select id from seller_product_categories
          where store_id = ${dst.id} and parent_id is not distinct from ${parent} and lower(btrim(name)) = lower(btrim(${c.name}))`;
        if (hit) { catMap.set(c.id, hit.id); continue; }
        const [row] = await tx`
          insert into seller_product_categories (seller_id, store_id, name, name_ar, image_url, position, parent_id)
          values (${dst.seller_id}, ${dst.id}, ${c.name}, ${c.name_ar}, ${catImage.get(c.id)}, ${c.position}, ${parent}) returning id`;
        catMap.set(c.id, row.id); catsNew++;
      }
      pending = pending.filter((c) => !catMap.has(c.id));
    }

    // Products: same columns, new id/store/seller/taxonomy/photos, fresh counters.
    const used = new Set((await tx`select sku from products where store_id = ${dst.id} and sku is not null`).map((r) => r.sku));
    const skip = new Set(["id", "store_id", "seller_id", "seller_category_id", "seller_brand_id", "images", "videos", "sku",
      "created_at", "updated_at", "average_rating", "review_count", "total_questions", "deleted_at", "deleted_by",
      "trashed_status", "purged_at", "out_of_stock_hidden_at"]);
    const cols = Object.keys(products[0] ?? {}).filter((c) => !skip.has(c));
    const productMap = new Map();
    let skuRenamed = 0;
    for (const p of products) {
      let sku = p.sku;
      if (sku && used.has(sku)) { let i = 1; while (used.has(`${p.sku}-${i}`)) i++; sku = `${p.sku}-${i}`; skuRenamed++; }
      if (sku) used.add(sku);
      const row = Object.fromEntries(cols.map((c) => [c, p[c]]));
      Object.assign(row, {
        store_id: dst.id, seller_id: dst.seller_id,
        seller_category_id: p.seller_category_id ? catMap.get(p.seller_category_id) : null,
        seller_brand_id: p.seller_brand_id ? brandMap.get(p.seller_brand_id) : null,
        images: newImages.get(p.id), videos: newVideos.get(p.id), sku,
        average_rating: 0, review_count: 0, total_questions: 0,
      });
      for (const k of ["images", "videos", "price", "dimensions", "customer_fields", "page_options"])
        if (row[k] != null) row[k] = tx.json(row[k]);
      const [ins] = await tx`insert into products ${tx(row)} returning id`;
      productMap.set(p.id, ins.id);
    }

    // Translations.
    const tr = await tx`select * from product_translations where product_id in ${tx(products.map((p) => p.id))}`;
    for (const t of tr) {
      const { id, product_id, created_at, ...rest } = t;
      if (rest.bullet_points != null) rest.bullet_points = tx.json(rest.bullet_points);
      await tx`insert into product_translations ${tx({ ...rest, product_id: productMap.get(product_id) })}`;
    }

    // Manual product order inside categories.
    const pos = await tx`select * from seller_category_product_positions where product_id in ${tx(products.map((p) => p.id))}`;
    for (const r of pos) {
      const cat = catMap.get(r.seller_category_id);
      if (!cat) continue;
      await tx`insert into seller_category_product_positions (seller_category_id, product_id, seller_id, position)
               values (${cat}, ${productMap.get(r.product_id)}, ${dst.seller_id}, ${r.position}) on conflict do nothing`;
    }

    // Tallaby category counters (as in 0163): each new active product counts once.
    await tx`
      update categories c set product_count = c.product_count + x.n
      from (select category_id, count(*)::int n from products where id in ${tx([...productMap.values()])} and status = 'active' group by 1) x
      where c.id = x.category_id`;

    const [after] = await tx`
      select (select count(*)::int from products where store_id = ${dst.id} and deleted_at is null) products,
             (select count(*)::int from seller_product_categories where store_id = ${dst.id}) categories,
             (select count(*)::int from seller_product_brands where store_id = ${dst.id}) brands`;
    console.log(JSON.stringify({ productsCopied: productMap.size, translations: tr.length, positions: pos.length,
      brandsNew, brandsReused: brands.length - brandsNew, catsNew, catsReused: cats.length - catsNew, skuRenamed,
      targetAfter: after }));
    if (!apply) throw new Rollback();
  });
  console.log("APPLIED.");
} catch (e) {
  if (e instanceof Rollback) console.log("Dry run: rolled back, nothing changed.");
  else { console.error(e.message); process.exitCode = 1; }
} finally {
  await sql.end();
}
