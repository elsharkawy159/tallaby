"use client";

import { useTransition } from "react";
import { cn } from "@workspace/ui/lib/utils";
import { useRouter } from "@/i18n/navigation";
import { listHref } from "@/lib/list-query.lib";

/** The filters of a list, kept in its address. A menu applies when it changes, a text on Enter or with its button. The list starts again at page 1. */
export function FilterForm({ path, keep, className, children, ...props }: Omit<React.ComponentProps<"form">, "onSubmit" | "onChange"> & { path: string; /** Filters set elsewhere on the page. */ keep?: Record<string, string | undefined> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <form
      role="search"
      aria-busy={pending}
      className={cn(pending && "opacity-60", className)}
      onChange={(event) => event.target instanceof HTMLSelectElement && event.currentTarget.requestSubmit()}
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
