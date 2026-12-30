import Image from "next/image";
import {
  Bell,
  BookOpen,
  Boxes,
  CreditCard,
  FileText,
  FolderTree,
  Gift,
  Globe,
  LayoutGrid,
  type LucideIcon,
  Megaphone,
  MessageCircle,
  PackagePlus,
  Palette,
  Rocket,
  Ruler,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Truck,
  WandSparkles,
  Zap,
} from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { cn } from "@workspace/ui/lib/utils";
import type { ChangelogEntry, ChangelogIconName, ChangelogKind } from "@/lib/changelog/changelog.types";

/** The icons an entry may name (CHANGELOG_ICONS); typed so a missing one fails typecheck. */
const ICONS: Record<ChangelogIconName, LucideIcon> = {
  bell: Bell,
  "book-open": BookOpen,
  boxes: Boxes,
  "credit-card": CreditCard,
  "file-text": FileText,
  "folder-tree": FolderTree,
  gift: Gift,
  globe: Globe,
  "layout-grid": LayoutGrid,
  megaphone: Megaphone,
  "message-circle": MessageCircle,
  "package-plus": PackagePlus,
  palette: Palette,
  rocket: Rocket,
  ruler: Ruler,
  settings: Settings,
  "shopping-bag": ShoppingBag,
  sparkles: Sparkles,
  store: Store,
  tag: Tag,
  truck: Truck,
  "wand-sparkles": WandSparkles,
  whatsapp: WhatsAppIcon,
  zap: Zap,
};

/** "New" in amber, "Improved" in teal. */
export function ChangelogKindBadge({ kind, label, className }: { kind: ChangelogKind; label: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold",
        kind === "new" ? "bg-amber-100 text-amber-ink dark:bg-amber-600/15 dark:text-amber-600" : "bg-tint text-ink-brand",
        className,
      )}
    >
      {label}
    </span>
  );
}

/**
 * An entry's square card image, or, while it has none, a brand-gradient square
 * with its icon. `alt` is empty where a title next to it already says the same.
 */
export function ChangelogArt({
  entry,
  alt,
  sizes,
  priority,
  className,
}: {
  entry: Pick<ChangelogEntry, "image" | "icon">;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const box = cn("relative aspect-square overflow-hidden rounded-card-sm", className);
  if (entry.image) {
    return (
      <div className={box}>
        <Image src={entry.image} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    );
  }
  const Icon = ICONS[entry.icon ?? "sparkles"];
  return (
    <div
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={cn(box, "grid place-items-center bg-[linear-gradient(135deg,var(--color-teal-700),var(--color-teal-900))]")}
    >
      <div aria-hidden className="absolute -top-1/4 -end-1/4 size-3/4 rounded-full bg-[rgb(64_160_186/0.45)] blur-2xl" />
      <Icon aria-hidden className="relative size-[38%] text-amber-600" strokeWidth={1.6} />
    </div>
  );
}
