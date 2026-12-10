import type { Ref } from "react";
import { Skeleton } from "@workspace/ui/components/skeleton";

/** Shared look for the auth pages (/login and /signup): `Seller Sign In v3`. Buttons are SellerButton with these sizes. */

export const PRIMARY_BUTTON = "h-[52px] w-full text-[15px] [&_svg]:size-[18px]";

export const OUTLINE_BUTTON = "h-[50px] w-full text-[15px] [&_svg]:size-[18px]";

/** The Google button: a field-shaped box, not a pill. */
export const GOOGLE_BUTTON =
  "h-[50px] w-full gap-2.5 rounded-[14px] border-(--s-field) text-[15px] font-semibold text-(--s-text) hover:border-(--s-outline) hover:shadow-(--s-shadow-hover)";

/** The bordered box around an auth input (`.in`). Goes red when the input inside it is invalid. */
export const AUTH_INPUT_BOX =
  "flex h-[50px] items-center overflow-hidden rounded-[14px] border-[1.5px] border-(--s-field) bg-(--s-surface) transition-[border-color,box-shadow] duration-150 focus-within:border-(--s-primary) focus-within:shadow-[0_0_0_4px_var(--s-focus-soft)] has-aria-invalid:border-destructive has-aria-invalid:shadow-[0_0_0_4px_var(--destructive-soft)] has-disabled:opacity-60 max-[480px]:h-[52px]";

export const AUTH_LINK = "font-semibold text-(--s-link) hover:underline";

/** A line of text with a rule on each side. */
export const AUTH_DIVIDER =
  "flex items-center gap-3 text-[12.5px] text-(--s-faint) before:h-px before:flex-1 before:bg-(--s-field) after:h-px after:flex-1 after:bg-(--s-field)";

export function AuthHeading({
  title,
  titleRef,
  subtitle,
  center = false,
}: {
  title: string;
  /** Lets a step move the focus to its title. */
  titleRef?: Ref<HTMLHeadingElement>;
  subtitle?: string;
  center?: boolean;
}) {
  return (
    <div className={center ? "text-center" : undefined}>
      <h1
        ref={titleRef}
        tabIndex={titleRef ? -1 : undefined}
        className="text-[clamp(26px,3.2vw,32px)] leading-[1.35] font-bold text-(--s-ink) outline-none"
      >
        {title}
      </h1>
      {subtitle && <p className="mt-1 text-sm leading-[1.7] text-pretty text-(--s-muted)">{subtitle}</p>}
    </div>
  );
}

/** The auth form column while it loads (/login, /signup), so the page doesn't jump when it arrives. */
export function AuthSkeleton() {
  return (
    // The same frame as AuthShell: a rounded panel 4px in from the edges, on the brand teal.
    <div className="seller-shell grid min-h-dvh bg-(--s-setup) p-1 before:hidden!">
      <div className="flex rounded-3xl border border-(--s-line) [background:var(--s-wash),var(--background)]">
        <div className="mx-auto flex w-full max-w-[420px] flex-col justify-center gap-[22px] px-[18px] py-8">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-[50px] w-full rounded-full" />
          <Skeleton className="h-[50px] w-full rounded-[14px]" />
          <Skeleton className="h-[50px] w-full rounded-[14px]" />
          <Skeleton className="h-[50px] w-full rounded-[14px]" />
          <Skeleton className="h-[52px] w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}
