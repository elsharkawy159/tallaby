import { XIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { SouqNavItem } from "@/lib/souq/souq-departments.lib";
import { SELL_ON_TALLABY_URL, souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { SOUQ_DRAWER_ID, SOUQ_HOW_ID, SouqDialogButton } from "./souq-dialog.client";
import { SouqDrawerNav } from "./souq-drawer-nav.client";
import { SouqLanguageLink } from "./souq-language-link.client";

/**
 * Phones (< md): the start-side drawer opened by the header's ☰ and the bottom
 * nav's "الأقسام" (design proposal §3 phone, §10). A native modal <dialog>
 * (focus kept inside, Esc closes, page behind inert); departments drill down
 * one level (`souqDrawerDepartments`) to their sub-categories and "كل X".
 * Rendered once by the layout, so the page stays cacheable; the list itself
 * renders on the first open (`SouqDrawerNav`).
 */
export async function SouqDrawer({ departments, locale }: { departments: SouqNavItem[]; locale: SouqLocale }) {
  const t = await getTranslations("souq.header");
  return (
    <dialog
      id={SOUQ_DRAWER_ID}
      aria-label={t("allDepartments")}
      className="souq-drawer fixed inset-y-0 start-0 end-auto m-0 h-dvh max-h-none w-[min(86vw,22rem)] max-w-none overflow-hidden bg-(--souq-panel) p-0 text-(--souq-ink)"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 bg-(--souq-brand) ps-5 pe-2 text-white">
          <p className="text-base font-bold">{t("allDepartments")}</p>
          <form method="dialog">
            <button
              type="submit"
              aria-label={t("close")}
              className="inline-flex size-11 items-center justify-center rounded-full text-white/90 hover:bg-white/10"
            >
              <XIcon className="size-5" aria-hidden />
            </button>
          </form>
        </div>
        <SouqDrawerNav
          departments={departments.map(({ id, label, href, count, children }) => ({
            id,
            label,
            href,
            count,
            children: children.map((c) => ({ id: c.id, label: c.label, href: c.href, count: c.count })),
          }))}
          dealsHref={souqHref(locale, "/deals")}
          rtl={locale === "ar"}
          labels={{
            departments: t("departments"),
            deals: t("deals"),
            back: t("back"),
            viewAll: t("viewAll", { name: "{name}" }),
          }}
          footer={
            <div className="space-y-1 border-t border-(--souq-line) py-3">
              <a href={SELL_ON_TALLABY_URL} className="souq-drawer-row font-semibold text-(--souq-brand)">
                {t("sell")}
              </a>
              <SouqDialogButton target={SOUQ_HOW_ID} className="souq-drawer-row">
                {t("howItWorks")}
              </SouqDialogButton>
            </div>
          }
        />
        <div className="shrink-0 border-t border-(--souq-line) px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <SouqLanguageLink
            label={t("language")}
            ariaLabel={t("languageLabel")}
            className="inline-flex h-11 items-center rounded-lg px-2 text-sm font-medium text-(--souq-brand) hover:bg-(--souq-brand-soft)"
          />
        </div>
      </div>
    </dialog>
  );
}
