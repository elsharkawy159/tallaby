import Image from "next/image";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";

/** Tallaby's word mark, a link to the home page. White on dark surfaces; `onDark` when the surface is dark in both themes. */
export function Logo({ alt, onDark = false, className }: { alt: string; onDark?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex shrink-0 items-center", className)}>
      <Image src="/logo-word.png" alt={alt} width={120} height={31} priority className={cn("h-7 w-auto", onDark ? "brightness-0 invert" : "dark:brightness-0 dark:invert")} />
    </Link>
  );
}
