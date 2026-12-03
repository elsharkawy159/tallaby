"use client";

import { useLocale } from "next-intl";
import { formatDateTime, formatRelativeTime } from "@/lib/i18n/format";

/** "5 minutes ago", with the full date and time on hover. */
export function TimeAgo({ value }: { value: string }) {
  const locale = useLocale();
  return (
    <time dateTime={value} title={formatDateTime(value, locale)} suppressHydrationWarning>
      {formatRelativeTime(value, locale)}
    </time>
  );
}
