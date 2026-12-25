import { Package } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { RemoteImage } from "@/components/media/remote-image";
import { getPublicUrl } from "@/lib/utils";

/** Photos are full links or paths in the `products` bucket. */
export function productImageUrl(image: string): string {
  return /^https?:\/\//.test(image) ? image : getPublicUrl(image, "products");
}

/** A square photo that fills its frame, with a box icon when there is none. `className` gives the frame its size. */
export function ProductImage({
  image,
  alt,
  sizes,
  className,
}: {
  image: string | null;
  alt: string;
  sizes: string;
  className?: string;
}) {
  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-md border bg-muted", className)}>
      {image ? (
        <RemoteImage src={productImageUrl(image)} alt={alt} fill sizes={sizes} className="object-cover" />
      ) : (
        <div className="flex size-full items-center justify-center">
          <Package className="size-4 text-faint" aria-hidden />
        </div>
      )}
    </div>
  );
}
