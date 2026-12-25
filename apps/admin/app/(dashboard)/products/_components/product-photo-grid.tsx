import { EmptyState, Pill } from "@/components/admin-ui";
import { cn } from "@workspace/ui/lib/utils";
import { ProductImage } from "./product-image";

/** Every photo in its order; the first one is the cover. */
export function ProductPhotoGrid({ images }: { images: string[] }) {
  if (images.length === 0) return <EmptyState title="No photos yet." hint="Add them on the edit page." />;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {images.map((image, index) => (
        <li key={`${index}-${image}`} className="relative">
          <ProductImage
            image={image}
            alt={`Photo ${index + 1}`}
            sizes="(max-width: 640px) 50vw, 256px"
            className={cn("aspect-square w-full rounded-lg", index === 0 && "border-primary")}
          />
          <Pill tone={index === 0 ? "primary" : "neutral"} className="absolute bottom-2 left-2">
            {index === 0 ? "Cover" : index + 1}
          </Pill>
        </li>
      ))}
    </ul>
  );
}
