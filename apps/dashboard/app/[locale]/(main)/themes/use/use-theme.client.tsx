"use client";

import { useId, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, Info, LoaderCircle, Pencil, Sparkles } from "lucide-react";
import { Note, OptionCard, OptionCards, PageHeader, SellerButton, SellerCard } from "@/components/seller-ui";
import { Link, useRouter } from "@/i18n/navigation";
import { manualEditorHref } from "@/app/[locale]/(builder)/stores/[storeId]/editor/editor-entry.lib";
import { storeProductsHref } from "@/lib/products/product-routes.lib";
import { PublishCelebration, type LiveSite } from "../../_components/publish-celebration.client";
import { TemplateTileImage } from "../../stores/[storeId]/website/templates/template-card.client";
import { applyTemplate } from "../../stores/[storeId]/website/templates/templates.server";
import type { TemplateCardView } from "../../stores/[storeId]/website/templates/templates.dto";

type StoreOption = {
  id: string;
  name: string;
  host: string;
  siteStatus: "draft" | "published" | "unpublished";
  /** False: archived or suspended, shown but not selectable. */
  writable: boolean;
};

/** Pick a store and add the theme to it (F-122c). Same action and messages as the gallery (templates.client.tsx), then the editor. */
export function UseTheme({
  theme,
  editions,
  stores,
  initialStoreId,
  previewStoreId,
  fontClassName,
}: {
  theme: Pick<TemplateCardView, "key" | "preview" | "thumbnailUrl"> & { name: string; description: string };
  /** The niche edition each writable store gets (worked out on the server; absent or null: the theme's own content). */
  editions: Record<string, string | null>;
  stores: StoreOption[];
  initialStoreId: string | null;
  /** One of the seller's stores, to draw a theme that has no screenshot before a store is chosen. */
  previewStoreId: string;
  fontClassName: string;
}) {
  const t = useTranslations("useTheme");
  const tt = useTranslations("websiteTemplates");
  const router = useRouter();
  const groupId = useId();
  const [storeId, setStoreId] = useState(initialStoreId);
  // The store that has the theme now: the button becomes a link to its editor.
  const [addedTo, setAddedTo] = useState<string | null>(null);
  const [live, setLive] = useState<LiveSite | null>(null);
  const [isPending, startTransition] = useTransition();
  const store = stores.find((option) => option.id === storeId) ?? null;
  // The chosen store's edition (its own niche, F-139); before a choice, the store the picture is drawn with.
  const edition = editions[storeId ?? previewStoreId] ?? null;

  const onAdd = () => {
    if (!storeId || isPending || addedTo) return;
    startTransition(async () => {
      const result = await applyTemplate(storeId, theme.key, edition).catch(() => ({ success: false, error: "generic" }) as const);
      if (!result.success) {
        toast.error(tt(`errors.${result.error}`));
        return;
      }
      setAddedTo(storeId);
      if (result.data.live) {
        // "Your store is live!" first; the editor opens when it closes (the layout's own dialog would not survive leaving it).
        setLive(result.data.live);
        return;
      }
      if (result.data.needsProduct) {
        toast.success(tt("appliedNeedsProduct", { name: theme.name }), {
          action: { label: tt("addProduct"), onClick: () => router.push(storeProductsHref(storeId, "/add")) },
        });
      } else {
        toast.success(tt(result.data.published ? "appliedPublished" : "applied", { name: theme.name }));
      }
      router.push(manualEditorHref(storeId));
    });
  };

  return (
    <>
      <PageHeader className="sui-rise" title={t("title")} />
      <SellerCard className="sui-rise grid grid-cols-[280px_minmax(0,1fr)] items-start gap-7 p-6 max-[720px]:grid-cols-1 max-[720px]:gap-4 max-[720px]:p-4">
        <div className="tpl-shot-trigger overflow-hidden rounded-2xl border border-(--s-line) bg-(--s-surface) max-[720px]:mx-auto max-[720px]:w-[180px]">
          <TemplateTileImage storeId={storeId ?? previewStoreId} template={theme} edition={edition} fontClassName={fontClassName} />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <h2 className="text-xl font-bold text-(--s-ink)">{theme.name}</h2>
            {theme.description && <p className="mt-1 text-pretty text-(length:--s-fs-md) leading-[1.7] text-(--s-muted)">{theme.description}</p>}
          </div>

          <div role="radiogroup" aria-labelledby={groupId} className="flex flex-col gap-2">
            <b id={groupId} className="text-(length:--s-fs-md) font-bold text-(--s-text)">
              {t("store")}
            </b>
            <OptionCards>
              {stores.map((option) => (
                <OptionCard
                  key={option.id}
                  name={groupId}
                  value={option.id}
                  checked={option.id === storeId}
                  disabled={!option.writable || isPending || addedTo !== null}
                  onChange={() => setStoreId(option.id)}
                  title={<span className="break-words">{option.name}</span>}
                  description={
                    <>
                      <bdi dir="ltr" className="break-all">
                        {option.host}
                      </bdi>
                      {!option.writable && <> · {t("readOnly")}</>}
                    </>
                  }
                />
              ))}
            </OptionCards>
          </div>

          <ul className="flex flex-col gap-1.5 text-[13px] text-(--s-muted)">
            {[t("keeps"), t("undo")].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <Check className="mt-1 size-3.5 shrink-0 text-success" aria-hidden />
                {line}
              </li>
            ))}
          </ul>
          {store && <Note icon={Info}>{t(`status.${store.siteStatus}`)}</Note>}

          {addedTo ? (
            <SellerButton asChild className="self-start max-[720px]:w-full">
              <Link href={manualEditorHref(addedTo)}>
                <Pencil aria-hidden />
                {t("openEditor")}
              </Link>
            </SellerButton>
          ) : (
            <SellerButton className="self-start max-[720px]:w-full" disabled={!storeId || isPending} aria-busy={isPending} onClick={onAdd}>
              {isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
              {t("action")}
            </SellerButton>
          )}
        </div>
      </SellerCard>

      <PublishCelebration
        live={live}
        onClose={() => {
          setLive(null);
          if (addedTo) router.push(manualEditorHref(addedTo));
        }}
      />
    </>
  );
}
