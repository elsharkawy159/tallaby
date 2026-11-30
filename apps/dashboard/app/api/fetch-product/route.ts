import { NextResponse, type NextRequest } from "next/server";
import { load } from "cheerio";
import { z } from "zod";
import { fetchPublicHtml, SafeFetchError } from "@workspace/lib/agents/server";
import { createClient } from "@/supabase/server";

/**
 * One dashboard server parses a page on its main thread, so a bulk link import
 * (25 links x 2 languages per tab) must not run them all at once: at most
 * MAX_ACTIVE_PAGES fetch+parse at a time, up to MAX_QUEUED_PAGES wait, the
 * rest get 503 "busy" (2026-11-30: many parallel imports froze the dashboard).
 */
const MAX_ACTIVE_PAGES = 4;
const MAX_QUEUED_PAGES = 40;
let activePages = 0;
const pageQueue: Array<() => void> = [];

class PageQueueFullError extends Error {}

async function withPageSlot<T> (run: () => Promise<T>): Promise<T> {
  if (activePages >= MAX_ACTIVE_PAGES) {
    if (pageQueue.length >= MAX_QUEUED_PAGES) throw new PageQueueFullError();
    await new Promise<void>((resolve) => pageQueue.push(resolve));
  } else {
    activePages++;
  }
  try {
    return await run();
  } finally {
    const next = pageQueue.shift();
    if (next) next(); // hands the slot over, activePages unchanged
    else activePages--;
  }
}

/** Drops markup the parser never reads (scripts other than JSON-LD, styles, SVG, comments) so cheerio parses far less. */
function stripUnusedMarkup (html: string): string {
  return html
    .replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<(style|svg|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

const bodySchema = z.object({
  url: z.string().url(),
  locale: z.enum(["en", "ar"]).optional().default("en"),
});

const uniq = (items: string[]) => Array.from(new Set(items));

const toAbsoluteUrl = (baseUrl: string, maybeRelativeUrl: string) => {
  try {
    return new URL(maybeRelativeUrl, baseUrl).toString();
  } catch {
    return undefined;
  }
};

const normalizeText = (value: string) =>
  value
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const toNumberFromUnknown = (value: unknown) => {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return undefined;
    return value;
  }

  if (typeof value !== "string") return undefined;

  const match = value.replace(/\s+/g, " ").trim().match(/[\d.,]+/);
  if (!match?.[0]) return undefined;

  const normalized = match[0].replace(/,/g, "");
  const num = Number.parseFloat(normalized);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return num;
};

const getFirstMetaContent = (
  $: ReturnType<typeof load>,
  selectors: string[]
) => {
  for (const selector of selectors) {
    const value = $(selector).attr("content");
    const normalized = typeof value === "string" ? normalizeText(value) : "";
    if (normalized) return normalized;
  }
  return undefined;
};

const getFirstText = ($: ReturnType<typeof load>, selectors: string[]) => {
  for (const selector of selectors) {
    const value = $(selector).first().text();
    const normalized = normalizeText(value);
    if (normalized) return normalized;
  }
  return undefined;
};

interface JsonLdProductData {
  name?: string
  description?: string
  images: string[]
  additionalProperties: Array<{ name: string; value: string }>
  priceAmount?: number
  priceCurrency?: string
}

const coerceToStringArray = (value: unknown) => {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.filter((v) => typeof v === "string") as string[];
  return [];
};

const extractProductFromJsonLd = (
  $: ReturnType<typeof load>,
  finalUrl: string
): JsonLdProductData | undefined => {
  const scripts = $('script[type="application/ld+json"]')
    .map((_, el) => $(el).text())
    .get()
    .map((t) => (typeof t === "string" ? t.trim() : ""))
    .filter(Boolean);

  const result: JsonLdProductData = {
    images: [],
    additionalProperties: [],
  };

  const pushImages = (imgs: string[]) => {
    for (const img of imgs) {
      const abs = toAbsoluteUrl(finalUrl, img);
      if (abs) result.images.push(abs);
    }
  };

  const isProductType = (type: unknown) => {
    if (typeof type === "string") return type.toLowerCase().includes("product");
    if (Array.isArray(type)) return type.some((t) => typeof t === "string" && t.toLowerCase().includes("product"));
    return false;
  };

  for (const text of scripts) {
    try {
      const json = JSON.parse(text);
      const nodes = Array.isArray(json) ? json : [json];

      for (const node of nodes) {
        const candidates = Array.isArray(node?.["@graph"]) ? node["@graph"] : [node];

        for (const candidate of candidates) {
          if (!candidate) continue;
          if (!isProductType(candidate?.["@type"])) continue;

          const name = typeof candidate?.name === "string" ? normalizeText(candidate.name) : undefined;
          const description = typeof candidate?.description === "string" ? normalizeText(candidate.description) : undefined;
          if (name && !result.name) result.name = name;
          if (description && !result.description) result.description = description;

          pushImages(coerceToStringArray(candidate?.image));

          const additional = candidate?.additionalProperty;
          const additionalList = Array.isArray(additional) ? additional : additional ? [additional] : [];
          for (const prop of additionalList) {
            const propName = typeof prop?.name === "string" ? normalizeText(prop.name) : "";
            const propValueRaw = typeof prop?.value === "string" ? prop.value : prop?.value?.name || prop?.value?.value;
            const propValue = typeof propValueRaw === "string" ? normalizeText(propValueRaw) : "";
            if (propName && propValue) {
              result.additionalProperties.push({ name: propName, value: propValue });
            }
          }

          const offers = candidate?.offers;
          const offerList = Array.isArray(offers) ? offers : offers ? [offers] : [];
          for (const offer of offerList) {
            const amount =
              toNumberFromUnknown(offer?.price) ||
              toNumberFromUnknown(offer?.priceSpecification?.price);
            if (amount && !result.priceAmount) result.priceAmount = amount;
            const currency =
              typeof offer?.priceCurrency === "string"
                ? normalizeText(offer.priceCurrency)
                : undefined;
            if (currency && !result.priceCurrency) result.priceCurrency = currency;
          }
        }
      }
    } catch {
      // ignore JSON parse failures
    }
  }

  result.images = uniq(result.images);
  result.additionalProperties = uniq(
    result.additionalProperties.map((p) => `${p.name}: ${p.value}`)
  ).map((line) => {
    const [name, ...rest] = line.split(":");
    return { name: normalizeText(name || ""), value: normalizeText(rest.join(":") || "") };
  }).filter((p) => p.name && p.value);

  const hasAny =
    Boolean(result.name) ||
    Boolean(result.description) ||
    result.images.length > 0 ||
    result.additionalProperties.length > 0 ||
    Boolean(result.priceAmount);

  return hasAny ? result : undefined;
};

const extractPriceFromJsonLd = ($: ReturnType<typeof load>) => {
  const scripts = $('script[type="application/ld+json"]')
    .map((_, el) => $(el).text())
    .get()
    .map((t) => (typeof t === "string" ? t.trim() : ""))
    .filter(Boolean);

  for (const text of scripts) {
    try {
      const json = JSON.parse(text);
      const nodes = Array.isArray(json) ? json : [json];

      for (const node of nodes) {
        const candidates = Array.isArray(node?.["@graph"])
          ? node["@graph"]
          : [node];

        for (const candidate of candidates) {
          const offers = candidate?.offers;
          if (!offers) continue;

          const offerList = Array.isArray(offers) ? offers : [offers];
          for (const offer of offerList) {
            const amount =
              toNumberFromUnknown(offer?.price) ||
              toNumberFromUnknown(offer?.priceSpecification?.price);
            if (!amount) continue;

            const currency =
              typeof offer?.priceCurrency === "string"
                ? offer.priceCurrency.trim()
                : undefined;

            return { amount, currency };
          }
        }
      }
    } catch {
      // ignore JSON parse failures
    }
  }

  return undefined;
};

const isAmazonUrl = (url: string) => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "amzn.eu" || host.endsWith(".amazon.com") || host.includes("amazon.");
  } catch {
    return false;
  }
};

const extractAmazonImages = ($: ReturnType<typeof load>, finalUrl: string) => {
  const img = $("#landingImage").attr("data-a-dynamic-image");
  if (typeof img === "string" && img.trim()) {
    try {
      const json = JSON.parse(img) as unknown;
      if (!json || typeof json !== "object") return [];

      // `data-a-dynamic-image` maps url -> [width, height] (usually multiple sizes of the same image)
      const entries = Object.entries(json as Record<string, unknown>)
        .map(([url, value]) => {
          let area = 0;
          if (Array.isArray(value)) {
            const w = typeof value[0] === "number" ? value[0] : 0;
            const h = typeof value[1] === "number" ? value[1] : 0;
            if (Number.isFinite(w) && Number.isFinite(h)) area = w * h;
          }
          return { url, area };
        })
        .sort((a, b) => {
          if (b.area !== a.area) return b.area - a.area;
          return b.url.length - a.url.length;
        });

      const urls = entries
        .map((e) => toAbsoluteUrl(finalUrl, e.url))
        .filter((u): u is string => Boolean(u));
      if (urls.length > 0) return urls;
    } catch {
      // ignore
    }
  }

  const hiRes = $("#landingImage").attr("data-old-hires");
  if (typeof hiRes === "string" && hiRes.trim()) {
    const abs = toAbsoluteUrl(finalUrl, hiRes.trim());
    if (abs) return [abs];
  }

  return [];
};

const extractAmazonPriceText = ($: ReturnType<typeof load>) => {
  const candidates = [
    getFirstText($, ["#corePriceDisplay_desktop_feature_div .a-offscreen"]),
    getFirstText($, ["#corePrice_feature_div .a-offscreen"]),
    getFirstText($, ["#priceblock_ourprice"]),
    getFirstText($, ["#priceblock_dealprice"]),
    getFirstText($, ["#priceblock_saleprice"]),
    getFirstText($, ["#tp_price_block_total_price_ww .a-offscreen"]),
    getFirstText($, [".a-price .a-offscreen"]),
  ].filter(Boolean) as string[];

  // Prefer candidates that include digits
  return candidates.find((t) => /\d/.test(t)) || candidates[0];
};

const extractAmazonDescription = ($: ReturnType<typeof load>) => {
  const bullets = $("#feature-bullets li")
    .map((_, el) => normalizeText($(el).text()))
    .get()
    .filter(Boolean)
    .filter((t) => !/^.+:\s*$/.test(t))
    .slice(0, 8);

  if (bullets.length > 0) return bullets.join("\n");

  const desc = getFirstText($, ["#productDescription", "#aplus"]);
  return desc;
};

const extractSpecTableBullets = ($: ReturnType<typeof load>, roots: string[]) => {
  const lines: string[] = [];

  for (const root of roots) {
    $(`${root} tr`).each((_, tr) => {
      const th = normalizeText($(tr).find("th").first().text());
      const td = normalizeText($(tr).find("td").first().text());
      if (th && td && td.length <= 200) {
        lines.push(`${th}: ${td}`);
      }
    });
  }

  return lines;
};

const extractGenericFeatureBullets = ($: ReturnType<typeof load>) => {
  // Prefer lists inside likely description/spec sections
  const likelyContainers = [
    "#description",
    "#product-description",
    ".product-description",
    ".description",
    ".specs",
    ".specifications",
    ".product-specs",
    '[class*="spec"]',
    '[id*="spec"]',
    '[class*="feature"]',
    '[id*="feature"]',
    '[class*="attribute"]',
    '[id*="attribute"]',
  ];

  const items: string[] = [];
  for (const container of likelyContainers) {
    $(`${container} li`).each((_, li) => {
      const text = normalizeText($(li).text());
      if (text && text.length >= 3 && text.length <= 180) {
        items.push(text);
      }
    });
  }

  // Arabic headings (مواصفات/مميزات/خصائص) - look for nearby lists
  const headingMatchers = [/مواصفات/i, /المواصفات/i, /مميزات/i, /الميزات/i, /خصائص/i, /ميزات/i, /features/i, /highlights/i, /specifications/i, /attributes/i];
  $("h1,h2,h3,h4,strong,b").each((_, el) => {
    const text = normalizeText($(el).text());
    if (!text) return;
    if (!headingMatchers.some((re) => re.test(text))) return;

    const section = $(el).parent();
    section.find("li").each((_, li) => {
      const liText = normalizeText($(li).text());
      if (liText && liText.length >= 3 && liText.length <= 180) {
        items.push(liText);
      }
    });
  });

  return uniq(items).slice(0, 20);
};

interface ScrapedShippingData {
  length?: number
  width?: number
  height?: number
  weight?: number
  unit?: "cm" | "in"
  weightUnit?: "kg" | "g" | "lb"
}

const normalizeWeightUnit = (raw: string | undefined): "kg" | "g" | "lb" | undefined => {
  if (!raw) return undefined;
  const u = raw.toLowerCase().trim();
  if (u === "kg" || u.startsWith("kilogram") || u === "kgs") return "kg";
  if (u === "g" || u.startsWith("gram") || u === "gms") return "g";
  if (u === "lb" || u === "lbs" || u.startsWith("pound")) return "lb";
  return undefined;
};

const parseWeightFromValue = (
  value: string
): { weight: number; weightUnit: "kg" | "g" | "lb" } | undefined => {
  const normalized = normalizeText(value);
  if (!normalized) return undefined;

  // e.g. "1.5 pounds", "500 g", "0.75 kg", "12 oz"
  const match = normalized.match(
    /([\d]+(?:[.,]\d+)?)\s*(kg|kilograms?|kgs?|g|grams?|gms?|lb|lbs|pounds?|oz|ounces?)/i
  );
  if (!match?.[1] || !match[2]) return undefined;

  let weight = Number.parseFloat(match[1].replace(",", "."));
  if (!Number.isFinite(weight) || weight <= 0) return undefined;

  const unitRaw = match[2].toLowerCase();
  if (unitRaw.startsWith("oz") || unitRaw.startsWith("ounce")) {
    weight = weight / 16;
    return { weight, weightUnit: "lb" };
  }

  const weightUnit = normalizeWeightUnit(unitRaw);
  if (!weightUnit) return undefined;
  return { weight, weightUnit };
};

const parsePackageDimensions = (
  value: string
): ScrapedShippingData | undefined => {
  const normalized = normalizeText(value);
  if (!normalized) return undefined;

  // e.g. "12.99 x 8.66 x 2.36 inches; 1.5 Pounds"
  // e.g. "30 x 20 x 5 cm; 800 g"
  const dimMatch = normalized.match(
    /([\d]+(?:[.,]\d+)?)\s*[x×]\s*([\d]+(?:[.,]\d+)?)\s*[x×]\s*([\d]+(?:[.,]\d+)?)\s*(cm|in|inches?|inch)?/i
  );

  const result: ScrapedShippingData = {};

  if (dimMatch) {
    const length = Number.parseFloat(dimMatch[1]!.replace(",", "."));
    const width = Number.parseFloat(dimMatch[2]!.replace(",", "."));
    const height = Number.parseFloat(dimMatch[3]!.replace(",", "."));
    if (Number.isFinite(length) && length > 0) result.length = length;
    if (Number.isFinite(width) && width > 0) result.width = width;
    if (Number.isFinite(height) && height > 0) result.height = height;

    const unitRaw = (dimMatch[4] || "").toLowerCase();
    if (unitRaw.startsWith("in")) result.unit = "in";
    else if (unitRaw === "cm") result.unit = "cm";
  }

  const weight = parseWeightFromValue(normalized);
  if (weight) {
    result.weight = weight.weight;
    result.weightUnit = weight.weightUnit;
  }

  return Object.keys(result).length > 0 ? result : undefined;
};

const isWeightLabel = (label: string) =>
  /^(item\s*)?weight$|^shipping\s*weight$|^package\s*weight$|^الوزن$|^وزن$/i.test(
    normalizeText(label)
  );

const isDimensionsLabel = (label: string) =>
  /package\s*dimensions|product\s*dimensions|item\s*dimensions|dimensions|^الأبعاد$|^ابعاد$/i.test(
    normalizeText(label)
  );

const extractShippingFromLines = (lines: string[]): ScrapedShippingData => {
  const result: ScrapedShippingData = {};

  for (const line of lines) {
    const normalized = normalizeText(line);
    if (!normalized) continue;

    const colonIdx = normalized.indexOf(":");
    if (colonIdx > 0) {
      const label = normalized.slice(0, colonIdx).trim();
      const value = normalized.slice(colonIdx + 1).trim();

      if (isWeightLabel(label) && !result.weight) {
        const weight = parseWeightFromValue(value);
        if (weight) {
          result.weight = weight.weight;
          result.weightUnit = weight.weightUnit;
        }
      }

      if (isDimensionsLabel(label)) {
        const dims = parsePackageDimensions(value);
        if (dims) {
          if (dims.length !== undefined && result.length === undefined) {
            result.length = dims.length;
          }
          if (dims.width !== undefined && result.width === undefined) {
            result.width = dims.width;
          }
          if (dims.height !== undefined && result.height === undefined) {
            result.height = dims.height;
          }
          if (dims.unit && !result.unit) result.unit = dims.unit;
          if (dims.weight !== undefined && result.weight === undefined) {
            result.weight = dims.weight;
            result.weightUnit = dims.weightUnit;
          }
        }
      }
    }

    // Fallback: scan free-form lines for embedded package dimensions / weight
    if (!result.weight || result.length === undefined) {
      const dims = parsePackageDimensions(normalized);
      if (dims) {
        if (dims.weight !== undefined && result.weight === undefined) {
          result.weight = dims.weight;
          result.weightUnit = dims.weightUnit;
        }
        if (dims.length !== undefined && result.length === undefined) {
          result.length = dims.length;
          result.width = dims.width ?? result.width;
          result.height = dims.height ?? result.height;
          result.unit = dims.unit ?? result.unit;
        }
      }
    }
  }

  return result;
};

const extractShippingFromPage = (
  $: ReturnType<typeof load>,
  jsonLdProduct: JsonLdProductData | undefined,
  bulletPoints: string[]
): ScrapedShippingData => {
  const lines: string[] = [];

  // Amazon detail bullets + tech tables
  lines.push(
    ...extractSpecTableBullets($, [
      "#productDetails_techSpec_section_1",
      "#productDetails_techSpec_section_2",
      "#productDetails_detailBullets_sections1",
      "#productDetails_detailBullets_sections2",
    ])
  );

  $("#detailBullets_feature_div li").each((_, el) => {
    const text = normalizeText($(el).text());
    if (text) lines.push(text.replace(/\s*:\s*/g, ": "));
  });

  // JSON-LD additional properties (often include weight / dimensions)
  for (const prop of jsonLdProduct?.additionalProperties || []) {
    lines.push(`${prop.name}: ${prop.value}`);
  }

  lines.push(...bulletPoints);

  return extractShippingFromLines(uniq(lines));
};

/**
 * Add by link is off (owner, 2026-11-30) after bulk link imports froze the
 * dashboard. Its card is hidden; this also stops open tabs and the import
 * dialog. Set it back to true to turn the feature on again.
 */
const PRODUCT_URL_IMPORT_ENABLED: boolean = false;

export async function POST(request: NextRequest) {
  if (!PRODUCT_URL_IMPORT_ENABLED) {
    return NextResponse.json({ error: "urlImportDisabled" }, { status: 503 });
  }
  try {
    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "URL is required" },
        { status: 400 }
      );
    }

    // `api/` is outside the proxy matcher, so this route checks the session itself.
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { url, locale } = parsed.data;

    const acceptLanguage =
      locale === "ar"
        ? "ar-EG,ar;q=0.9,en-US;q=0.8,en;q=0.7"
        : "en-US,en;q=0.9,ar-EG;q=0.8,ar;q=0.7";

    let page: Awaited<ReturnType<typeof fetchPublicHtml>>;
    try {
      page = await withPageSlot(() =>
        fetchPublicHtml(url, {
          headers: {
            "user-agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            accept:
              "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "accept-language": acceptLanguage,
            "upgrade-insecure-requests": "1",
          },
        })
      );
    } catch (error) {
      if (error instanceof PageQueueFullError) {
        return NextResponse.json({ error: "busy" }, { status: 503, headers: { "retry-after": "5" } });
      }
      if (error instanceof SafeFetchError) {
        return NextResponse.json({ error: `Failed to fetch page (${error.code})` }, { status: 400 });
      }
      throw error;
    }

    if (page.status < 200 || page.status >= 300) {
      return NextResponse.json(
        { error: `Failed to fetch page (status ${page.status})` },
        { status: 400 }
      );
    }

    const finalUrl = page.finalUrl;
    const $ = load(stripUnusedMarkup(page.html));

    const jsonLdProduct = extractProductFromJsonLd($, finalUrl);

    const titleFromMeta =
      getFirstMetaContent($, [
        'meta[property="og:title"]',
        'meta[name="twitter:title"]',
      ]) ||
      $("title").first().text().trim() ||
      undefined;

    const titleFromAmazon = isAmazonUrl(finalUrl)
      ? getFirstText($, ["#productTitle", "#title #productTitle", "h1#title"])
      : undefined;

    const title =
      titleFromAmazon ||
      jsonLdProduct?.name ||
      titleFromMeta;

    const descriptionFromMeta = getFirstMetaContent($, [
      'meta[property="og:description"]',
      'meta[name="twitter:description"]',
      'meta[name="description"]',
    ]);

    const descriptionFromAmazon = isAmazonUrl(finalUrl)
      ? extractAmazonDescription($)
      : undefined;

    const description =
      descriptionFromAmazon ||
      jsonLdProduct?.description ||
      getFirstText($, ['meta[itemprop="description"]']) ||
      getFirstText($, ["#description", "#product-description", ".product-description"]) ||
      descriptionFromMeta;

    const priceTextFromMeta =
      getFirstMetaContent($, ['meta[property="product:price:amount"]']) ||
      getFirstMetaContent($, ['meta[property="product:price"]']) ||
      getFirstMetaContent($, ['meta[property="og:price:amount"]']) ||
      getFirstMetaContent($, ['meta[property="og:price"]']) ||
      getFirstMetaContent($, ['meta[itemprop="price"]']) ||
      getFirstMetaContent($, ['meta[name="price"]']) ||
      undefined;

    const priceTextFromAmazon = isAmazonUrl(finalUrl)
      ? extractAmazonPriceText($)
      : undefined;

    const priceFromJsonLd = extractPriceFromJsonLd($);
    const priceAmount =
      jsonLdProduct?.priceAmount ||
      priceFromJsonLd?.amount ||
      toNumberFromUnknown(priceTextFromAmazon) ||
      toNumberFromUnknown(priceTextFromMeta) ||
      undefined;

    const priceCurrency =
      jsonLdProduct?.priceCurrency ||
      priceFromJsonLd?.currency ||
      getFirstMetaContent($, ['meta[property="product:price:currency"]']) ||
      getFirstMetaContent($, ['meta[property="og:price:currency"]']) ||
      undefined;

    const imageCandidatesMeta = [
      ...$('meta[property="og:image"]')
        .map((_, el) => $(el).attr("content") || "")
        .get(),
      ...$('meta[property="og:image:url"]')
        .map((_, el) => $(el).attr("content") || "")
        .get(),
      ...$('meta[name="twitter:image"]')
        .map((_, el) => $(el).attr("content") || "")
        .get(),
    ]
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => toAbsoluteUrl(finalUrl, v))
      .filter((v): v is string => Boolean(v));

    const imageCandidatesAmazon = isAmazonUrl(finalUrl)
      ? extractAmazonImages($, finalUrl)
      : [];

    const images = uniq([
      ...imageCandidatesAmazon,
      ...(jsonLdProduct?.images || []),
      ...imageCandidatesMeta,
    ]).slice(0, 1);

    const bulletPointsFromJsonLd = (jsonLdProduct?.additionalProperties || []).map(
      (p) => `${p.name}: ${p.value}`
    );

    const bulletPointsFromAmazon = isAmazonUrl(finalUrl)
      ? uniq([
          ...$("#feature-bullets li")
            .map((_, el) => normalizeText($(el).text()))
            .get()
            .filter(Boolean)
            .filter((t) => t.length >= 3 && t.length <= 180),
          ...extractSpecTableBullets($, [
            "#productDetails_techSpec_section_1",
            "#productDetails_techSpec_section_2",
            "#productDetails_detailBullets_sections1",
            "#productDetails_detailBullets_sections2",
          ]),
          ...$("#detailBullets_feature_div li")
            .map((_, el) => normalizeText($(el).text()))
            .get()
            .filter(Boolean)
            .map((t) => t.replace(/\s*:\s*/g, ": "))
            .filter((t) => t.includes(": ") && t.length <= 200),
        ])
      : [];

    const bulletPointsGeneric = extractGenericFeatureBullets($);

    const bulletPoints = uniq([
      ...bulletPointsFromAmazon,
      ...bulletPointsFromJsonLd,
      ...bulletPointsGeneric,
    ])
      .map((t) => normalizeText(t))
      .filter(Boolean)
      .filter((t) => t.toLowerCase() !== "amazon" && t.toLowerCase() !== "amazon.eg")
      .slice(0, 10);

    // If Amazon returns generic/short title, try hard fallback to product title
    const normalizedTitle = (title || "").toLowerCase().trim();
    const shouldForceAmazonTitle =
      isAmazonUrl(finalUrl) &&
      (!title || normalizedTitle === "amazon" || normalizedTitle === "amazon.eg" || normalizedTitle.length < 8);

    const finalTitle = shouldForceAmazonTitle
      ? titleFromAmazon || titleFromMeta
      : title;

    const shipping = extractShippingFromPage($, jsonLdProduct, bulletPoints);

    return NextResponse.json(
      {
        url: finalUrl,
        title: finalTitle,
        description,
        price: priceTextFromAmazon || priceTextFromMeta,
        priceAmount,
        priceCurrency,
        images,
        bulletPoints,
        weight: shipping.weight,
        weightUnit: shipping.weightUnit,
        dimensions: {
          length: shipping.length,
          width: shipping.width,
          height: shipping.height,
          unit: shipping.unit,
          weight: shipping.weight,
          weightUnit: shipping.weightUnit,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("fetch-product route error:", error);
    return NextResponse.json(
      { error: "Failed to fetch product" },
      { status: 500 }
    );
  }
}

