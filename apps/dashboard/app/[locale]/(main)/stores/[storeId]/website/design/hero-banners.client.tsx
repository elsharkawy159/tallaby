"use client";

import { useTranslations } from "next-intl";
import { FieldHint } from "@/components/form/form-ui";
import { BannerField } from "@/components/stores/brand-image-fields.client";
import { MAX_HERO_BANNERS, type HeroBanners } from "@workspace/store-sections/hero-banners";

/**
 * The home page hero's photos as a list (`@workspace/store-sections/hero-banners`). A carousel
 * hero adds and removes banners (one slide each, at least one); any other
 * hero only replaces its fixed photos. A banner can be an MP4 video instead
 * of a photo; the hero plays it muted and looping (not a Liquid slide or
 * photo, `video` false).
 */
export function HeroBannerList({
  kind,
  size,
  max = MAX_HERO_BANNERS,
  video = true,
  value,
  onChange,
  disabled,
  storeId,
}: {
  kind: HeroBanners["kind"];
  size?: HeroBanners["size"];
  /** Most banners a carousel takes (a Liquid slideshow's block cap). */
  max?: number;
  /** False when the hero can't play a video banner (a Liquid photo or slide). */
  video?: boolean;
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  /** The store: staff of a shared store upload into the owner's folder (F-09d). */
  storeId?: string;
}) {
  const t = useTranslations("websiteDesign.banners");
  const carousel = kind === "carousel";
  const sizeNote = size && t("sizeNote", { size: `${size.width}×${size.height}` });
  const set = (index: number, src: string) => {
    // Remove (empty src) drops a carousel slide; a fixed photo is only replaced.
    if (!src) onChange(value.filter((_, i) => i !== index));
    else onChange(value.map((old, i) => (i === index ? src : old)));
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold">{t("title")}</p>
        <FieldHint>{carousel ? t("carouselHint", { max }) : t("fixedHint")}</FieldHint>
        {size?.cropsOnPhones && <FieldHint>{t("phoneCropHint")}</FieldHint>}
        {video && <FieldHint>{t("videoHint")}</FieldHint>}
      </div>
      {value.map((src, index) => (
        <BannerField
          // Index keys: the list is positional, like the slides it maps to.
          key={index}
          value={src}
          onChange={(next) => set(index, next)}
          disabled={disabled}
          label={value.length > 1 ? t("item", { number: index + 1 }) : t("single")}
          sizeNote={sizeNote}
          removable={carousel && value.length > 1}
          video={video}
          websiteStoreId={storeId}
        />
      ))}
      {carousel && value.length < max && (
        <BannerField value="" onChange={(src) => src && onChange([...value, src])} disabled={disabled} label={t("add")} sizeNote={sizeNote} video={video} websiteStoreId={storeId} />
      )}
    </div>
  );
}
