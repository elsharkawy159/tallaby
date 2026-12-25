import { getPublicUrl } from "@/lib/utils";
import type { Brand, Locale } from "./brands.types";

/** A saved logo is a full address or a path in the `brands` bucket. */
export function brandLogoSrc(logoUrl: string | null): string | undefined {
  if (!logoUrl) return undefined;
  return logoUrl.startsWith("http") ? logoUrl : getPublicUrl(logoUrl, "brands");
}

const PUBLIC_BRANDS = "/object/public/brands/";

/** The reverse, for the uploader, which works with paths. Brands store the full address: the marketplace uses it as it is. */
export function brandLogoPath(logoUrl: string | null): string {
  if (!logoUrl) return "";
  const at = logoUrl.indexOf(PUBLIC_BRANDS);
  return at === -1 ? logoUrl : decodeURIComponent(logoUrl.slice(at + PUBLIC_BRANDS.length).split("?")[0]!);
}

/** A brand's website as a link. Only http(s) opens; anything else is not a link. */
export function webAddress(website: string | null): { href: string; label: string } | null {
  if (!website || !/^https?:\/\//i.test(website)) return null;
  return { href: website, label: website.replace(/^https?:\/\//i, "").replace(/\/$/, "") };
}

export function getBrandDisplayName(
  brand: Brand,
  locale: Locale = "en"
): string {
  if (locale === "ar" && brand.nameAr) {
    return brand.nameAr;
  }
  return brand.name;
}

export function getBrandDisplaySlug(
  brand: Brand,
  locale: Locale = "en"
): string {
  if (locale === "ar" && brand.slugAr) {
    return brand.slugAr;
  }
  return brand.slug;
}

export function getBrandDisplayDescription(
  brand: Brand,
  locale: Locale = "en"
): string | null {
  if (locale === "ar" && brand.descriptionAr) {
    return brand.descriptionAr;
  }
  return brand.description || null;
}

export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "") // Remove special characters
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
    .trim();
}

export function generateSlugAr(name: string): string {
  // For Arabic, we'll use transliteration or keep Arabic characters
  // This is a basic implementation - you may want to enhance this
  return name
    .toLowerCase()
    .replace(/[^\u0600-\u06FF\s-]/g, "") // Keep Arabic characters
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
    .trim();
}
