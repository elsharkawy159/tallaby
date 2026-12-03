import { replaceExtension } from "@workspace/lib/images";
import { encodeJpeg } from "@workspace/lib/images/client";

/**
 * Shrinks a payment proof in the browser so it fits a server action request
 * (1 MB by default in Next.js): at most `maxSide` px on the long side,
 * re-encoded as JPEG, lowering the quality until it is under `maxBytes`.
 * Returns the file unchanged when it already fits or the browser cannot decode
 * it (the server still checks size and type). Public photos use `shrinkPhoto`.
 */
export async function compressImage(file: File, { maxSide = 1600, maxBytes = 900 * 1024 } = {}): Promise<File> {
  if (file.size <= maxBytes && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const blob = await encodeJpeg(file, { maxSide, maxBytes, qualities: [0.85, 0.7, 0.55, 0.4] });
    return blob ? new File([blob], replaceExtension(file.name, "jpg"), { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}
