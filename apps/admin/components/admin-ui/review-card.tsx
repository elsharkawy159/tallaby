import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@workspace/ui/lib/utils";
import { Panel } from "./panel";

/** A seller, a store or a person, linked: one line, an Arabic name cut at its end, the full name on hover. */
export function NameLink({ href, name, className }: { href?: string | null; name: string; className?: string }) {
  const props = { dir: "auto" as const, title: name, className: cn("block max-w-full truncate text-left", href && "hover:underline", className) };
  return href ? (
    <Link href={href} {...props}>
      {name}
    </Link>
  ) : (
    <span {...props}>{name}</span>
  );
}

/** The waiting items of a review page: one column on a phone, up to three on a wide screen. */
export function ReviewGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3", className)}>{children}</div>;
}

export interface ReviewFact {
  label: string;
  value: ReactNode;
}

/**
 * One item waiting for a decision: who, how much, what we know, then the
 * buttons at its foot (at most one orange).
 */
export function ReviewCard({
  title,
  subtitle,
  aside,
  asideNote,
  facts = [],
  children,
  warning,
  actions,
}: {
  /** Usually a `NameLink`. */
  title: ReactNode;
  subtitle?: ReactNode;
  /** The amount, or a status, on the right. */
  aside?: ReactNode;
  asideNote?: ReactNode;
  facts?: ReviewFact[];
  children?: ReactNode;
  /** Something to check before deciding, in red above the buttons. */
  warning?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Panel className="gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{title}</div>
          {subtitle && <div className="mt-0.5 text-xs text-muted-foreground">{subtitle}</div>}
        </div>
        {aside && (
          <div className="shrink-0 text-end">
            <div className="text-xl leading-tight font-bold tabular-nums">{aside}</div>
            {asideNote && <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">{asideNote}</div>}
          </div>
        )}
      </div>
      {children}
      {facts.length > 0 && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
          {facts.map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-muted-foreground">{fact.label}</dt>
              <dd dir="auto" className="min-w-0 text-left [overflow-wrap:anywhere]">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {(warning || actions) && (
        <div className="mt-auto flex flex-col gap-3 pt-1">
          {warning && <p className="rounded-lg bg-destructive-soft px-3 py-2 text-xs text-destructive-foreground">{warning}</p>}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
    </Panel>
  );
}
