"use client";

import type { CSSProperties } from "react";
import { Globe } from "lucide-react";
import { currencyLabelHtml } from "@workspace/lib";
import { COLOR_FIELDS, isHexColor } from "@workspace/store-editor/lib/design.lib";
import { storeFontFamily } from "@workspace/store-sections/fonts";
import { normalizeSocialLink } from "@workspace/store-sections/social";
import { cn } from "@workspace/ui/lib/utils";
import { Pill } from "@/components/admin-ui";
import { SocialIcon } from "./site-settings-fields.client";
import type { DesignValues, DetailsValues, SeoValues, SocialRow } from "./site-settings.dto";
import type { SiteSettingsSection } from "./site-settings.lib";

const classic = (key: string) => COLOR_FIELDS.find((f) => f.key === key)?.classic ?? "#000000";

/**
 * A small storefront drawn in the store's own colours and fonts: header,
 * a hero line, a product card and the footer with its social icons. The one
 * place on the page in the seller's brand, so a change is visible at once.
 */
export function StorePreview({
  className,
  details,
  design,
  social,
  host,
  focus,
}: {
  className: string;
  details: DetailsValues;
  design: DesignValues;
  social: SocialRow[];
  host: string;
  focus: SiteSettingsSection;
}) {
  const c = (key: string) => {
    const v = (design.colors as Record<string, string | undefined>)[key];
    return v && isHexColor(v) ? v : classic(key);
  };
  const radius = design.spacing.borderRadius ?? 8;
  const heading = storeFontFamily(design.typography.headingFont) ?? storeFontFamily("Readex Pro") ?? undefined;
  const body = storeFontFamily(design.typography.bodyFont) ?? storeFontFamily("Readex Pro") ?? undefined;
  const rtl = details.defaultLocale === "ar";
  const links = social.filter((row) => row.enabled && row.value.trim() && normalizeSocialLink(row.platform, row.value));
  const name = details.name.trim() || "Store";
  const category = (rtl ? details.storeCategoryAr : details.storeCategory) || (rtl ? details.storeCategory : details.storeCategoryAr);
  const amount = rtl ? "٤٥٠" : "450";
  const style = { fontFamily: body, background: c("background"), color: c("foreground") } satisfies CSSProperties;
  const ring = (on: boolean) => (on ? "outline outline-2 outline-offset-2 outline-accent" : "");

  return (
    <div className={cn("overflow-hidden rounded-xl border shadow-sm", className)} dir={rtl ? "rtl" : "ltr"} style={style}>
      <div className="flex items-center gap-1.5 border-b bg-muted px-3 py-1.5" dir="ltr">
        <span className="size-2 rounded-full bg-foreground/15" aria-hidden />
        <span className="size-2 rounded-full bg-foreground/15" aria-hidden />
        <span className="ms-2 flex min-w-0 flex-1 items-center gap-1.5 truncate rounded bg-background px-2 py-0.5 text-[11px] text-muted-foreground">
          {details.faviconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview only
            <img src={details.faviconUrl} alt="" className="size-3 shrink-0 rounded-sm object-contain" />
          ) : (
            <Globe className="size-3 shrink-0" aria-hidden />
          )}
          {host}
        </span>
      </div>

      <header className={cn("flex items-center justify-between gap-2 px-4 py-3", ring(focus === "details"))} style={{ borderBottom: `1px solid ${c("border")}` }}>
        <div className="flex min-w-0 items-center gap-2">
          {details.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview only
            <img src={details.logoUrl} alt="" className="h-7 max-w-20 shrink-0 object-contain" />
          ) : (
            <span className="grid size-7 shrink-0 place-items-center text-xs font-bold text-white" style={{ background: c("primary"), borderRadius: Math.min(radius, 14) }}>
              {name.charAt(0)}
            </span>
          )}
          <span className="truncate text-sm font-semibold" style={{ fontFamily: heading }}>
            {name}
          </span>
        </div>
        <span className="text-[11px]" style={{ color: c("muted") }}>
          {rtl ? "السلة (٢)" : "Cart (2)"}
        </span>
      </header>

      <div className={cn("space-y-3 px-4 py-5", ring(focus === "brand"))} style={{ background: c("secondary") }}>
        {category && (
          <span className="inline-block px-2 py-0.5 text-[10px] font-semibold text-white" style={{ background: c("accent"), borderRadius: radius }}>
            {category}
          </span>
        )}
        <p className="text-xl font-bold leading-tight" style={{ fontFamily: heading }}>
          {rtl ? "وصل حديثاً" : "New arrivals"}
        </p>
        <p className="line-clamp-2 text-xs" style={{ color: c("muted") }}>
          {details.description.trim() || (rtl ? "أفضل المنتجات المختارة لك، بتوصيل سريع لكل المحافظات." : "Hand-picked products, delivered fast across the country.")}
        </p>
        <div className="flex gap-2">
          <span className="px-3 py-1.5 text-xs font-semibold text-white" style={{ background: c("primary"), borderRadius: radius }}>
            {rtl ? "تسوق الآن" : "Shop now"}
          </span>
          <span className="px-3 py-1.5 text-xs font-semibold" style={{ border: `1px solid ${c("primary")}`, color: c("primary"), borderRadius: radius }}>
            {rtl ? "العروض" : "Offers"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 px-4 py-4">
        {[0, 1].map((i) => (
          <div key={i} className="overflow-hidden" style={{ border: `1px solid ${c("border")}`, borderRadius: radius }}>
            <div className="aspect-[4/3]" style={{ background: `linear-gradient(135deg, ${c("secondary")}, ${c("border")})` }} />
            <div className="space-y-0.5 p-2">
              <p className="truncate text-[11px] font-medium" style={{ fontFamily: heading }}>
                {rtl ? (i ? "حقيبة جلد" : "قميص قطن") : i ? "Leather bag" : "Cotton shirt"}
              </p>
              <p className="text-[11px] font-semibold" style={{ color: c("primary") }}>
                {amount} <span dangerouslySetInnerHTML={{ __html: currencyLabelHtml(details.currencyLabel, rtl ? "ar" : "en") }} />
              </p>
            </div>
          </div>
        ))}
      </div>

      <footer className={cn("space-y-2 px-4 py-3 text-[11px]", ring(focus === "social"))} style={{ borderTop: `1px solid ${c("border")}`, color: c("muted") }}>
        {(details.phone || details.whatsapp || details.email) && (
          <p className="truncate" dir="ltr">
            {[details.phone, details.whatsapp && `WhatsApp ${details.whatsapp}`, details.email].filter(Boolean).join("   ")}
          </p>
        )}
        {links.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {links.map((row) => (
              <SocialIcon key={row.platform} platform={row.platform} className="size-4" muted />
            ))}
          </div>
        ) : (
          focus === "social" && <p>No social links shown yet.</p>
        )}
        <p>© {name}</p>
      </footer>
    </div>
  );
}

/** A Google result and a link-share card, built from the SEO values. */
export function SeoPreview({ seo, storeName, host, description }: { seo: SeoValues; storeName: string; host: string; description: string }) {
  const template = seo.titleTemplate.trim() && seo.titleTemplate.split("%s").length === 2 ? seo.titleTemplate.trim() : `%s | ${storeName}`;
  const title = template.replace("%s", storeName);
  const text = seo.description.trim() || description.trim() || "Google writes its own snippet from the page when there is no description.";
  return (
    <div className="space-y-4">
      <div className={cn("rounded-xl border bg-background p-4", !seo.indexing && "opacity-60")}>
        <div className="mb-1 flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-full bg-muted">
            <Globe className="size-3.5 text-muted-foreground" aria-hidden />
          </span>
          <span className="min-w-0 text-xs leading-tight">
            <span className="block truncate">{storeName}</span>
            <span className="block truncate text-muted-foreground" dir="ltr">
              https://{host}
            </span>
          </span>
        </div>
        <p className="line-clamp-1 text-lg leading-snug text-[#1a0dab] dark:text-[#8ab4f8]">{title}</p>
        <p className="line-clamp-2 text-xs text-muted-foreground">{text}</p>
        {!seo.indexing && (
          <Pill className="mt-2">Hidden from search engines</Pill>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border bg-background">
        <div className="aspect-[1200/630] bg-muted">
          {seo.shareImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview only
            <img src={seo.shareImageUrl} alt="" className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center px-6 text-center text-xs text-muted-foreground">No share image. Apps show the logo or nothing.</div>
          )}
        </div>
        <div className="space-y-0.5 border-t p-3">
          <p className="truncate text-[11px] uppercase text-muted-foreground" dir="ltr">
            {host}
          </p>
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="line-clamp-1 text-xs text-muted-foreground">{text}</p>
        </div>
      </div>
    </div>
  );
}
