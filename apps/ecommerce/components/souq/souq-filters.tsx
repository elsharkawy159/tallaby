import { useTranslations } from "next-intl";
import { SouqFilterForm, type SouqFilterProps } from "./souq-filter-form";

/** Desktop sidebar (hidden below lg, where the sheet is used). */
export function SouqFilters(props: SouqFilterProps) {
  const t = useTranslations("souq.filters");
  return (
    <aside className="hidden w-64 shrink-0 lg:block" aria-label={t("title")}>
      <div className="sticky top-28 rounded-xl border bg-background p-4">
        <h2 className="mb-4 font-bold">{t("title")}</h2>
        <SouqFilterForm {...props} />
      </div>
    </aside>
  );
}
