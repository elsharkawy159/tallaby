/**
 * One-off (owner request, 2026-12-08): give the store `khan-wrd` the design and
 * home page content of gallabyaparty.myeasyorders.com (the seller's store on
 * EasyOrders; its catalog came in with
 * packages/db/scripts/import-easyorders-store-2026-12-08.mjs).
 *
 * Writes the drafts through the same functions the Admin builder uses
 * (saveStoreDesignSystem, saveStoreChrome, saveStorePageDraft: validated,
 * Liquid checked and cleaned), then publishes with publishStoreSite (as Admin's
 * Publish) and purges the storefront cache (invalidateStoreSite's tags).
 * The home page becomes seven Liquid code sections; the header keeps its
 * design with the EasyOrders announcement messages on a primary-colour bar.
 *
 * Dry run by default (validates only). `--apply` uploads the media, saves,
 * publishes and purges.
 *
 * Usage (from packages/lib):
 *   npx tsx --env-file=../../apps/dashboard/.env scripts/khan-wrd-easyorders-design-2026-12-08.ts <mediaDir> [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { storeDesignSystems, storePages, stores } from "@workspace/db/schema";
import { storeSectionRegistry } from "@workspace/store-sections/render";
import { validatePageContent } from "@workspace/store-sections/config";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { publishStoreSite, saveStoreChrome, saveStoreDesignSystem, saveStorePageDraft } from "../src/store-sites/server";

const mediaDir = process.argv.slice(2).find((a) => !a.startsWith("--"));
const apply = process.argv.includes("--apply");
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!mediaDir || !SUPA || !KEY || !process.env.DATABASE_URL) {
  console.error("Usage: <mediaDir> [--apply]; needs DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const SUBDOMAIN = "khan-wrd";
const STAMP = "easyorders-2026-12-08/site";
const ALLOWED = storeSectionRegistry.allowedSections();
const L = (ar: string, en: string) => ({ ar, en });

const MEDIA = {
  heroDt: "1795303922630912251.jpg",
  heroMb: "1795303931080884318.jpg",
  videoDt: "1795372985426092202.mp4",
  videoMb: "1795372992457157600.mp4",
  editorial: "1794953897015063192.jpg",
  newsletter: "1789494825829901601.webp",
};

async function upload(sellerId: string, file: string): Promise<string> {
  const key = `${sellerId}/${STAMP}/${file}`;
  const url = `${SUPA}/storage/v1/object/public/products/${key}`;
  if (!apply) return url;
  const type = file.endsWith(".mp4") ? "video/mp4" : file.endsWith(".webp") ? "image/webp" : "image/jpeg";
  const res = await fetch(`${SUPA}/storage/v1/object/products/${key}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, apikey: KEY, "Content-Type": type, "x-upsert": "true", "Cache-Control": "max-age=31536000" },
    body: fs.readFileSync(path.join(mediaDir!, file)),
  });
  if (!res.ok) throw new Error(`upload ${file}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return url;
}

/** A custom-section holding one Liquid code node (blocks.lib.ts codeSection shape). */
function codeSection(id: string, name: ReturnType<typeof L>, source: string, css: string, settingsDefs: unknown[], settings: Record<string, unknown>, blocks: { schema: unknown[]; values: unknown[] } | null = null) {
  return {
    id,
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      {
        id: `${id}-sec`,
        type: "section",
        props: { label: name.ar, translations: { en: { label: name.en } } },
        style: { paddingTop: 0, paddingBottom: 0 },
        breakpointStyles: { mobile: { paddingTop: 0, paddingBottom: 0 } },
        children: [
          {
            id: `${id}-code`,
            type: "code",
            children: [],
            props: {
              apiVersion: 1,
              name: name.en,
              source,
              css,
              schema: { name: name.en, settings: settingsDefs, blocks: blocks?.schema ?? [] },
              settings,
              blocks: blocks?.values ?? [],
            },
          },
        ],
      },
    ],
  };
}

// ── Sections ────────────────────────────────────────────────────────────────

const C = { primary: "#591D25", accent: "#CE7D7F", beige: "#E7DFDC", ink: "#131316", cream: "#FAF7F2" };

function heroSection(m: Record<keyof typeof MEDIA, string>, casualsId: string) {
  const source = `<div class="gp-hero">
  <div class="gp-hero__media gp-hero__media--dt">{% store_element 'video', url: section.settings.video_dt, poster: section.settings.image_dt, background: true, autoplay: true, muted: true, loop: true, controls: false %}</div>
  <div class="gp-hero__media gp-hero__media--mb">{% store_element 'video', url: section.settings.video_mb, poster: section.settings.image_mb, background: true, autoplay: true, muted: true, loop: true, controls: false %}</div>
  <div class="gp-hero__shade"></div>
  <div class="gp-hero__content">
    <h1 class="gp-hero__title">{{ section.settings.title }}</h1>
    <p class="gp-hero__sub">{{ section.settings.subtitle }}</p>
    <a class="gp-hero__btn" href="{{ section.settings.link }}">{{ section.settings.button }}</a>
  </div>
</div>`;
  const css = `.gp-hero{position:relative;height:90svh;min-height:420px;overflow:hidden;background:#2a1a1c;color:${C.cream}}
.gp-hero__media{position:absolute;inset:0}
.gp-hero__media>*{width:100%;height:100%}
.gp-hero__media video,.gp-hero__media img{width:100%;height:100%;object-fit:cover}
.gp-hero__media--mb{display:none}
.gp-hero__shade{position:absolute;inset:0;background:rgba(0,0,0,.15);pointer-events:none}
.gp-hero__content{position:absolute;inset-inline:0;bottom:100px;display:flex;flex-direction:column;align-items:center;gap:24px;padding:0 20px;text-align:center}
.gp-hero__title{margin:0;font-size:72px;line-height:1.05;font-weight:400;color:#FDF7F8;letter-spacing:-.01em}
.gp-hero__sub{margin:0;font-size:20px;color:${C.cream}}
.gp-hero__btn{display:inline-block;padding:12px 34px;border-radius:6px;background:${C.accent};border:1px solid ${C.accent};color:#fff;font-size:17px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;text-decoration:none;transition:opacity .2s}
.gp-hero__btn:hover{opacity:.88}
@media (max-width:767px){.gp-hero{height:75svh}.gp-hero__media--dt{display:none}.gp-hero__media--mb{display:block}.gp-hero__content{bottom:85px;gap:16px}.gp-hero__title{font-size:36px}.gp-hero__sub{font-size:13px}.gp-hero__btn{font-size:13px;padding:10px 26px}}`;
  return codeSection(
    "gp-hero",
    L("الواجهة", "Hero"),
    source,
    css,
    [
      { id: "image_dt", type: "image_picker", label: L("صورة الكمبيوتر", "Desktop image") },
      { id: "image_mb", type: "image_picker", label: L("صورة الموبايل", "Mobile image") },
      { id: "video_dt", type: "video_url", accept: ["file"], label: L("فيديو الكمبيوتر", "Desktop video") },
      { id: "video_mb", type: "video_url", accept: ["file"], label: L("فيديو الموبايل", "Mobile video") },
      { id: "title", type: "text", label: L("العنوان", "Title") },
      { id: "subtitle", type: "text", label: L("السطر", "Subtitle") },
      { id: "button", type: "text", label: L("الزر", "Button") },
      { id: "link", type: "url", label: L("رابط الزر", "Button link") },
    ],
    {
      image_dt: m.heroDt,
      image_mb: m.heroMb,
      video_dt: m.videoDt,
      video_mb: m.videoMb,
      title: L("Gallabya Party Store", "Gallabya Party Store"),
      subtitle: L("كاجوال - ملابس بيتي - جلابيات", "Casuals - Home wear - Gallabya"),
      button: L("تسوّق الآن", "Shop now"),
      link: `/products?category=${casualsId}`,
    },
  );
}

function collectionsSection(ids: string[]) {
  const source = `<div class="gp-cols">
  <h2 class="gp-cols__title">{{ section.settings.title }}</h2>
  <div class="gp-cols__grid">
    {% assign shelves = "c1,c2,c3,c4" | split: "," %}
    {% for key in shelves %}{% assign c = section.settings[key] %}{% if c %}
    <a class="gp-cols__tile" href="{{ c.url }}">
      {% if c.image %}<img src="{{ c.image | image_url }}" alt="{{ c.title | escape }}" loading="lazy">{% endif %}
      <span class="gp-cols__label">{{ c.title }}</span>
    </a>
    {% endif %}{% endfor %}
  </div>
</div>`;
  const css = `.gp-cols{max-width:1200px;margin:0 auto;padding:56px 20px 24px}
.gp-cols__title{margin:0 0 28px;text-align:center;font-size:30px;font-weight:500;letter-spacing:.12em;color:${C.primary}}
.gp-cols__grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.gp-cols__tile{position:relative;display:block;aspect-ratio:4/5;overflow:hidden;background:${C.beige}}
.gp-cols__tile img{width:100%;height:100%;object-fit:cover;transition:transform .6s ease}
.gp-cols__tile:hover img{transform:scale(1.04)}
.gp-cols__label{position:absolute;inset-inline-start:20px;bottom:18px;color:#fff;font-size:20px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;text-shadow:0 1px 12px rgba(0,0,0,.45)}
@media (max-width:767px){.gp-cols{padding:40px 16px 16px}.gp-cols__title{font-size:22px;margin-bottom:18px}.gp-cols__grid{gap:8px}.gp-cols__label{font-size:14px;inset-inline-start:12px;bottom:12px}}`;
  return codeSection(
    "gp-collections",
    L("الأقسام", "Collections"),
    source,
    css,
    [
      { id: "title", type: "text", label: L("العنوان", "Title") },
      { id: "c1", type: "collection", label: L("القسم ١", "Category 1") },
      { id: "c2", type: "collection", label: L("القسم ٢", "Category 2") },
      { id: "c3", type: "collection", label: L("القسم ٣", "Category 3") },
      { id: "c4", type: "collection", label: L("القسم ٤", "Category 4") },
    ],
    { title: L("الأقسام", "COLLECTIONS"), c1: ids[0], c2: ids[1], c3: ids[2], c4: ids[3] },
  );
}

function sliderSection(id: string, title: ReturnType<typeof L>, categoryId: string) {
  const source = `<div class="gp-ps">
  <div class="gp-ps__head">
    <h2 class="gp-ps__title">{{ section.settings.title }}</h2>
    <a class="gp-ps__all" href="/products?category={{ section.settings.category_id }}">{{ section.settings.view_all }}</a>
  </div>
  <div class="gp-ps__track">
    {% for product in section.settings.products %}
    <div class="gp-ps__card">
      <a class="gp-ps__img" href="{{ product.url }}">{% if product.featured_image %}<img src="{{ product.featured_image | image_url }}" alt="{{ product.title | escape }}" loading="lazy">{% endif %}</a>
      <a class="gp-ps__name" href="{{ product.url }}">{{ product.title }}</a>
      <div class="gp-ps__price">{{ product.price | money }}{% if product.on_sale %} <s>{{ product.compare_at_price | money }}</s>{% endif %}</div>
      {% if product.available or product.has_options %}<button type="button" class="gp-ps__add" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">{{ section.settings.cart }}</button>{% else %}<button type="button" class="gp-ps__add" aria-disabled="true">{{ 'out_of_stock' | t }}</button>{% endif %}
    </div>
    {% endfor %}
  </div>
</div>`;
  const css = `.gp-ps{max-width:1280px;margin:0 auto;padding:48px 20px}
.gp-ps__head{display:flex;align-items:baseline;justify-content:space-between;gap:16px;margin-bottom:24px}
.gp-ps__title{margin:0;font-size:28px;font-weight:500;letter-spacing:.1em;color:${C.primary}}
.gp-ps__all{color:${C.ink};font-size:14px;text-decoration:underline;text-underline-offset:4px}
.gp-ps__track{display:grid;grid-auto-flow:column;grid-auto-columns:calc((100% - 60px)/4);gap:20px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:12px;scrollbar-width:thin}
.gp-ps__card{scroll-snap-align:start;display:flex;flex-direction:column;gap:8px}
.gp-ps__img{display:block;aspect-ratio:3/4;overflow:hidden;background:${C.beige}}
.gp-ps__img img{width:100%;height:100%;object-fit:cover;transition:transform .6s ease}
.gp-ps__card:hover .gp-ps__img img{transform:scale(1.04)}
.gp-ps__name{color:${C.ink};font-size:15px;text-decoration:none;line-height:1.4}
.gp-ps__price{color:${C.primary};font-weight:600;font-size:15px}
.gp-ps__price s{color:#8a8a8a;font-weight:400;margin-inline-start:6px}
.gp-ps__add{margin-top:4px;padding:10px 12px;border:1px solid ${C.primary};background:#fff;color:${C.primary};font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;transition:background .2s,color .2s}
.gp-ps__add:hover{background:${C.primary};color:#fff}
.gp-ps__add[aria-disabled="true"],.gp-ps__add[aria-busy="true"]{opacity:.5;pointer-events:none}
@media (max-width:1023px){.gp-ps__track{grid-auto-columns:calc((100% - 20px)/2.6)}}
@media (max-width:767px){.gp-ps{padding:36px 16px}.gp-ps__title{font-size:20px}.gp-ps__track{grid-auto-columns:62%;gap:12px}.gp-ps__name,.gp-ps__price{font-size:13px}.gp-ps__add{font-size:12px;padding:8px}}`;
  return codeSection(
    id,
    title,
    source,
    css,
    [
      { id: "title", type: "text", label: L("العنوان", "Title") },
      { id: "category_id", type: "text", label: L("رقم القسم", "Category id") },
      { id: "products", type: "product_list", label: L("المنتجات", "Products") },
      { id: "view_all", type: "text", label: L("عرض الكل", "View all") },
      { id: "cart", type: "text", label: L("نص زر السلة", "Cart button text") },
    ],
    {
      title,
      category_id: categoryId,
      products: { source: "category", category: categoryId, limit: 12 },
      view_all: L("عرض الكل", "View all"),
      cart: L("أضف إلى السلة", "Add to cart"),
    },
  );
}

function faqSection() {
  const faqs = [
    {
      q: L("هل تشحنون خارج مصر؟", "Do you ship internationally?"),
      a: L(
        "نعم، نشحن إلى السعودية والإمارات. تختلف مدة الشحن وتكلفته حسب المكان. راجع سياسة الشحن لمعرفة التفاصيل.",
        "Yes, we ship internationally to KSA & UAE. Shipping times and costs vary by location. Please check our shipping policy for more details on international orders.",
      ),
    },
    {
      q: L("هل تصل القطعة في تغليف؟", "Does my piece come in any packaging?"),
      a: L(
        "نعم، كل قطعة تصل في تغليفنا الخاص الصديق للبيئة، المصمم ليحمي منتجك ويضيف لمسة فخامة عند الفتح.",
        "Yes, every item comes in our signature, eco-friendly packaging, designed to protect your product and add a touch of luxury to your unboxing experience.",
      ),
    },
    {
      q: L("كم يستغرق الشحن؟", "How long does shipping take?"),
      a: L(
        "يستغرق الشحن عادةً من 3 إلى 7 أيام عمل حسب مكانك. تواصل معنا لأي استفسار عن الشحن.",
        "Shipping usually takes 3-7 business days, depending on your location. Contact us for any specific shipping inquiries.",
      ),
    },
  ];
  const source = `<div class="gp-faq">
  <h2 class="gp-faq__title">{{ section.settings.title }}</h2>
  <p class="gp-faq__desc">{{ section.settings.description }}</p>
  <div class="gp-faq__list">
    {% for block in section.blocks %}
    <details class="gp-faq__item">
      <summary class="gp-faq__q">{{ block.settings.question }}</summary>
      <div class="gp-faq__a">{{ block.settings.answer }}</div>
    </details>
    {% endfor %}
  </div>
</div>`;
  const css = `.gp-faq{max-width:860px;margin:0 auto;padding:56px 20px}
.gp-faq__title{margin:0 0 12px;text-align:center;font-size:39px;font-weight:500;color:${C.ink}}
.gp-faq__desc{margin:0 auto 32px;max-width:640px;text-align:center;font-size:14px;color:#5b5b60;line-height:1.7}
.gp-faq__item{border-bottom:1px solid ${C.beige}}
.gp-faq__q{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 0;font-size:15px;font-weight:500;color:${C.ink}}
.gp-faq__q::-webkit-details-marker{display:none}
.gp-faq__q::after{content:"+";font-size:20px;color:${C.primary};transition:transform .2s}
.gp-faq__item[open] .gp-faq__q::after{transform:rotate(45deg)}
.gp-faq__a{padding:0 0 18px;font-size:14px;line-height:1.8;color:#4a4a50}
@media (max-width:767px){.gp-faq{padding:40px 16px}.gp-faq__title{font-size:26px}}`;
  return codeSection(
    "gp-faq",
    L("الأسئلة الشائعة", "FAQs"),
    source,
    css,
    [
      { id: "title", type: "text", label: L("العنوان", "Title") },
      { id: "description", type: "textarea", label: L("الوصف", "Description") },
    ],
    {
      title: L("الأسئلة الشائعة", "Frequently Asked Questions"),
      description: L(
        "نصنع منتجات آمنة تعمل فعلًا ومصممة لتشعرك بالراحة. عندك سؤال عن منتجاتنا؟ ابحث عن إجابتك هنا أو تواصل معنا.",
        "We create safe products that really work and are designed to make you feel good. Any question about our products? Check if you can find them here or Contact us",
      ),
    },
    {
      schema: [
        {
          type: "faq",
          name: L("سؤال", "Question"),
          settings: [
            { id: "question", type: "text", label: L("السؤال", "Question") },
            { id: "answer", type: "textarea", label: L("الإجابة", "Answer") },
          ],
        },
      ],
      values: faqs.map((f, i) => ({ id: `faq-${i + 1}`, type: "faq", settings: { question: f.q, answer: f.a } })),
    },
  );
}

function editorialSection(image: string) {
  const source = `<div class="gp-ed">
  <div class="gp-ed__media"><img src="{{ section.settings.image | image_url }}" alt="{{ section.settings.title | escape }}" loading="lazy"></div>
  <div class="gp-ed__body">
    <h2 class="gp-ed__title">{{ section.settings.title }}</h2>
    <p class="gp-ed__text">{{ section.settings.body }}</p>
    <a class="gp-ed__btn" href="{{ section.settings.link }}">{{ section.settings.button }}</a>
  </div>
</div>`;
  const css = `.gp-ed{max-width:1200px;margin:0 auto;padding:56px 20px;display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center}
.gp-ed__media img{width:100%;height:auto;display:block}
.gp-ed__body{display:flex;flex-direction:column;align-items:flex-start;gap:20px}
.gp-ed__title{margin:0;font-size:34px;font-weight:500;line-height:1.3;color:${C.primary}}
.gp-ed__text{margin:0;font-size:16px;line-height:1.9;color:#3d3d42}
.gp-ed__btn{display:inline-block;padding:12px 30px;background:${C.beige};color:${C.primary};font-size:14px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;text-decoration:none;transition:opacity .2s}
.gp-ed__btn:hover{opacity:.85}
@media (max-width:767px){.gp-ed{grid-template-columns:1fr;gap:24px;padding:40px 16px}.gp-ed__title{font-size:24px}.gp-ed__text{font-size:14px}}`;
  return codeSection(
    "gp-editorial",
    L("عن المتجر", "Editorial"),
    source,
    css,
    [
      { id: "image", type: "image_picker", label: L("الصورة", "Image") },
      { id: "title", type: "text", label: L("العنوان", "Title") },
      { id: "body", type: "textarea", label: L("النص", "Text") },
      { id: "button", type: "text", label: L("الزر", "Button") },
      { id: "link", type: "url", label: L("رابط الزر", "Button link") },
    ],
    {
      image,
      title: L("Gallabya Party Store أناقتك تبدأ من هنا", "Gallabya Party Store: your elegance starts here"),
      body: L(
        "اكتشفوا أحدث صيحات الموضة مع جلابية بارتي، واختاروا من تشكيلتنا المميزة من العبايات والأطقم الكاجوال وملابس الخروج إطلالات تناسب كل الأوقات. تسوقوا الآن واستمتعوا بأناقة تجمع بين الراحة والتميز.",
        "Discover the latest fashion with Gallabya Party. Choose from our collection of abayas, casual sets and outfits for looks that suit every moment. Shop now and enjoy elegance that brings comfort and style together.",
      ),
      button: L("اعرف المزيد", "See more"),
      link: "/about",
    },
  );
}

function newsletterSection(bg: string, formId: string) {
  const source = `<div class="gp-nl" style="background-image:url('{{ section.settings.image | image_url }}')">
  <div class="gp-nl__shade"></div>
  <div class="gp-nl__box">
    <h2 class="gp-nl__title">{{ section.settings.title }}</h2>
    <p class="gp-nl__text">{{ section.settings.body }}</p>
    {% store_element 'form', form: section.settings.form, layout: 'inline', class: 'gp-nl__form' %}
    <p class="gp-nl__note">{{ section.settings.footnote }}</p>
  </div>
</div>`;
  const css = `.gp-nl{position:relative;margin-top:24px;padding:96px 20px;background-size:cover;background-position:center bottom;color:#fff}
.gp-nl__shade{position:absolute;inset:0;background:rgba(0,0,0,.42)}
.gp-nl__box{position:relative;max-width:620px;margin:0 auto;text-align:center;display:flex;flex-direction:column;gap:16px}
.gp-nl__title{margin:0;font-size:34px;font-weight:500;color:#fff}
.gp-nl__text{margin:0;font-size:15px;color:#fff;opacity:.92}
.gp-nl__form button,.gp-nl__form [type=submit]{background:${C.accent}!important;border-color:${C.accent}!important;color:#fff!important}
.gp-nl__form input{background:#fff;color:${C.ink}}
.gp-nl__note{margin:0;font-size:12px;opacity:.8;line-height:1.6}
@media (max-width:767px){.gp-nl{padding:64px 16px}.gp-nl__title{font-size:24px}}`;
  return codeSection(
    "gp-newsletter",
    L("النشرة البريدية", "Newsletter"),
    source,
    css,
    [
      { id: "image", type: "image_picker", label: L("صورة الخلفية", "Background image") },
      { id: "title", type: "text", label: L("العنوان", "Title") },
      { id: "body", type: "text", label: L("النص", "Text") },
      { id: "form", type: "form", label: L("النموذج", "Form") },
      { id: "footnote", type: "textarea", label: L("ملاحظة", "Fine print") },
    ],
    {
      image: bg,
      title: L("اشترك في نشرتنا البريدية", "Subscribe to Our Newsletter"),
      body: L("تابعنا لتصلك العروض والموديلات الجديدة وتحديثات المخزون وأكثر.", "Follow up for promotions, tailored new arrivals, stock updates and more."),
      form: formId,
      footnote: L(
        "بالاشتراك، تؤكد أنك قرأت سياسة الخصوصية وتوافق على استلام نشرتنا ورسائلنا التسويقية.",
        "By signing up, you confirm that you have read and understood our Privacy Policy and agree to receive our newsletter and other marketing communications.",
      ),
    },
  );
}

// ── Header: the EasyOrders bar messages on the primary colour ────────────────

type Node = { id: string; type: string; props?: Record<string, unknown>; style?: Record<string, unknown>; children?: Node[] };

function withAnnouncement(header: { componentTree: Node[] }) {
  const copy = structuredClone(header) as { componentTree: Node[] };
  const find = (nodes: Node[], pred: (n: Node) => boolean): Node | null => {
    for (const n of nodes) {
      if (pred(n)) return n;
      const hit = find(n.children ?? [], pred);
      if (hit) return hit;
    }
    return null;
  };
  const bar = find(copy.componentTree, (n) => n.props?.role === "announcement");
  const marquee = bar && find([bar], (n) => n.type === "marquee");
  const text = marquee?.children?.find((c) => c.type === "text");
  const sep = marquee?.children?.find((c) => c.type === "div");
  if (!bar || !marquee || !text || !sep) throw new Error("Header has no announcement marquee; layout changed.");
  bar.style = { ...bar.style, background: "primary" };
  const messages = [
    L("أهلًا بك في متجرنا", "Welcome to Our Store"),
    L("شحن مجاني للطلبات فوق 3,000 جنيه", "Free shipping above 3,000 EGP"),
    L("الشحن لكل محافظات مصر", "Shipping all over Egypt"),
    L("تشكيلة واسعة من الموديلات", "Wide range of collections"),
  ];
  marquee.children = messages.flatMap((m, i) => [
    { ...structuredClone(text), id: `gp-bar-msg-${i + 1}`, props: { ...text.props, text: m.ar, translations: { en: { ...(text.props?.translations as { en?: object })?.en, text: m.en } } } },
    { ...structuredClone(sep), id: `gp-bar-sep-${i + 1}` },
  ]);
  return copy;
}

// ── Run ─────────────────────────────────────────────────────────────────────

async function main() {
  const [store] = await db.select({ id: stores.id, sellerId: stores.sellerId, header: stores.sharedHeader, chromeVersion: stores.chromeVersion }).from(stores).where(eq(stores.subdomain, SUBDOMAIN)).limit(1);
  if (!store) throw new Error("Store not found.");
  const [home] = await db.select({ id: storePages.id, version: storePages.draftVersion, content: storePages.draftContent }).from(storePages).where(and(eq(storePages.storeId, store.id), eq(storePages.isHome, true))).limit(1);
  const [ds] = await db.select().from(storeDesignSystems).where(eq(storeDesignSystems.storeId, store.id)).limit(1);
  if (!home || !ds) throw new Error("Home page or design system missing.");

  const catRows = await db.execute<{ id: string; name: string }>(
    // drizzle sql via db.execute keeps this script free of extra schema imports
    (await import("drizzle-orm")).sql`select id, name from seller_product_categories where store_id = ${store.id} and parent_id is null`,
  );
  const cat = (name: string) => {
    const row = [...catRows].find((r) => r.name === name);
    if (!row) throw new Error(`Category ${name} missing.`);
    return row.id;
  };
  const ids = { abaya: cat("Gallabya & Abaya"), casuals: cat("Casuals"), jeans: cat("Jeans"), home: cat("Home wear") };
  const formId = JSON.stringify(home.content).match(/"formId":"([0-9a-f-]{36})"/)?.[1];
  if (!formId) throw new Error("Newsletter form id not found.");

  const m = {} as Record<keyof typeof MEDIA, string>;
  for (const [k, f] of Object.entries(MEDIA)) m[k as keyof typeof MEDIA] = await upload(store.sellerId, f);

  const content = {
    sections: [
      heroSection(m, ids.casuals),
      collectionsSection([ids.abaya, ids.casuals, ids.jeans, ids.home]),
      sliderSection("gp-best-sellers", L("الأكثر مبيعًا", "BEST SELLERS"), ids.abaya),
      faqSection(),
      sliderSection("gp-new-arrival", L("وصل حديثًا", "NEW ARRIVAL"), ids.casuals),
      editorialSection(m.editorial),
      newsletterSection(m.newsletter, formId),
    ],
  };
  const header = withAnnouncement(store.header as { componentTree: Node[] });
  const designSystem = {
    colors: { ...(ds.colors as object), primary: C.primary, secondary: C.beige, accent: C.accent, background: "#ffffff", foreground: C.ink, border: C.beige },
    typography: { ...(ds.typography as object), headingFontEn: "Outfit", bodyFontEn: "Outfit" },
    spacing: { ...(ds.spacing as object), borderRadius: 4, productStage: { fit: "cover", ratio: "3:4" } },
    ...(ds.motion ? { motion: ds.motion } : {}),
  };

  const page = validatePageContent(content, { allowedSections: ALLOWED, serverChecks: CODE_SERVER_CHECKS });
  const chrome = validatePageContent({ sections: [header] }, { allowedSections: ALLOWED, serverChecks: CODE_SERVER_CHECKS });
  if (!page.success || !chrome.success) {
    console.error(JSON.stringify({ page: page.success ? "ok" : page.issues, header: chrome.success ? "ok" : chrome.issues }, null, 1).slice(0, 6000));
    throw new Error("Validation failed.");
  }
  if (process.argv.includes("--show")) {
    for (const s of page.data.sections as unknown as { id: string; componentTree: { children: { props: { settings: unknown; blocks: unknown[] } }[] }[] }[]) {
      const code = s.componentTree[0]!.children[0]!.props;
      console.log(s.id, JSON.stringify(code.settings).slice(0, 700), "blocks", code.blocks?.length ?? 0);
    }
  }
  console.log(`valid: ${content.sections.length} sections, header ok; categories ${JSON.stringify(ids)}; form ${formId}`);
  if (!apply) return console.log("Dry run: nothing saved.");

  const r1 = await saveStoreDesignSystem(store.sellerId, store.id, designSystem, ds.version);
  const r2 = await saveStoreChrome(store.sellerId, store.id, "header", header, store.chromeVersion ?? 0, { allowedSections: ALLOWED });
  const r3 = await saveStorePageDraft(store.sellerId, store.id, home.id, content, home.version, { allowedSections: ALLOWED });
  console.log(JSON.stringify({ designSystem: r1, header: r2, home: r3.success ? r3 : { ...r3, issues: "see above" } }));
  if (!r1.success || !r2.success || !r3.success) throw new Error("Save failed; not publishing.");

  const pub = await publishStoreSite(store.sellerId, store.id, store.sellerId, { allowedSections: ALLOWED });
  console.log("publish", JSON.stringify(pub).slice(0, 600));
  if (!pub.success) throw new Error("Publish failed.");

  const base = process.env.ECOMMERCE_REVALIDATE_URL || process.env.ECOMMERCE_URL || process.env.ECOMMERCE_DOMAIN;
  if (base && process.env.REVALIDATE_SECRET) {
    const origin = /^https?:\/\//.test(base) ? base : `https://${base}`;
    const res = await fetch(`${origin.replace(/\/+$/, "")}/api/revalidate`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-revalidate-secret": process.env.REVALIDATE_SECRET },
      body: JSON.stringify({
        tags: [`store:site:${store.sellerId}:${store.id}`, `seller:subdomain:${SUBDOMAIN}`, `store:catalog:${store.sellerId}:${store.id}`],
        paths: [],
        from: "backend",
        ts: Date.now(),
      }),
    });
    console.log("purge", res.status);
  } else console.log("purge skipped: no storefront URL or secret in env");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
