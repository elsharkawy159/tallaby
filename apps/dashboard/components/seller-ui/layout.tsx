import { Suspense } from "react";
import type { LucideIcon } from "lucide-react";
import { PHONE_COMPACT_ACTIONS } from "./buttons";
import { PageHelpButton } from "./page-help-button.client";
import { cn } from "@/lib/utils";
import type { TutorialVideoId } from "@/lib/tutorials/tutorial-videos";

/* Page frame, cards and section headers: the design's `.pg`, `.hd`, `.card`, `.ch`, `.sec`, `.shd`. Server-safe. */

export type Tone = "primary" | "accent" | "success" | "danger" | "info" | "solid" | "neutral";

const TONE_CLASSES: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary-ink",
  accent: "bg-accent-soft text-accent-ink",
  success: "bg-success-soft text-success",
  danger: "bg-destructive-soft text-destructive",
  info: "bg-(--s-info-soft) text-(--s-info)",
  solid: "bg-(--s-solid) text-(--s-solid-fg)",
  neutral: "bg-(--s-fill) text-(--s-subtle)",
};

/**
 * The page's frame: padding, one width and the gap between sections. Every page starts with
 * it and never sets a width of its own, so the title and "How to use" sit in the same place
 * everywhere (owner, 2026-12-29, F-191). `narrow` keeps a form readable: what is under the
 * page header stays 960px wide, at the start of the page.
 */
export function PageContainer({
  narrow = false,
  className,
  ...props
}: React.ComponentProps<"div"> & { narrow?: boolean }) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-(--s-gap-page) p-(--s-pad-page) max-[1020px]:px-4 max-[1020px]:py-5 max-[600px]:gap-3.5 max-[600px]:px-3 max-[600px]:py-4",
        "max-w-[1360px]",
        narrow && "[&>:not(header)]:w-full [&>:not(header)]:max-w-[960px]",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Title, actions, then "How to use", always last, at the top of a page (F-191). "How to use" keeps its
 * corner at every width; when the page is short of room (phones, tablets) the actions go on a row of
 * their own under the title and the amber one stretches.
 * It plays the page's tutorial video when `video` is set, and opens its guide (page-help-button.client.tsx).
 * `help={false}` leaves it out (a header inside a dialog, or a second header on one page).
 */
export function PageHeader({
  title,
  description,
  actions,
  video,
  className,
  help = true,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** The tutorial that teaches this page. */
  video?: TutorialVideoId;
  className?: string;
  help?: boolean;
}) {
  return (
    <header
      className={cn(
        "grid grid-cols-[minmax(240px,1fr)_fit-content(70%)_auto] items-start gap-x-2 gap-y-3 max-[1180px]:grid-cols-[minmax(0,1fr)_auto]",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-(length:--s-fs-page) font-bold leading-[1.5] text-(--s-ink) max-[600px]:text-[22px]">{title}</h1>
        {description && (
          <div className="text-pretty text-(length:--s-fs-lead) leading-[1.7] text-(--s-muted) max-[600px]:text-[13.5px]">{description}</div>
        )}
      </div>
      {actions && (
        <div
          className={cn(
            "flex min-w-0 flex-wrap items-center justify-end gap-2 max-[1180px]:order-last max-[1180px]:col-span-full max-[1180px]:justify-start max-[720px]:[&>[data-sui-button=amber]]:flex-[1_1_auto]",
            PHONE_COMPACT_ACTIONS,
          )}
        >
          {actions}
        </div>
      )}
      {help && (
        // Always the last column, with or without actions.
        <div className="col-start-3 max-[1180px]:col-start-2 max-[1180px]:row-start-1">
          <Suspense fallback={null}>
            <PageHelpButton video={video} />
          </Suspense>
        </div>
      )}
    </header>
  );
}

/** Rounded square holding an icon (`.it`). */
export function IconTile({
  icon: Icon,
  tone = "primary",
  size = "md",
  className,
}: {
  icon: LucideIcon;
  tone?: Tone;
  /** md 36px, lg 46px. */
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center",
        size === "md" ? "size-(--s-h-sm) rounded-xl [&_svg]:size-4" : "size-[46px] rounded-[15px] [&_svg]:size-[22px]",
        TONE_CLASSES[tone],
        className,
      )}
    >
      <Icon aria-hidden />
    </span>
  );
}

/** The design's card surface. Use it wherever a page shows a block of content. */
export function SellerCard({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-(--s-r-card) border border-(--s-line) bg-(--s-glass) text-(--s-body) shadow-(--s-shadow-card) max-[600px]:rounded-[20px]",
        className,
      )}
      {...props}
    />
  );
}

/** A card's title row with an action opposite (`.ch`), for dashboard-style cards. */
export function SellerCardHeader({
  title,
  description,
  action,
  id,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    // Phones: an action that would leave the text under 160px goes below it.
    <div className={cn("flex items-start justify-between gap-3 px-(--s-pad-card) pt-(--s-pad-card) max-[600px]:flex-wrap max-[600px]:px-4 max-[600px]:pt-4", className)}>
      <div className="min-w-0 max-[600px]:flex-[1_1_160px]">
        <h3 id={id} className="flex items-center gap-2 text-(length:--s-fs-card) font-bold leading-normal text-(--s-ink)">
          {title}
        </h3>
        {description && <div className="text-[12.5px] leading-normal text-(--s-subtle)">{description}</div>}
      </div>
      {action}
    </div>
  );
}

/**
 * Settings-style card (`.sec` + `.shd`): icon, title, explanation, an optional
 * action opposite the title, then the content with an 18px gap.
 */
export function SectionCard({
  icon,
  tone,
  title,
  description,
  action,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  icon?: LucideIcon;
  tone?: Tone;
  /** Left out on a page with one card: the page header already says it. */
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <SellerCard
      className={cn(
        "flex scroll-mt-24 flex-col gap-4 p-(--s-pad-card) max-[720px]:gap-4 max-[720px]:px-4 max-[720px]:pb-5 max-[720px]:pt-[18px]",
        // A switch in the header turns the whole card on: its border shows it (toggleCardClass's rule).
        "transition-[border-color] duration-150 has-[>[data-card-head]_input[role=switch]:checked]:border-(--s-primary)",
        className,
      )}
      {...props}
    >
      {/* Phones: an action that would leave the text under 160px goes below it; a switch still fits beside it. */}
      {title && (
        <div data-card-head="" className="flex items-start gap-3.5 max-[720px]:gap-2.5 max-[600px]:flex-wrap">
          {icon && <IconTile icon={icon} tone={tone} className="max-[720px]:size-[34px]" />}
          <div className="min-w-0 flex-1 max-[600px]:basis-40">
            <h2 className="flex flex-wrap items-center gap-2 text-(length:--s-fs-section) font-bold leading-normal text-(--s-ink)">
              {title}
            </h2>
            {description && <div className="text-pretty text-[13px] text-(--s-subtle)">{description}</div>}
          </div>
          {action && <div className="mt-0.5 shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </SellerCard>
  );
}

/** Two equal columns that stack at 860px (`.g2c`). */
export function TwoColumns({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("grid grid-cols-2 items-start gap-4 max-[860px]:grid-cols-1 [&>*]:min-w-0", className)}
      {...props}
    />
  );
}
