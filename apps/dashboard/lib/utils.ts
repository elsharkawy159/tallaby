import { createClient } from "@/supabase/client";
import { clsx } from "clsx";
import slugify from "slugify";
import { twMerge } from "tailwind-merge";
import { isAcceptedImageFile } from "./images/image-format.lib";

export function cn(...inputs: any) {
  return twMerge(clsx(inputs));
}

export function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getPublicUrl(file: string, bucket = "products") {
  if (!file?.trim()) return "";

  // Already a full URL (e.g. seller logos from onboarding)
  if (file.startsWith("http://") || file.startsWith("https://")) {
    return file;
  }

  // Blob/data URLs used for local previews
  if (file.startsWith("blob:") || file.startsWith("data:")) {
    return file;
  }

  const supabase = createClient();
  const { data } = supabase.storage.from(bucket).getPublicUrl(file);
  return data.publicUrl;
}

export const generateImageName = (file: any) => {
  const folderName = getTodayDate();
  const baseName = file.name.substring(0, file.name.lastIndexOf("."));
  const fileExtension = file.name.split(".").pop(); // Extract file extension
  const slugifiedName = slugify(baseName, { lower: true, strict: true });
  return `${folderName}/${Date.now()}-${slugifiedName}.${fileExtension}`;
};

export const generateSlug = (text: any) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with -
    .replace(/&/g, "-and-") // Replace & with 'and'
    .replace(/[^\w\-]+/g, "") // Remove all non-word characters
    .replace(/\-\-+/g, "-"); // Replace multiple - with single -
};

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB, after the photo is made smaller

/**
 * Checks a photo's format and size. JPEG, PNG, WebP, GIF and AVIF pass, and so
 * does any other image the uploaders convert to JPEG (HEIC, BMP, TIFF…); SVG and
 * non-images don't (lib/images/image-format.lib.ts). Use `prepareImageForUpload`
 * to get the file to upload.
 */
export const validateImage = (file: any) => {
  return new Promise((resolve, reject: any) => {
    if (!isAcceptedImageFile({ name: String(file?.name ?? ""), type: String(file?.type ?? "") })) {
      // Message is a "toast" namespace key; callers translate it.
      reject(new Error("imageFormatInvalid"));
    } else if (file.size > MAX_SIZE) {
      reject(new Error("imageTooLarge"));
    } else {
      resolve(true);
    }
  });
};

export function getShareUrl(url?: string) {
  // Return an empty string during server-side rendering
  if (typeof window === "undefined") return "";

  const baseUrl = `${window.location.protocol}//${window.location.host}`;
  return `${baseUrl}${url ? `/${url}` : "/"}`;
}
