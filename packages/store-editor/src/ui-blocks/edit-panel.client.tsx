"use client";

import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import type { ComponentNode, SiteLocale } from "@workspace/store-sections";
import { codeValuesOf, type CodeValues } from "@workspace/lib/store-sites/site-files";
import { CodeContent, type CodeNodeEdit } from "../code/code-inspector.client";
import { InspectorStoreProvider } from "../inspector/editor-inspector.client";
import { LanguageSwitch } from "../ide/ide-preview.client";
import type { PreviewCatalog } from "../preview/site-preview.client";
import { ICON_BUTTON } from "./section-list.client";

/**
 * The text, photos and links of one piece of the seller's code: the Content
 * fields of Drag & Drop, in the place of the lists. It only ever changes the
 * values, never the code.
 */
export default function EditPanel({
  node,
  name,
  storeId,
  readOnly,
  catalog,
  locales,
  locale,
  onLocale,
  onChange,
  onBack,
  status,
}: {
  node: ComponentNode;
  name: string;
  storeId: string;
  readOnly: boolean;
  catalog: PreviewCatalog;
  locales: readonly SiteLocale[];
  locale: SiteLocale;
  onLocale: (locale: SiteLocale) => void;
  onChange: (change: (values: CodeValues) => CodeValues) => void;
  onBack: () => void;
  status: ReactNode;
}) {
  const t = useTranslations("storeEditor.uiBlocks.edit");
  const uiLocale = useLocale();
  const store = useMemo(() => ({ storeId, readOnly }), [storeId, readOnly]);
  const fields = useMemo(() => ({ ...catalog, forms: [] }), [catalog]);
  const onEdit: CodeNodeEdit = (update) => onChange((values) => codeValuesOf(update({ ...node, props: { ...node.props, ...values } })));
  return (
    <InspectorStoreProvider value={store}>
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b border-(--s-field) p-2.5">
          <button type="button" onClick={onBack} aria-label={t("back")} title={t("back")} className={ICON_BUTTON}>
            <ArrowRight className="size-4 ltr:rotate-180" aria-hidden />
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[13.5px] font-bold text-(--s-ink)">
              <bdi>{name}</bdi>
            </h2>
            <div className="text-[11.5px] leading-4 text-(--s-muted)">{status}</div>
          </div>
          <LanguageSwitch locales={locales} locale={locale} onLocale={onLocale} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-10">
          {/* Every field can change in both languages here: photos and links are the same in each. */}
          <CodeContent key={node.id} node={node} onEdit={onEdit} locale={locale} defaultLocale={locale} uiLocale={uiLocale} catalog={fields} readOnly={readOnly} />
        </div>
      </div>
    </InspectorStoreProvider>
  );
}
