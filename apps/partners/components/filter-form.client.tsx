"use client";

import { useEffect, useRef, useTransition } from "react";
import { cn } from "@workspace/ui/lib/utils";
import { useRouter } from "@/i18n/navigation";
import { listHref } from "@/lib/list-query.lib";

/**
 * The filters of a list, kept in its address and applied with the form's button or Enter: a menu that applied by
 * itself would reload on every arrow key. The fields stay mounted, so the focus stays where it was. The list starts
 * again at page 1.
 */
export function FilterForm({
  path,
  values,
  keep,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"form">, "onSubmit"> & {
  path: string;
  /** What the address says now, by field name. */
  values: Record<string, string | undefined>;
  /** Filters set elsewhere on the page. */
  keep?: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();

  // Back, a tab or "Show all" change the address without this form: show what the list shows.
  useEffect(() => {
    // By field: a filter that isn't set is missing from `values`, since undefined doesn't cross from the server.
    for (const field of form.current?.elements ?? []) {
      if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = values[field.name] ?? "";
    }
  }, [values]);

  return (
    <form
      ref={form}
      role="search"
      aria-busy={pending}
      className={cn(pending && "opacity-60", className)}
      onSubmit={(event) => {
        event.preventDefault();
        const typed = Object.fromEntries([...new FormData(event.currentTarget)].map(([name, value]) => [name, String(value).trim()]));
        start(() => router.push(listHref(path, { ...keep, ...typed }), { scroll: false }));
      }}
      {...props}
    >
      {children}
    </form>
  );
}
