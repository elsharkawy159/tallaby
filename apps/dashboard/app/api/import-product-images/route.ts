import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getServiceClient } from "@workspace/db/supabase/service";
import { shrinkStoredPhoto } from "@/lib/images/shrink-photo.server";
import { fetchPublicImage, SafeFetchError } from "@workspace/lib/agents/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireProductSeller } from "@/lib/products/product-store.server";

const bodySchema = z.object({
  urls: z.array(z.string().url()).min(1),
  /** The product page's store: a staff member of that shared store may import too (F-09d). */
  storeId: z.string().max(64).optional(),
});

const MAX_BYTES = 2 * 1024 * 1024; // 2MB (match UI expectation)

const uniq = (items: string[]) => Array.from(new Set(items));

const getTodayDate = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Image URLs are required" },
        { status: 400 }
      );
    }

    // The products bucket has no write policies (0153): a signed-in seller (or, with the
    // page's store, its staff with products.manage, F-09d) only, then the service role.
    try {
      await requireProductSeller(parsed.data.storeId, "products.manage", { forWrite: true });
    } catch (error) {
      if (isAccessError(error)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      throw error;
    }
    const supabase = getServiceClient();

    const urls = uniq(parsed.data.urls).slice(0, 5);
    const uploadedPaths: string[] = [];
    const skipped: Array<{ url: string; reason: string }> = [];

    for (const url of urls) {
      try {
        // Public hosts only, 2 MB and 15 s per photo, type checked from the bytes
        // (2026-11-30: unbounded downloads froze the dashboard during bulk imports).
        let image: Awaited<ReturnType<typeof shrinkStoredPhoto>>;
        try {
          const original = await fetchPublicImage(url, { maxBytes: MAX_BYTES, timeoutMs: 15_000, maxRedirects: 3 });
          image = await shrinkStoredPhoto({ ...original, bytes: original.bytes as Uint8Array<ArrayBuffer> }, "catalog");
        } catch (error) {
          const code = error instanceof SafeFetchError ? error.code : "http_error";
          skipped.push({ url, reason: code === "too_large" ? "Image is larger than 2MB" : `Failed to download (${code})` });
          continue;
        }

        const folderName = getTodayDate();
        const fileName = `${folderName}/${crypto.randomUUID()}.${image.ext}`;

        const blob = new Blob([image.bytes], { type: image.mime });
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("products")
          .upload(fileName, blob, {
            contentType: image.mime,
            cacheControl: "31536000",
            upsert: false,
          });

        if (uploadError || !uploadData?.path) {
          skipped.push({ url, reason: uploadError?.message || "Upload failed" });
          continue;
        }

        uploadedPaths.push(uploadData.path);
      } catch (error) {
        console.error("import-product-images item error:", error);
        skipped.push({ url, reason: "Unexpected error downloading/uploading" });
      }
    }

    return NextResponse.json(
      { paths: uploadedPaths, skipped },
      { status: 200 }
    );
  } catch (error) {
    console.error("import-product-images route error:", error);
    return NextResponse.json(
      { error: "Failed to import product images" },
      { status: 500 }
    );
  }
}

