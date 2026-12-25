import Link from "next/link";
import { ChevronLeft, type LucideIcon } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { EntityAvatar, type EntityKind } from "./entity-avatar";
import { EntityChip, type EntityChipProps } from "./entity-chip";

/**
 * The top of every entity page: who or what this is, and a row of chips for
 * everything it connects to. Customer, seller, store, order and product pages
 * all open the same way, so moving between them always feels like one map.
 */
export function IdentityHeader({
  back,
  title,
  subtitle,
  avatar,
  icon: Icon,
  badges,
  contact,
  relations = [],
  actions,
  className,
}: {
  back: { href: string; label: string };
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** A person or store image; use `icon` for orders and products. */
  avatar?: { kind: EntityKind; name: string; src?: string | null; seed?: string };
  icon?: LucideIcon;
  badges?: React.ReactNode;
  /** How to reach them, or where to open it: a full row under the name. */
  contact?: React.ReactNode;
  relations?: EntityChipProps[];
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex min-w-0 flex-col gap-3", className)}>
      <Link href={back.href} className="inline-flex w-fit items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
        {back.label}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          {avatar ? (
            <EntityAvatar kind={avatar.kind} name={avatar.name} src={avatar.src} seed={avatar.seed} size="lg" />
          ) : Icon ? (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary-ink">
              <Icon className="size-6" aria-hidden />
            </span>
          ) : null}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 dir="auto" className="min-w-0 text-left text-[22px] leading-tight font-bold break-words">
                {title}
              </h1>
              {badges}
            </div>
            {subtitle ? <div className="mt-1 text-[13px] text-muted-foreground">{subtitle}</div> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {contact}
      {relations.length > 0 ? (
        // One sliding row on a phone, so what the page is about stays near the top.
        <nav
          aria-label="Related"
          className="flex items-center gap-2 border-t border-dashed pt-3 [scrollbar-width:none] max-sm:overflow-x-auto max-sm:pb-1 sm:flex-wrap [&::-webkit-scrollbar]:hidden"
        >
          {relations.map((chip) => (
            <EntityChip key={`${chip.role ?? ""}${chip.href}`} {...chip} className="max-sm:shrink-0" />
          ))}
        </nav>
      ) : null}
    </header>
  );
}
