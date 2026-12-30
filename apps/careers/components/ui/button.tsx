import * as React from "react";
import { cn } from "@workspace/ui/lib/utils";

/* Buttons with the seller dashboard's look (apps/dashboard/components/seller-ui/buttons.tsx). */

const BASE =
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full font-bold no-underline transition-[background-color,color,border-color,box-shadow,transform] duration-150 active:scale-[.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0";

const VARIANTS = {
  /** The page's main action. One per screen. */
  amber: "bg-accent text-accent-foreground shadow-(--s-shadow-amber) hover:-translate-y-px hover:bg-(--s-amber-hover)",
  solid: "bg-(--s-solid) text-(--s-solid-fg) hover:bg-(--s-solid-hover)",
  outline: "border-[1.5px] border-(--s-outline) bg-(--s-surface) text-(--s-ink) hover:border-(--s-outline-hover)",
  danger: "bg-destructive text-white hover:bg-destructive/90 dark:text-[#2b0d0d]",
  /** Quiet action on a card. */
  mini: "border border-(--s-field) bg-(--s-surface) font-semibold text-(--s-body) hover:border-(--s-outline-hover) [&_svg]:text-(--s-subtle)",
} as const;

const SIZES = {
  default: "h-(--s-h-control) px-(--s-pad-control) text-(length:--s-fs-md) [&_svg]:size-4",
  sm: "h-(--s-h-sm) px-3 text-[13px] max-[600px]:h-10 max-[600px]:px-3.5 [&_svg]:size-4",
  /** The one full-width button of a sign-in page. */
  wide: "h-[52px] w-full text-[15px] [&_svg]:size-[18px]",
} as const;

type ButtonProps = React.ComponentProps<"button"> & {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  /** Style the single child (usually a Link) instead of rendering a button. */
  asChild?: boolean;
};

/** Hands the classes to its only child with `asChild`. A plain button never submits a form by accident. */
function ButtonOrChild({ asChild, type = "button", children, className, ...props }: React.ComponentProps<"button"> & { asChild?: boolean }) {
  if (asChild && React.isValidElement<{ className?: string }>(children)) {
    return React.cloneElement(children, { ...(props as object), className: cn(className, children.props.className) });
  }
  return (
    <button type={type} className={className} {...props}>
      {children}
    </button>
  );
}

export function Button({ variant = "amber", size = "default", className, ...props }: ButtonProps) {
  return <ButtonOrChild data-button={variant} className={cn(BASE, VARIANTS[variant], SIZES[size], className)} {...props} />;
}

/** Square icon button. Always give it `aria-label`. */
export function IconButton({ className, ...props }: React.ComponentProps<"button"> & { asChild?: boolean }) {
  return (
    <ButtonOrChild
      className={cn(
        "grid size-(--s-h-sm) shrink-0 cursor-pointer place-items-center rounded-[11px] text-(--s-subtle) transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) disabled:pointer-events-none disabled:opacity-45 max-[600px]:size-10 [&_svg]:size-[18px] [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}
