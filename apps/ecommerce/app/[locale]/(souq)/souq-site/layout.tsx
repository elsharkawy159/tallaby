import "@workspace/ui/globals.css";
import "../../(shop)/globals.css";
import { getLocale, getTranslations } from "next-intl/server";
import { getSouqCategoryTree } from "@workspace/lib/souq/server";
import { BaseMessagesProvider } from "@/components/layout/base-messages-provider";
import { SouqDepartmentBar } from "@/components/souq/souq-department-bar";
import { SouqFooter } from "@/components/souq/souq-footer";
import { SouqHeader } from "@/components/souq/souq-header";
import { souqDepartments } from "@/lib/souq/souq-departments.lib";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";

/**
 * Tallaby Souq (souq.<root>, F-118c), reached only through lib/souq-routing.ts.
 * No marketing or shop chrome and no session, so its pages stay cacheable.
 * `<html lang dir>` comes from the root layout.
 */
export default async function SouqLayout({ children }: { children: React.ReactNode }) {
  const locale: SouqLocale = (await getLocale()) === "en" ? "en" : "ar";
  const [t, tree] = await Promise.all([getTranslations("souq"), getSouqCategoryTree()]);
  return (
    <BaseMessagesProvider>
      <SouqHeader locale={locale} />
      <SouqDepartmentBar
        departments={souqDepartments(tree, locale)}
        dir={locale === "ar" ? "rtl" : "ltr"}
        label={t("header.departments")}
        viewAllTemplate={t("header.viewAll", { name: "{name}" })}
      />
      {children}
      <SouqFooter locale={locale} />
    </BaseMessagesProvider>
  );
}
