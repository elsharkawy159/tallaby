import { ArrowRight, type LucideIcon } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { FreshPage } from "@/components/fresh-page.client";
import { Link } from "@/i18n/navigation";

/* Page frame and cards with the seller dashboard's look (apps/dashboard/components/seller-ui/layout.tsx). */

export type Tone = "primary" | "accent" | "success" | "danger" | "neutral";

const TONES: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary-ink",
  accent: "bg-accent-soft text-accent-ink",
  success: "bg-success-soft text-success",
  danger: "bg-destructive-soft text-destructive",
  neutral: "bg-(--s-fill) text-(--s-subtle)",
};

/** Wraps every signed-in page and starts it fresh on each visit. `narrow` is the form column. */
export function PageContainer({ narrow = false, className, ...props }: React.ComponentProps<"div"> & { narrow?: boolean }) {
  return (
    <FreshPage>
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-(--s-gap-page) p-(--s-pad-page) max-[1020px]:px-4 max-[1020px]:py-5 max-[600px]:gap-3.5 max-[600px]:px-3 max-[600px]:py-4",
          narrow ? "max-w-[860px]" : "max-w-[1200px]",
          className,
        )}
        {...props}
      />
    </FreshPage>
  );
}

/** The page's h1, one line about it, and its actions. `back` leads to the list a form belongs to. */
export function PageHeader({ title, description, actions, back }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 max-[600px]:gap-2.5">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="-mt-2 inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-(--s-link) hover:underline">
            <ArrowRight aria-hidden className="size-4 ltr:rotate-180" />
            {back.label}
          </Link>
        )}
        <h1 className="text-(length:--s-fs-page) leading-[1.35] font-bold text-(--s-ink) max-[600px]:text-[19px]">{title}</h1>
        {description && <p className="mt-0.5 text-(length:--s-fs-lead) leading-[1.7] text-pretty text-(--s-muted) max-[600px]:text-[13.5px]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-[600px]:w-full max-[600px]:[&>[data-button=amber]]:flex-1">{actions}</div>}
    </header>
  );
}

export function IconTile({ icon: Icon, tone = "primary", className }: { icon: LucideIcon; tone?: Tone; className?: string }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-4", TONES[tone], className)}>
      <Icon aria-hidden />
    </span>
  );
}

export function Card({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn("min-w-0 rounded-(--s-r-card) border border-(--s-line) bg-(--s-glass) text-(--s-body) shadow-(--s-shadow-card) max-[600px]:rounded-[20px]", className)}
      {...props}
    />
  );
}

/** A card about one topic: icon, title, explanation, then its content. */
export function SectionCard({
  icon,
  tone,
  title,
  description,
  action,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & { icon?: LucideIcon; tone?: Tone; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className={cn("flex flex-col gap-4 p-(--s-pad-card) max-[600px]:p-4", className)} {...props}>
      <div className={cn("flex gap-3 max-[600px]:flex-wrap", description ? "items-start" : "items-center")}>
        {icon && <IconTile icon={icon} tone={tone} />}
        <div className="min-w-0 flex-1 max-[600px]:min-w-[180px]">
          <h2 className="text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink)">{title}</h2>
          {description && <p className="text-[13px] text-pretty text-(--s-subtle)">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </Card>
  );
}
