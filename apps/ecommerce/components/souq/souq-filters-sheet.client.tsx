"use client";

import { SlidersHorizontalIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@workspace/ui/components/sheet";
import { SouqFilterForm, type SouqFilterProps } from "./souq-filter-form";

/** Phone filters in a bottom sheet; the form is the same GET form as the sidebar. */
export function SouqFiltersSheet(props: SouqFilterProps) {
  const t = useTranslations("souq.filters");
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          className="inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium lg:hidden"
        >
          <SlidersHorizontalIcon className="size-4" aria-hidden />
          {t("open")}
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl p-4">
        <SheetHeader className="p-0 pb-3">
          <SheetTitle>{t("title")}</SheetTitle>
        </SheetHeader>
        <SouqFilterForm {...props} />
      </SheetContent>
    </Sheet>
  );
}
