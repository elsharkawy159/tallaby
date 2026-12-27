import Image from "next/image";
import { cn } from "@workspace/ui/lib/utils";

/** Tallaby's word mark. White on dark surfaces; `onDark` when the surface is dark in both themes. */
export function Logo({ alt, onDark = false, className }: { alt: string; onDark?: boolean; className?: string }) {
  return <Image src="/logo-word.png" alt={alt} width={120} height={31} priority className={cn("h-7 w-auto", onDark ? "brightness-0 invert" : "dark:brightness-0 dark:invert", className)} />;
}
