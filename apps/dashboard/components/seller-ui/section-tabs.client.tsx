"use client";

import type { LucideIcon } from "lucide-react";
import { useLocale } from "next-intl";
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { Link } from "@/i18n/navigation";

export type SectionTab<T extends string> = {
  value: T;
  label: string;
  icon?: LucideIcon;
  /** The tab is a page of its own: a link, so only the open tab is loaded. */
  href?: string;
};

/* The dashboard's look on shadcn's tabs. */
const LIST =
  "h-auto w-full justify-start gap-1 rounded-2xl border-(--s-line) bg-(--s-surface) p-1 sm:w-fit md:h-auto";
const TRIGGER =
  "h-(--s-h-sm) rounded-xl px-4 text-(length:--s-fs-md) font-semibold text-(--s-muted) no-underline hover:text-(--s-ink) max-[600px]:h-10 max-[600px]:px-2.5 max-[600px]:text-[13px] dark:text-(--s-muted) data-[state=active]:bg-primary data-[state=active]:text-primary-foreground dark:data-[state=active]:bg-primary dark:data-[state=active]:text-primary-foreground";

/**
 * Tabs that split one settings page into parts (shadcn's Tabs). Put a `<TabsContent value>` in
 * `children` for each part. With `href` tabs, `value` is the open page and no handler is needed.
 */
export function SectionTabs<T extends string>({
  label,
  value,
  onValueChange,
  tabs,
  children,
}: {
  label: string;
  value: T;
  onValueChange?: (value: T) => void;
  tabs: readonly SectionTab<T>[];
  children: React.ReactNode;
}) {
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr";
  return (
    <Tabs
      dir={dir}
      value={value}
      onValueChange={(next) => onValueChange?.(next as T)}
      // A link tab opens on Enter or a click, not when the arrow keys reach it.
      activationMode={onValueChange ? "automatic" : "manual"}
      className="gap-4"
    >
      <TabsList aria-label={label} className={LIST}>
        {tabs.map(({ value: key, label: text, icon: Icon, href }) => {
          const content = (
            <>
              {Icon && <Icon aria-hidden className="max-[400px]:hidden" />}
              {text}
            </>
          );
          return (
            <TabsTrigger key={key} value={key} className={TRIGGER} asChild={href !== undefined}>
              {href !== undefined ? <Link href={href}>{content}</Link> : content}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {children}
    </Tabs>
  );
}
