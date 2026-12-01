import { XIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SITE_URL } from "@/lib/marketing/site.lib";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { SOUQ_HOW_ID } from "./souq-dialog.client";

const STEPS = [1, 2, 3] as const;

/**
 * "كيف يعمل السوق؟" (design proposal §3, §12): a native modal dialog, rendered
 * once by the layout and opened by `SouqDialogButton target={SOUQ_HOW_ID}`
 * (header, drawer, footer). A bottom sheet on phones, centred from `md`.
 * Esc and the close buttons (`method="dialog"`) work without any script.
 */
export async function SouqHowItWorks({ locale }: { locale: SouqLocale }) {
  const [t, th] = await Promise.all([getTranslations("souq.howItWorks"), getTranslations("souq.header")]);
  const help = `${SITE_URL}${locale === "en" ? "/en" : ""}/faq`;
  return (
    <dialog
      id={SOUQ_HOW_ID}
      aria-labelledby={`${SOUQ_HOW_ID}-title`}
      className="souq-sheet m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-(--souq-panel) p-0 text-(--souq-ink) md:m-auto md:max-w-lg md:rounded-2xl"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-(--souq-line) px-5 pt-5 pb-4">
          <div className="space-y-1">
            <h2 id={`${SOUQ_HOW_ID}-title`} className="text-lg font-bold">
              {t("title")}
            </h2>
            <p className="text-sm text-(--souq-muted)">{t("intro")}</p>
          </div>
          <form method="dialog">
            <button
              type="submit"
              aria-label={th("close")}
              className="-me-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-(--souq-muted) hover:bg-(--souq-chip) hover:text-(--souq-ink)"
            >
              <XIcon className="size-5" aria-hidden />
            </button>
          </form>
        </div>
        {/* A real sequence (browse, order in the store, the store delivers), so numbered. */}
        <ol className="space-y-4 overflow-y-auto px-5 py-5">
          {STEPS.map((n) => (
            <li key={n} className="flex gap-3">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-(--souq-brand-soft) text-sm font-bold text-(--souq-brand)"
              >
                {n}
              </span>
              <div className="space-y-0.5 pt-1">
                <h3 className="text-sm font-bold">{t(`step${n}Title`)}</h3>
                <p className="text-sm leading-6 text-(--souq-muted)">{t(`step${n}Body`)}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="flex items-center justify-between gap-3 border-t border-(--souq-line) px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <a href={help} className="text-sm font-medium text-(--souq-brand) hover:underline">
            {t("help")}
          </a>
          <form method="dialog">
            <button
              type="submit"
              className="h-10 rounded-lg bg-(--souq-brand) px-5 text-sm font-semibold text-white hover:opacity-90"
            >
              {t("close")}
            </button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
