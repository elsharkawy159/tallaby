"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { ImagePlus, ImageUp, LoaderCircle, Trash2, Upload, UploadCloud, Video } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@workspace/ui/components/avatar";
import { Button } from "@workspace/ui/components/button";
import { FieldHint, LabelNote, SMALL_BUTTON_CLASS } from "@/components/form/form-ui";
import { SellerButton } from "@/components/seller-ui";
import { SELLER_IMAGE_ACCEPT, SELLER_IMAGE_ACCEPT_ATTR, uploadProductVideo, useSellerUpload } from "@/components/inputs/use-seller-upload";
import { PRODUCT_VIDEO_MAX_MB, isVideoFile, productVideoProblem } from "@workspace/lib/products/product-videos";
import { isHeroBannerVideo } from "@workspace/store-sections/hero-banners";
import { storeLogoSrc } from "@/components/stores/store-logo.client";
import { isOptimizableImage } from "@/lib/image-hosts";
import { cn, getPublicUrl } from "@/lib/utils";

/**
 * Logo and banner pickers for store settings, as controlled fields
 * (value = public URL or legacy bucket path, "" = none). Same look as the
 * identity section of /settings; uploads go through useSellerUpload.
 */

function useUploadPreview(folder: "logos" | "banners", onUploaded: (url: string) => void, websiteStoreId?: string) {
  const { upload, isUploading } = useSellerUpload({ folder, websiteStoreId });
  const [preview, setPreview] = useState<string | null>(null);
  const pick = async (file: File) => {
    const blob = URL.createObjectURL(file);
    setPreview(blob);
    const url = await upload(file);
    if (url) onUploaded(url);
    setPreview(null);
    URL.revokeObjectURL(blob);
  };
  return { pick, preview, isUploading };
}

/**
 * One MP4 video for a banner that takes video (Website › Design › Store
 * banner): checked like a product video, uploaded the same way (the seller's
 * folder of the public `products` bucket, 50 MB), and handed on as its public URL.
 */
function useVideoUpload(onUploaded: (url: string) => void, websiteStoreId?: string) {
  const t = useTranslations("websiteDesign.banners");
  const [progress, setProgress] = useState<number | null>(null);
  const pick = async (file: File) => {
    const problem = productVideoProblem(file);
    if (problem) {
      toast.error(t(problem === "type" ? "videoType" : "videoTooLarge", { max: PRODUCT_VIDEO_MAX_MB }));
      return;
    }
    setProgress(0);
    try {
      const path = await uploadProductVideo(file, setProgress, undefined, websiteStoreId);
      onUploaded(getPublicUrl(path, "products"));
    } catch (error) {
      console.error("Banner video upload failed:", error);
      toast.error(t("videoFailed"));
    } finally {
      setProgress(null);
    }
  };
  return { pick, progress, isUploading: progress !== null };
}

export function LogoField({
  value,
  onChange,
  name,
  disabled,
  websiteStoreId,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Store name, for the fallback initial. */
  name: string;
  disabled?: boolean;
  /** A Website page's store: staff of a shared store upload into the owner's folder (F-09d). */
  websiteStoreId?: string;
}) {
  const t = useTranslations("settings");
  const inputRef = useRef<HTMLInputElement>(null);
  const logo = useUploadPreview("logos", onChange, websiteStoreId);
  const src = logo.preview ?? storeLogoSrc(value);

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative">
        <Avatar className="size-22 border bg-muted">
          <AvatarImage src={src} alt={t("identity.logo")} className="object-cover" />
          <AvatarFallback className="bg-muted text-2xl font-semibold text-faint">
            {name.slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        {logo.isUploading && (
          <div className="absolute inset-0 grid place-items-center rounded-full bg-black/40">
            <LoaderCircle className="size-5 animate-spin text-white" />
          </div>
        )}
      </div>
      <div className="min-w-[200px] flex-1">
        <p className="text-sm font-semibold">{t("identity.logo")}</p>
        <FieldHint className="mt-0.5 mb-2.5">{t("identity.logoHint")}</FieldHint>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="neutral"
            className={SMALL_BUTTON_CLASS}
            disabled={disabled || logo.isUploading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload />
            {value ? t("identity.changeLogo") : t("identity.uploadLogo")}
          </Button>
          {value && (
            <Button
              type="button"
              variant="soft"
              className={cn(SMALL_BUTTON_CLASS, "text-destructive hover:bg-destructive-soft hover:text-destructive")}
              disabled={disabled || logo.isUploading}
              onClick={() => onChange("")}
            >
              <Trash2 />
              {t("identity.remove")}
            </Button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={SELLER_IMAGE_ACCEPT_ATTR}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void logo.pick(file);
          }}
        />
      </div>
    </div>
  );
}

export function BannerField({
  value,
  onChange,
  disabled,
  label,
  sizeNote,
  removable = true,
  video = false,
  websiteStoreId,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Field label and size note for other wide images (e.g. the SEO share image). */
  label?: string;
  sizeNote?: string;
  /** False hides the remove button (an image that must stay, like a hero photo). */
  removable?: boolean;
  /** Also takes an MP4 video (shown muted and looping); the value is then the video's URL. */
  video?: boolean;
  /** A Website page's store: staff of a shared store upload into the owner's folder (F-09d). */
  websiteStoreId?: string;
}) {
  const t = useTranslations("settings");
  const tv = useTranslations("websiteDesign.banners");
  const banner = useUploadPreview("banners", onChange, websiteStoreId);
  const videoInput = useRef<HTMLInputElement>(null);
  const clip = useVideoUpload(onChange, websiteStoreId);
  const busy = banner.isUploading || clip.isUploading;
  const src = banner.preview ?? storeLogoSrc(value);
  const drop = useDropzone({
    // "video/*" so another video format gets a clear message instead of vanishing.
    accept: video ? { ...SELLER_IMAGE_ACCEPT, "video/*": [".mp4"] } : SELLER_IMAGE_ACCEPT,
    multiple: false,
    // The plain <input accept="…video/*,.mp4"> lists videos in the OS dialog; the
    // File System Access picker built from this map left MP4 files out.
    useFsAccessApi: false,
    disabled: disabled || busy,
    noClick: Boolean(src),
    noKeyboard: Boolean(src),
    onDrop: ([file], [rejected]) => {
      const picked = file ?? (video ? rejected?.file : undefined);
      if (!picked) return;
      if (video && isVideoFile(picked)) void clip.pick(picked);
      else if (file) void banner.pick(file);
    },
  });

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex flex-1 flex-wrap justify-between gap-2 text-[13px] font-semibold">
          {label ?? t("fields.banner")}
          <LabelNote>{sizeNote ?? t("identity.bannerSize")}</LabelNote>
        </p>
        {video && (
          <>
            <input
              ref={videoInput}
              type="file"
              hidden
              accept="video/mp4,.mp4"
              disabled={disabled || busy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void clip.pick(file);
              }}
            />
            <Button type="button" variant="neutral" className={SMALL_BUTTON_CLASS} disabled={disabled || busy} onClick={() => videoInput.current?.click()}>
              <Video aria-hidden />
              {tv("uploadVideo")}
            </Button>
          </>
        )}
      </div>
      <div
        {...drop.getRootProps({ "aria-label": src ? undefined : video ? tv("empty") : t("identity.bannerEmpty") })}
        className={cn(
          "relative aspect-[2.4/1] overflow-hidden rounded-xl border bg-muted outline-none sm:aspect-[4/1]",
          !src &&
            "cursor-pointer border-[1.5px] border-dashed border-input transition-colors hover:border-primary hover:bg-primary-soft focus-visible:border-primary",
          drop.isDragActive && "border-primary bg-primary-soft",
        )}
      >
        <input {...drop.getInputProps()} />
        {src ? (
          <>
            {video && isHeroBannerVideo(src) ? (
              <video src={src} autoPlay muted loop playsInline preload="metadata" aria-label={t("fields.banner")} className="absolute inset-0 size-full object-cover" />
            ) : (
              <Image
                src={src}
                alt={t("fields.banner")}
                fill
                sizes="(max-width: 768px) 100vw, 880px"
                className="object-cover"
                unoptimized={src.startsWith("blob:") || !isOptimizableImage(src)}
              />
            )}
            <div className="absolute end-3 bottom-3 flex gap-2">
              <Button
                type="button"
                variant="neutral"
                className={cn(SMALL_BUTTON_CLASS, "border-transparent bg-white/95 text-[#1f2a2e] hover:bg-white dark:bg-white/95")}
                disabled={disabled || busy}
                onClick={drop.open}
              >
                <ImageUp />
                {t("identity.changeBanner")}
              </Button>
              {removable && (
                <Button
                  type="button"
                  variant="neutral"
                  className={cn(SMALL_BUTTON_CLASS, "border-transparent bg-white/95 px-2.5 text-[#c62828] hover:bg-[#fdecec] dark:bg-white/95")}
                  disabled={disabled || busy}
                  onClick={() => onChange("")}
                  aria-label={t("identity.removeBanner")}
                >
                  <Trash2 />
                </Button>
              )}
            </div>
            {busy && (
              <div className="absolute inset-0 grid place-items-center bg-black/40">
                <UploadProgress progress={clip.progress} className="text-white" />
              </div>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-4 text-center text-muted-foreground">
            {busy ? <UploadProgress progress={clip.progress} /> : <ImagePlus className="size-7" />}
            <span className="text-sm">{video ? tv("empty") : t("identity.bannerEmpty")}</span>
            <FieldHint>{video ? tv("formats", { max: PRODUCT_VIDEO_MAX_MB }) : t("identity.formats")}</FieldHint>
          </div>
        )}
      </div>
    </div>
  );
}

/** A spinner, with the percentage while a video uploads. */
function UploadProgress({ progress, className }: { progress: number | null; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 text-sm font-semibold tabular-nums", className)}>
      <LoaderCircle className="size-6 animate-spin" />
      {progress !== null && <bdi dir="ltr">{Math.round(progress * 100)}%</bdi>}
    </span>
  );
}

/**
 * Square favicon picker (same upload as the logo; shown in browser tabs), in
 * the Website › Design look. Moved from design.client.tsx so other pages can
 * use the same field.
 */
export function FaviconField({
  value,
  onChange,
  disabled,
  websiteStoreId,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** A Website page's store: staff of a shared store upload into the owner's folder (F-09d). */
  websiteStoreId?: string;
}) {
  const t = useTranslations("websiteDesign.brand");
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, isUploading } = useSellerUpload({ folder: "logos", websiteStoreId });
  const src = storeLogoSrc(value);

  return (
    <UploadRow
      media={
        <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-(--s-fill) text-(--s-subtle)">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt={t("favicon")} className="size-8 object-contain" />
          ) : (
            <ImagePlus className="size-5" aria-hidden />
          )}
          {isUploading && (
            <span className="absolute inset-0 grid place-items-center bg-black/40">
              <LoaderCircle className="size-4 animate-spin text-white" aria-hidden />
            </span>
          )}
        </span>
      }
      title={t("favicon")}
      hint={t("faviconHint")}
    >
      <SellerButton variant="mini" size="xs" disabled={disabled || isUploading} onClick={() => inputRef.current?.click()}>
        <UploadCloud aria-hidden />
        {value ? t("changeFavicon") : t("uploadFavicon")}
      </SellerButton>
      {value && (
        <SellerButton variant="mini" size="xs" className="text-destructive [&_svg]:text-destructive" disabled={disabled || isUploading} onClick={() => onChange("")}>
          <Trash2 aria-hidden />
          {t("remove")}
        </SellerButton>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={SELLER_IMAGE_ACCEPT_ATTR}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const url = await upload(file);
          if (url) onChange(url);
        }}
      />
    </UploadRow>
  );
}

/** The design's upload row (`.up`): image, title, hint and small actions. */
function UploadRow({ media, title, hint, children }: { media: ReactNode; title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface) p-3.5">
      {media}
      <div className="min-w-0 flex-1">
        <b className="block text-sm font-bold text-(--s-ink)">{title}</b>
        <small className="block text-xs leading-[1.6] text-(--s-subtle)">{hint}</small>
        <div className="mt-2 flex flex-wrap gap-1.5">{children}</div>
      </div>
    </div>
  );
}
