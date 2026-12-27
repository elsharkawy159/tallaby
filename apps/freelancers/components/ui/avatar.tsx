import Image from "next/image";
import { freelancerImageUrl } from "@workspace/lib/freelancers";
import { cn } from "@workspace/ui/lib/utils";

/** A freelancer's photo, or the first letter of their name. Decorative: the name is always beside it. */
export function Avatar({ name, photoPath, size = 40, className }: { name: string; photoPath: string | null; size?: number; className?: string }) {
  const src = freelancerImageUrl(photoPath);
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full bg-primary-soft font-bold text-primary-ink", className)}
    >
      {src ? <Image src={src} alt="" width={size} height={size} className="size-full object-cover" /> : [...name][0]?.toUpperCase()}
    </span>
  );
}
