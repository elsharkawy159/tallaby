/**
 * One-off (owner request, 2026-12-08): import the catalog of the EasyOrders
 * store gallabyaparty.myeasyorders.com into the Tallaby store `khan-wrd`
 * (owner: the seller moves that store to Tallaby). Reads the JSON the public
 * EasyOrders API returned (fetched beforehand into <dataDir>) and the photos
 * downloaded into <dataDir>/media.
 *
 * Writes the same rows as agentCreateProduct (packages/lib/src/products/
 * agent-products.server.ts): store categories, products (active, untracked
 * stock, added_via 'url'), both translations, size variants in the
 * "Size: M" format with localized labels, and the Tallaby category counters.
 * Photos are uploaded to products/<sellerId>/easyorders-2026-12-08/.
 *
 * Dry run by default (transaction rolled back, no upload). `--apply` uploads,
 * then commits. Refuses to run twice (SKU prefix EO-GP- already present).
 *
 * Usage (from packages/db, with the production env):
 *   node --env-file=../../apps/dashboard/.env scripts/import-easyorders-store-2026-12-08.mjs <dataDir> [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const dataDir = process.argv.slice(2).find((a) => !a.startsWith("--"));
const apply = process.argv.includes("--apply");
const { DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL: SUPA, SUPABASE_SERVICE_ROLE_KEY: KEY } = process.env;
if (!dataDir || !DATABASE_URL || !SUPA || !KEY) {
  console.error("Usage: <dataDir> [--apply]; needs DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const SUBDOMAIN = "khan-wrd";
const STAMP = "easyorders-2026-12-08";
const read = (f) => JSON.parse(fs.readFileSync(path.join(dataDir, f), "utf8"));

const sql = postgres(DATABASE_URL, { max: 1, prepare: false });
class Rollback extends Error {}

// EasyOrders category -> store category names and Tallaby category.
const CATEGORY_MAP = {
  "6b6be28a-b5e5-4979-9bbb-87dc5c36be59": { en: "Casuals", ar: "كاجوال", tallaby: "e1d99918-80d3-40e7-97d7-b3a2d20f4a16" }, // Modest Sets
  "d0ea1e2b-6a5f-49de-b81c-1a4070acd4a3": { en: "Gallabya & Abaya", ar: "جلابيات وعبايات", tallaby: "6e5c0bd1-89c9-4e48-8922-59f6cc5e0245" }, // Abayas
  "82fbd62d-bdbc-40ab-a364-5b2a40e6e3c9": { en: "Home wear", ar: "ملابس بيتي", tallaby: "330621fe-2d36-4886-88a7-9947f38abfa6" }, // Pajamas & Nightgowns
  "cf25cf11-62ee-4ec3-80d0-c5dfddf4d94c": { en: "Jeans", ar: "جينز", tallaby: "cdafc8c9-195e-4283-a254-8ed4d2e4e1a9" }, // Women > Jeans
};
const JACKETS = "68b23406-c50e-47cd-a81f-3c3ca7149752"; // Women > Jackets & Coats

// Arabic title (EasyOrders) -> English title.
const EN = {
  "عبايه بليزر مطرزه": "Embroidered Blazer Abaya",
  "عبايه كحلي فراشه": "Navy Butterfly Abaya",
  "عبايه اوبن قطعتين مارون": "Maroon Two-Piece Open Abaya",
  "ست حريمي قطعيتن": "Women's Two-Piece Set",
  "بنطلون جينز": "Jeans",
  "بدله فورمال": "Formal Suit",
  "بيجامه": "Pajamas",
  "سوت حريمي قطعتين": "Women's Two-Piece Suit",
  "ست كامله قطعتين": "Two-Piece Full Set",
  "عبايه قطيفه تطريز كامل": "Fully Embroidered Velvet Abaya",
  "عبايه بليزر تطريز اوكسديه": "Blazer Abaya with Oxidized Embroidery",
  "عبايه اوبن قطعتين": "Two-Piece Open Abaya",
  "استقبال صيفي كتان مطرز": "Embroidered Linen Summer Hostess Gown",
  "عبايه قطيفه مطرزه بالكامل مقاس 1 (وردات)": "Fully Embroidered Velvet Abaya, Size 1 (Roses)",
  "عبايه قطيفه تطريز بالكامل مقاس 2": "Fully Embroidered Velvet Abaya, Size 2",
  "عبايه تطريز زهره اللوتس": "Lotus Embroidered Abaya",
  "عبايه حرير تطريز بارز": "Silk Abaya with Raised Embroidery",
  "عبايه قطيفه تطريز بالكامل مقاس 1": "Fully Embroidered Velvet Abaya, Size 1",
  "عبايه قطيفه تطريز كامل كورازيه مقاس 1": "Fully Embroidered Corsage Velvet Abaya, Size 1",
  "بدله فورمال قطعتين": "Two-Piece Formal Suit",
  "بدله فورمال كت": "Cropped Formal Suit",
  "جاكيت": "Jacket",
  "ست نابايون": "Nabayon Set",
  "جاكت قطيفه كت": "Cropped Velvet Jacket",
  "فل ست": "Full Set",
  "ترنش كوت كتان": "Linen Trench Coat",
  "جاكت جبردين مقلم": "Striped Gabardine Jacket",
  "بنطلون": "Pants",
  "عبايه تطريز كامل": "Fully Embroidered Abaya",
  "عبايه استقبال تطريز كامل": "Fully Embroidered Hostess Abaya",
  "ثوب مطرز بالكامل قطعتين": "Two-Piece Fully Embroidered Thobe",
};
const norm = (s) => s.trim().replace(/\s+/g, " ");

// Sizes read from the product pages (the API returns no size names).
const SIZES = {
  suit: [ { en: "M", ar: "ميديم" }, { en: "L", ar: "لارج" }, { en: "XL", ar: "اكس لارج" } ],
  jeans: ["30", "32", "34", "36", "38"].map((s) => ({ en: s, ar: s })),
};

const slugify = (t) => t.normalize("NFKD").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const plain = (html) => (html ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const clip = (t, n) => (t.length <= n ? t : `${t.slice(0, n - 1).trim()}…`);

async function upload(file, key) {
  const body = fs.readFileSync(path.join(dataDir, "media", file));
  const type = file.endsWith(".png") ? "image/png" : file.endsWith(".webp") ? "image/webp" : "image/jpeg";
  const res = await fetch(`${SUPA}/storage/v1/object/products/${key}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, apikey: KEY, "Content-Type": type, "x-upsert": "true", "Cache-Control": "max-age=31536000" },
    body,
  });
  if (!res.ok) throw new Error(`upload ${key} failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

try {
  const [store] = await sql`select id, seller_id from stores where subdomain = ${SUBDOMAIN} and deleted_at is null`;
  if (!store) throw new Error("Store not found.");
  const sellerId = store.seller_id;

  const all = read("full.json");
  const variantsOf = new Map(read("var.json").map((p) => [p.id, p.variants ?? []]));
  const categoryOf = new Map();
  for (const eoCat of Object.keys(CATEGORY_MAP)) for (const p of read(`cat-${eoCat}.json`)) categoryOf.set(p.id, eoCat);
  // Oldest EasyOrders position first, so the newest-first store order matches EasyOrders' "position desc".
  const items = [...all].sort((a, b) => a.position - b.position);

  const plan = items.map((p, i) => {
    const eoCat = categoryOf.get(p.id);
    if (!eoCat) throw new Error(`No category for ${p.id}`);
    const ar = norm(p.name);
    const en = EN[ar];
    if (!en) throw new Error(`No English title for "${ar}"`);
    const photos = (p.images?.length ? p.images : [p.thumb]).filter(Boolean).map((u) => path.basename(u));
    if (!photos.length) throw new Error(`No photo for ${ar}`);
    for (const f of photos) if (!fs.existsSync(path.join(dataDir, "media", f))) throw new Error(`Missing file ${f}`);
    const variants = variantsOf.get(p.id) ?? [];
    const sizes = variants.length === 3 ? SIZES.suit : variants.length === 5 ? SIZES.jeans : variants.length ? null : [];
    if (sizes === null) throw new Error(`Unexpected variant count for ${ar}`);
    const tallaby = /^(جاكيت|جاكت|ترنش)/.test(ar) ? JACKETS : CATEGORY_MAP[eoCat].tallaby;
    const desc = plain(p.description);
    return { eo: p, ar, en, photos, sizes, eoCat, tallaby, desc, sku: `EO-GP-${String(i + 1).padStart(3, "0")}`, price: Number(p.price) };
  });
  const keyOf = (f) => `${sellerId}/${STAMP}/${f}`;
  const files = [...new Set(plan.flatMap((x) => x.photos))];
  console.log(`store ${store.id}; products ${plan.length}; photos ${files.length}; with sizes ${plan.filter((x) => x.sizes.length).length}`);

  if (apply) {
    for (let i = 0; i < files.length; i += 6) await Promise.all(files.slice(i, i + 6).map((f) => upload(f, keyOf(f))));
    console.log(`uploaded ${files.length} photos`);
  }

  await sql.begin(async (tx) => {
    const [dupe] = await tx`select count(*)::int n from products where seller_id = ${sellerId} and sku like 'EO-GP-%'`;
    if (dupe.n) throw new Error(`Already imported (${dupe.n} EO-GP- products).`);
    await tx`select set_config('tallaby.stock_reason', 'edit', true), set_config('tallaby.stock_actor', ${sellerId}, true),
                    set_config('tallaby.stock_order_id', '', true), set_config('tallaby.stock_store_id', ${store.id}, true)`;

    // Store categories (main level), after the seller's own ones; reuse a same-name one.
    const storeCat = new Map();
    const [{ p: startPos }] = await tx`select coalesce(max(position), -1) + 1 as p from seller_product_categories where store_id = ${store.id}`;
    let pos = Number(startPos);
    const thumbs = new Map(read("cats.json").map((c) => [c.id, c.thumb]));
    for (const eoCat of ["6b6be28a-b5e5-4979-9bbb-87dc5c36be59", "d0ea1e2b-6a5f-49de-b81c-1a4070acd4a3", "82fbd62d-bdbc-40ab-a364-5b2a40e6e3c9", "cf25cf11-62ee-4ec3-80d0-c5dfddf4d94c"]) {
      const c = CATEGORY_MAP[eoCat];
      const [hit] = await tx`select id from seller_product_categories where store_id = ${store.id} and parent_id is null and lower(btrim(name)) = lower(${c.en})`;
      if (hit) { storeCat.set(eoCat, hit.id); continue; }
      const thumb = path.basename(thumbs.get(eoCat));
      const imageUrl = `${SUPA}/storage/v1/object/public/products/${keyOf(thumb)}`;
      if (apply) await upload(thumb, keyOf(thumb));
      const [row] = await tx`insert into seller_product_categories (seller_id, store_id, name, name_ar, image_url, position)
                             values (${sellerId}, ${store.id}, ${c.en}, ${c.ar}, ${imageUrl}, ${pos++}) returning id`;
      storeCat.set(eoCat, row.id);
    }

    const counts = new Map();
    let t0 = Date.now() - plan.length * 1000;
    for (const x of plan) {
      const price = { base: x.price, list: x.price, final: x.price, discountType: null, discountValue: null, discountEndsAt: null };
      const images = x.photos.map(keyOf);
      const createdAt = new Date((t0 += 1000));
      const [prod] = await tx`
        insert into products ${tx({
          seller_id: sellerId, store_id: store.id, category_id: x.tallaby, seller_category_id: storeCat.get(x.eoCat),
          sku: x.sku, quantity: "0", track_stock: false, images: tx.json(images), videos: tx.json([]), price: tx.json(price),
          status: "active", added_via: "url", condition: "new", free_delivery: false, created_at: createdAt, updated_at: createdAt,
        })} returning id`;
      let slug = slugify(x.en) || `product-${prod.id.slice(0, 8)}`;
      const [taken] = await tx`select 1 from product_translations where slug = ${slug} limit 1`;
      if (taken) slug = `${slug}-${prod.id.slice(0, 6)}`;
      for (const locale of ["en", "ar"]) {
        const title = locale === "en" ? x.en : x.ar;
        const description = locale === "ar" && x.desc ? `<p>${x.desc.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>` : null;
        await tx`insert into product_translations ${tx({
          product_id: prod.id, locale, title, slug, description, content: null, bullet_points: tx.json([]),
          meta_title: clip(title, 60), meta_description: description ? clip(x.desc, 160) : null, meta_keywords: [],
        })}`;
      }
      for (const [i, s] of x.sizes.entries()) {
        await tx`insert into product_variants ${tx({
          product_id: prod.id, title: s.en, price: tx.json({ base: x.price, list: x.price, final: x.price, discountType: null, discountValue: null }),
          stock: 0, sku: `${x.sku}-${i + 1}`, image_url: i === 0 ? images[0] : null, images: i === 0 ? tx.json(images) : null,
          is_default: i === 0, position: i + 1, option1: `Size: ${s.en}`,
          localized: tx.json({ en: { title: s.en, option1: `Size: ${s.en}` }, ar: { title: s.ar, option1: `المقاس: ${s.ar}` }, optionMeta: [{ kind: "size" }] }),
        })}`;
      }
      counts.set(x.tallaby, (counts.get(x.tallaby) ?? 0) + 1);
    }
    for (const [id, n] of counts) await tx`update categories set product_count = product_count + ${n} where id = ${id}`;

    const [after] = await tx`select (select count(*)::int from products where store_id = ${store.id} and deleted_at is null) products,
                                    (select count(*)::int from product_variants v join products p on p.id = v.product_id where p.store_id = ${store.id}) variants,
                                    (select count(*)::int from seller_product_categories where store_id = ${store.id}) categories`;
    console.log(JSON.stringify({ storeCategories: Object.fromEntries([...storeCat].map(([k, v]) => [CATEGORY_MAP[k].en, v])), targetAfter: after }));
    if (!apply) throw new Rollback();
  });
  console.log("APPLIED.");
} catch (e) {
  if (e instanceof Rollback) console.log("Dry run: rolled back, nothing changed.");
  else { console.error(e.message); process.exitCode = 1; }
} finally {
  await sql.end();
}
