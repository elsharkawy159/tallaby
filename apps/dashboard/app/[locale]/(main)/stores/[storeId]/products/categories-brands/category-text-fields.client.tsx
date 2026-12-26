"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";

import { CATEGORY_TEXT_MAX, type CategoryPageText, type CategoryTextField, type CategoryTextLanguage } from "@workspace/lib/store-sites/category-page-text";
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from "@workspace/lib/stores";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible";
import { Input } from "@workspace/ui/components/input";
import { SegmentedControl, SegmentedControlItem } from "@workspace/ui/components/segmented-control";
import { Textarea } from "@workspace/ui/components/textarea";
import { FIELD_CLASS, FieldHint, TEXTAREA_CLASS } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { LengthMeter } from "@/app/[locale]/(main)/stores/[storeId]/website/seo/seo-fields.client";
import { cn } from "@/lib/utils";

/**
 * The words of a category's page (F-165): its description, and its title and
 * description in search. Written per language; closed until asked for.
 */
export function CategoryTextFields({
  value,
  onChange,
  names,
  disabled,
}: {
  value: CategoryPageText;
  onChange: (value: CategoryPageText) => void;
  /** The category's names, shown as the search title used when none is written. */
  names: Record<CategoryTextLanguage, string>;
  disabled?: boolean;
}) {
  const t = useTranslations("categoriesBrands.pageText");
  const [language, setLanguage] = useState<CategoryTextLanguage>(useLocale() === "ar" ? "ar" : "en");
  const texts = value[language] ?? {};
  const field = (name: CategoryTextField) => ({
    dir: language === "ar" ? "rtl" : "ltr",
    lang: language,
    value: texts[name] ?? "",
    maxLength: CATEGORY_TEXT_MAX[name],
    disabled,
    onChange: (e: { target: { value: string } }) => onChange({ ...value, [language]: { ...texts, [name]: e.target.value } }),
  });

  return (
    <Collapsible className="rounded-(--s-r-field) border border-(--s-line)">
      <CollapsibleTrigger className="group flex min-h-(--s-h-lg) w-full items-center gap-2 rounded-(--s-r-field) px-3 py-2 text-start text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30">
        <span className="min-w-0 flex-1">{t("title")}</span>
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 px-3 pb-3">
        <SegmentedControl value={language} onValueChange={(next) => setLanguage(next as CategoryTextLanguage)} aria-label={t("language")}>
          <SegmentedControlItem value="ar">العربية</SegmentedControlItem>
          <SegmentedControlItem value="en">English</SegmentedControlItem>
        </SegmentedControl>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>{t("description")}</span>
          <Textarea {...field("description")} className={cn(TEXTAREA_CLASS, "max-h-60")} />
          <FieldHint>{t("descriptionHint")}</FieldHint>
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>{t("seoTitle")}</span>
          <Input {...field("seoTitle")} placeholder={names[language].trim()} className={FIELD_CLASS} />
          <FieldHint>
            <LengthMeter text={texts.seoTitle ?? ""} range={SEO_TITLE_RANGE} />
          </FieldHint>
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>{t("seoDescription")}</span>
          <Textarea {...field("seoDescription")} className={cn(TEXTAREA_CLASS, "min-h-20 max-h-40")} />
          <FieldHint>
            <LengthMeter text={texts.seoDescription ?? ""} range={SEO_DESCRIPTION_RANGE} />
          </FieldHint>
        </label>
        <FieldHint>{t("emptyHint")}</FieldHint>
      </CollapsibleContent>
    </Collapsible>
  );
}
