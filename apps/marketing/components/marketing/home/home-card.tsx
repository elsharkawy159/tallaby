import * as React from "react";
import { cn } from "@workspace/ui/lib/utils";
import { SectionHeading } from "@/components/marketing/site/layout-primitives";

/**
 * The home page's shared pieces (owner's redesign, 2026-12-26): a section heading with the deeper
 * amber, the feature card (a mock-up stage, then the title and one line) and the small rows and
 * chips the mock-ups are drawn with.
 */

/**
 * Cards in a row that swipes sideways on phones and tablets (up to 900 px, bleeding to the screen's
 * edges past the Container gutters). Add the wide grid with `min-[901px]:grid-cols-*`.
 */
export const HOME_SLIDE = cn(
  "no-scrollbar grid gap-[18px]",
  "max-[901px]:-mx-4 max-[901px]:snap-x max-[901px]:snap-proximity max-[901px]:scroll-px-4 max-[901px]:auto-cols-[min(87%,380px)] max-[901px]:grid-flow-col max-[901px]:overflow-x-auto max-[901px]:px-4 max-[901px]:pt-3.5 max-[901px]:pb-5",
  "sm:max-[901px]:-mx-6 sm:max-[901px]:scroll-px-6 sm:max-[901px]:px-6 max-[901px]:*:snap-start",
);

/** Four feature cards across, two on small laptops. */
export const HOME_BENTO_GRID = cn(HOME_SLIDE, "min-[901px]:grid-cols-2 min-[1081px]:grid-cols-4");

/** A bento card two columns wide, or two by two. */
export const HOME_WIDE = "min-[901px]:col-span-2";
export const HOME_BIG = "min-[901px]:col-span-2 min-[1081px]:row-span-2";

export function HomeHeading({ className, ...props }: React.ComponentProps<typeof SectionHeading>) {
  return <SectionHeading className={cn("gap-2.5 max-[901px]:mb-6 [&_h2]:leading-[1.4] [&_h2_em]:text-ink-accent", className)} {...props} />;
}

/** The mock-up area of a card. */
export function HomeStage({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex min-h-[200px] flex-col justify-center gap-2.5 rounded-2xl bg-stage p-3.5 text-ink-900 min-[901px]:p-5", className)} {...props} />;
}

export function HomeCard({
  id,
  title,
  body,
  stage,
  badge,
  big,
  soon,
  interactive,
  className,
  stageClassName,
}: {
  id?: string;
  title: React.ReactNode;
  body: React.ReactNode;
  stage: React.ReactNode;
  /** A small pill after the title, e.g. "Soon" for a feature that is not live. */
  badge?: React.ReactNode;
  /** The section's main card: its stage fills the height and its title is larger. */
  big?: boolean;
  /** Not live yet: a dashed border and no shadow. */
  soon?: boolean;
  /** The stage holds real controls; otherwise it is a picture, hidden from screen readers. */
  interactive?: boolean;
  className?: string;
  stageClassName?: string;
}) {
  return (
    <article
      id={id}
      className={cn("flex min-w-0 flex-col rounded-card border border-line bg-surface p-5", soon ? "border-dashed border-line-strong" : "shadow-soft dark:shadow-none", big && HOME_BIG, className)}
    >
      <HomeStage aria-hidden={interactive ? undefined : true} className={cn(big && "flex-1 justify-start gap-3.5 min-[901px]:p-6", stageClassName)}>
        {stage}
      </HomeStage>
      <h3 className={cn("mt-[18px] flex flex-wrap items-center gap-x-2 gap-y-1 leading-normal font-bold text-ink-900", big ? "text-[22px]" : "text-lg")}>
        {title}
        {badge}
      </h3>
      <p className="mt-1 text-[15px] text-pretty text-ink-500">{body}</p>
    </article>
  );
}

/** A white row inside a mock-up. */
export function MockRow({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-semibold", className)} {...props} />;
}

/** A white pill inside a mock-up. */
export function MockChip({ className, ...props }: React.ComponentProps<"span">) {
  return <span className={cn("inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap", className)} {...props} />;
}

/** Delay and run time for one looping mock element (the `mk-*` classes in marketing.css). */
export function loop(delay: number, run?: number): React.CSSProperties {
  return { "--mk-delay": `${delay}s`, ...(run ? { "--mk-run": `${run}s` } : {}) } as React.CSSProperties;
}
