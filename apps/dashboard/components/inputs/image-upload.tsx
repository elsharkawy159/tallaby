"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, LoaderCircle, Play, Plus, Trash2 } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { PRODUCT_VIDEO_MAX_MB, isVideoFile, productVideoProblem } from "@workspace/lib/products/product-videos";
import { uploadProductImage, uploadProductVideo } from "@/components/inputs/use-seller-upload";
import { cn, getPublicUrl } from "@/lib/utils";
import { PRODUCT_IMAGE_ACCEPT } from "@/lib/images/image-format.lib";
import { prepareImageForUpload } from "@/lib/images/prepare-image.client";
import { RemoteImage } from "@/components/media/remote-image";
import { useProductStoreId } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";

interface FileToUpload {
  file?: File;
  preview?: string;
  liveSource: string | null;
  isUploaded: boolean;
}

interface ImageUploadProps {
  onChange: (value: string[]) => void;
  value: string[];
  /** Kept for call-site compatibility; uploads don't touch other fields. */
  form?: UseFormReturn<any>;
  /** Uploads always go to the seller's folder of `products` (uploadProductImage). */
  bucket: "products";
  maxImages?: number;
  /** Compact square layout for tight spaces (e.g. a table cell). */
  compact?: boolean;
  /** Takes MP4 videos too; they are a list of their own, shown after the photos. */
  videos?: {
    value: string[];
    onChange: (value: string[]) => void;
    max: number;
    /** True while a video uploads: the form waits before saving. */
    onBusyChange?: (busy: boolean) => void;
  };
}

type UploadingVideo = { key: string; name: string; progress: number };

/** The photo size the uploader checks (validateImage), for the hint. */
const PHOTO_MAX_MB = 10;

const keyOf = (file: FileToUpload) => file.liveSource || file.preview || "";

/**
 * Product image grid: the cover takes a 2×2 tile, the rest follow, and tiles
 * reorder by drag. Files upload to Supabase as soon as they're dropped.
 */
export function ImageUpload({
  onChange,
  value,
  bucket,
  maxImages = 5,
  compact = false,
  videos,
}: ImageUploadProps) {
  const tToast = useTranslations("toast");
  const t = useTranslations("inputs.imageUpload");
  // The Products page's store: a staff member's uploads go to the owner's folder (F-09d).
  const storeId = useProductStoreId();

  const [files, setFiles] = useState<FileToUpload[]>(() =>
    value.map((file) => ({ liveSource: file, isUploaded: true }))
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [uploadingVideos, setUploadingVideos] = useState<UploadingVideo[]>([]);
  // Uploads end one by one, after other changes: they add to the latest list.
  const videosRef = useRef(videos);
  useEffect(() => {
    videosRef.current = videos;
  });
  const videoBusy = uploadingVideos.length > 0;
  useEffect(() => {
    videosRef.current?.onBusyChange?.(videoBusy);
  }, [videoBusy]);

  // Keep local state in sync when the form value changes externally (import, draft restore).
  useEffect(() => {
    if (files.some((f) => !f.isUploaded)) return;
    const current = files.map((f) => f.liveSource).filter((v): v is string => Boolean(v));
    const isSame = current.length === value.length && current.every((v, i) => v === value[i]);
    if (!isSame) setFiles(value.map((file) => ({ liveSource: file, isUploaded: true })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Revoke blob previews on unmount.
  useEffect(() => {
    return () => {
      files.forEach((file) => {
        if (file.preview?.startsWith("blob:")) URL.revokeObjectURL(file.preview);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const removeFile = useCallback(
    (source: string) => {
      setFiles((prev) =>
        prev.filter((item) => {
          const match = item.liveSource === source || item.preview === source;
          if (match && item.preview?.startsWith("blob:")) URL.revokeObjectURL(item.preview);
          return !match;
        })
      );
      const next = value.filter((item) => item !== source);
      if (next.length !== value.length) onChange(next);
    },
    [onChange, value]
  );

  const uploadFile = useCallback(
    async (file: File): Promise<string | null> => {
      try {
        // Signed upload into the seller's own folder (the bucket refuses direct writes, 0153).
        const path = await uploadProductImage(file, storeId);
        setFiles((prev) =>
          prev.map((item) =>
            item.file === file ? { ...item, liveSource: path, isUploaded: true } : item
          )
        );
        return path;
      } catch {
        setFiles((prev) => prev.filter((item) => item.file !== file));
        toast.error(tToast("uploadError", { fileName: file.name }));
        return null;
      }
    },
    [tToast, storeId]
  );

  const uploadVideo = async (file: File) => {
    const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;
    setUploadingVideos((list) => [...list, { key, name: file.name, progress: 0 }]);
    try {
      const path = await uploadProductVideo(file, (progress) =>
        setUploadingVideos((list) => list.map((item) => (item.key === key ? { ...item, progress } : item))),
        storeId
      );
      const current = videosRef.current;
      if (current) {
        const next = [...current.value, path];
        videosRef.current = { ...current, value: next };
        current.onChange(next);
      }
    } catch (error) {
      console.error("Product video upload failed:", error);
      toast.error(tToast("uploadError", { fileName: file.name }));
    } finally {
      setUploadingVideos((list) => list.filter((item) => item.key !== key));
    }
  };

  const addVideos = (picked: File[]) => {
    if (!videos) return;
    let room = videos.max - videos.value.length - uploadingVideos.length;
    for (const file of picked) {
      const problem = productVideoProblem(file);
      if (problem) {
        toast.error(t(problem === "type" ? "videoType" : "videoTooLarge", { max: PRODUCT_VIDEO_MAX_MB }));
        continue;
      }
      if (room <= 0) {
        toast.error(t("tooManyVideos", { max: videos.max }));
        break;
      }
      room -= 1;
      void uploadVideo(file);
    }
  };

  const onDrop = useCallback(
    async (dropped: File[]) => {
      const acceptedFiles = videos ? dropped.filter((file) => !isVideoFile(file)) : dropped;
      addVideos(dropped.filter((file) => !acceptedFiles.includes(file)));
      if (acceptedFiles.length === 0) return;
      const availableSlots = maxImages - files.length;
      if (availableSlots <= 0) {
        toast.error(tToast("maxImagesAllowed", { max: maxImages }));
        return;
      }

      const toProcess = acceptedFiles.slice(0, availableSlots);
      const skipped = acceptedFiles.length - toProcess.length;
      if (skipped > 0) {
        toast.warning(tToast("onlyMoreImagesAllowed", { available: availableSlots, skipped }));
      }

      const checked = await Promise.all(
        toProcess.map(async (file) => {
          try {
            // HEIC, BMP, TIFF… become a JPEG here, so the preview and upload use that copy.
            return await prepareImageForUpload(file);
          } catch (error) {
            toast.error(
              error instanceof Error
                ? tToast.has(error.message)
                  ? tToast(error.message)
                  : error.message
                : t("unknownError")
            );
            return null;
          }
        })
      );
      const validFiles = checked.filter((file): file is File => file !== null);
      if (validFiles.length === 0) return;

      setFiles((prev) => [
        ...prev,
        ...validFiles.map((file) => ({
          file,
          preview: URL.createObjectURL(file),
          liveSource: null,
          isUploaded: false,
        })),
      ]);

      const uploaded = await Promise.all(validFiles.map(uploadFile));
      onChange([...value, ...uploaded.filter((path): path is string => path !== null)]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [files.length, maxImages, onChange, t, tToast, uploadFile, value, videos, uploadingVideos.length]
  );

  const videoCount = (videos?.value.length ?? 0) + uploadingVideos.length;
  const isMaxReached = files.length >= maxImages && (!videos || videoCount >= videos.max);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    // "video/*" so another video format gets a clear message instead of vanishing.
    accept: videos ? { ...PRODUCT_IMAGE_ACCEPT, "video/*": [".mp4"] } : PRODUCT_IMAGE_ACCEPT,
    onDrop,
    disabled: isMaxReached,
    maxFiles: maxImages + (videos?.max ?? 0),
    // Tile reordering uses native drag events too; don't treat those as file drops.
    noDragEventsBubbling: true,
  });

  const move = (from: number, to: number) => {
    if (from === to) return;
    const next = [...files];
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    setFiles(next);
    onChange(next.map((f) => f.liveSource).filter((s): s is string => s !== null));
  };

  const tileDragProps = (index: number) => ({
    draggable: files[index]?.isUploaded,
    onDragStart: (e: React.DragEvent) => {
      setDragIndex(index);
      e.dataTransfer.effectAllowed = "move";
    },
    onDragEnd: () => {
      setDragIndex(null);
      setOverIndex(null);
    },
    onDragOver: (e: React.DragEvent) => {
      if (dragIndex === null) return;
      e.preventDefault();
      setOverIndex(index);
    },
    onDragLeave: () => setOverIndex((current) => (current === index ? null : current)),
    onDrop: (e: React.DragEvent) => {
      if (dragIndex === null) return;
      e.preventDefault();
      move(dragIndex, index);
      setDragIndex(null);
      setOverIndex(null);
    },
  });

  const dropzone = (variant: "big" | "tile" | "compact") => (
    <div
      {...getRootProps()}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-dashed border-input bg-muted text-center text-xs text-muted-foreground transition-colors",
        "hover:border-primary hover:bg-primary-soft hover:text-primary-ink",
        isDragActive && "border-primary bg-primary-soft text-primary-ink",
        variant === "big" && "col-span-full px-4 py-8",
        variant === "tile" && "aspect-square p-2",
        variant === "compact" && "size-16 rounded-lg"
      )}
    >
      <input {...getInputProps()} />
      {variant === "big" ? (
        <>
          <span className="mb-1 grid size-11 place-items-center rounded-xl border bg-card text-primary-ink">
            <ImagePlus className="size-[18px]" />
          </span>
          <b className="text-(length:--s-fs-sub) font-semibold text-balance text-foreground">
            {isDragActive ? t("dropHere") : t(videos ? "dropMediaTitle" : "dropTitle")}
          </b>
          <span className="text-pretty">
            {videos ? t("mediaSizes", { photo: PHOTO_MAX_MB, video: PRODUCT_VIDEO_MAX_MB }) : t("photoSize", { photo: PHOTO_MAX_MB })}
            {" | "}
            {t("allowedTypes")} <bdi dir="ltr">{videos ? ".png, .jpg, .mp4" : ".png, .jpg"}</bdi>
          </span>
        </>
      ) : (
        <>
          <Plus className="size-[18px]" />
          {variant === "tile" && t("add")}
        </>
      )}
    </div>
  );

  if (compact) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {files.map((file, index) => (
          <Tile
            key={keyOf(file)}
            file={file}
            bucket={bucket}
            compact
            isOver={overIndex === index}
            onRemove={removeFile}
            removeLabel={t("removeImage")}
            {...tileDragProps(index)}
          />
        ))}
        {!isMaxReached && dropzone("compact")}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {files.length === 0 && videoCount === 0
          ? dropzone("big")
          : files.map((file, index) => (
              <Tile
                key={keyOf(file)}
                file={file}
                bucket={bucket}
                isCover={index === 0}
                coverLabel={t("cover")}
                isOver={overIndex === index}
                onRemove={removeFile}
                removeLabel={t("removeImage")}
                className={index === 0 ? "col-span-2 row-span-2" : undefined}
                {...tileDragProps(index)}
              />
            ))}
        {videos?.value.map((path) => (
          <VideoTile
            key={path}
            src={getPublicUrl(path, bucket)}
            removeLabel={t("removeVideo")}
            onRemove={() => videos.onChange(videos.value.filter((item) => item !== path))}
          />
        ))}
        {uploadingVideos.map((item) => (
          <div
            key={item.key}
            role="progressbar"
            aria-label={item.name}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(item.progress * 100)}
            className="grid aspect-square place-items-center rounded-xl border bg-muted"
          >
            <span className="flex flex-col items-center gap-1.5 text-xs text-muted-foreground">
              <LoaderCircle className="size-5 animate-spin" aria-hidden />
              <bdi dir="ltr" className="font-sans tabular-nums">{Math.round(item.progress * 100)}%</bdi>
            </span>
          </div>
        ))}
        {files.length + videoCount > 0 && !isMaxReached && dropzone("tile")}
      </div>
    </div>
  );
}

/** A saved video: its first frame with a play mark. */
function VideoTile({ src, removeLabel, onRemove }: { src: string; removeLabel: string; onRemove: () => void }) {
  return (
    <div className="group relative aspect-square overflow-hidden rounded-xl border bg-black">
      {/* #t=0.1: Safari shows no first frame without a start time. */}
      <video src={`${src}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />
      <span className="pointer-events-none absolute inset-0 grid place-items-center">
        <span className="grid size-9 place-items-center rounded-full bg-black/55 text-white">
          <Play className="size-4 fill-current" aria-hidden />
        </span>
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="absolute top-1.5 end-1.5 grid size-7 place-items-center rounded-lg bg-black/55 text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}

interface TileProps extends React.HTMLAttributes<HTMLDivElement> {
  file: FileToUpload;
  bucket: string;
  compact?: boolean;
  isCover?: boolean;
  coverLabel?: string;
  isOver: boolean;
  onRemove: (source: string) => void;
  removeLabel: string;
  draggable?: boolean;
}

function Tile({
  file,
  bucket,
  compact = false,
  isCover = false,
  coverLabel,
  isOver,
  onRemove,
  removeLabel,
  className,
  ...dragProps
}: TileProps) {
  const src = file.liveSource ? getPublicUrl(file.liveSource, bucket) : file.preview || "";
  const isUploading = !file.isUploaded;

  return (
    <div
      {...dragProps}
      className={cn(
        "group relative aspect-square overflow-hidden rounded-xl border bg-muted",
        compact ? "size-16 rounded-lg" : "cursor-grab active:cursor-grabbing",
        isOver && "outline-2 outline-offset-2 outline-primary outline-dashed",
        className
      )}
    >
      {src && (
        <RemoteImage src={src} alt="" fill sizes={compact ? "64px" : "(min-width: 768px) 240px, 50vw"} className="object-cover" draggable={false} />
      )}

      {isUploading && (
        <div className="absolute inset-0 grid place-items-center bg-black/50">
          <LoaderCircle className="size-5 animate-spin text-white" />
        </div>
      )}

      {isCover && !isUploading && (
        <span className="absolute top-2 start-2 rounded-full bg-primary px-2 text-[11px] leading-[22px] font-semibold text-primary-foreground">
          {coverLabel}
        </span>
      )}

      {!isUploading && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const source = file.liveSource || file.preview;
            if (source) onRemove(source);
          }}
          aria-label={removeLabel}
          className={cn(
            "absolute top-1.5 end-1.5 grid place-items-center rounded-lg bg-black/55 text-white transition-opacity",
            compact ? "size-6" : "size-7",
            "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          )}
        >
          <Trash2 className="size-3.5" />
        </button>
      )}
    </div>
  );
}
