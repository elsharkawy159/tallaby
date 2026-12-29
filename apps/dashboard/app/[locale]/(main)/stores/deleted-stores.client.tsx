"use client";

import { useFormatter, useTranslations } from "next-intl";
import { ArchiveRestore } from "lucide-react";
import { toast } from "sonner";
import { storeHostname } from "@workspace/lib/storefront";
import { useRouter } from "@/i18n/navigation";
import { StoreLogo } from "@/components/stores/store-logo.client";
import { Row, Rows, SectionCard, SellerButton } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import type { DeletedStoreData } from "./stores.dto";
import { restoreDeletedStoreAction } from "./stores.server";

/** The stores the seller deleted in the last 30 days (F-192). Nothing when there are none. */
export function DeletedStoresSection({ stores }: { stores: DeletedStoreData[] }) {
  const t = useTranslations("stores");
  const format = useFormatter();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  if (stores.length === 0) return null;

  const restore = (store: DeletedStoreData) =>
    startTransition(async () => {
      const result = await restoreDeletedStoreAction(store.id);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("restored"));
      router.refresh();
    });

  return (
    <SectionCard title={t("deleted.title")} description={t("deleted.description")}>
      <Rows>
        {stores.map((store) => (
          <Row
            key={store.id}
            start={<StoreLogo name={store.name} logoUrl={store.logoUrl} className="size-10 rounded-xl" />}
            title={<span className="font-semibold">{store.name}</span>}
            description={
              <>
                <bdi dir="ltr">{storeHostname(store.subdomain)}</bdi>
                {" · "}
                {t("deleted.until", { date: format.dateTime(new Date(store.restoreUntil), { dateStyle: "medium" }) })}
              </>
            }
            end={
              <SellerButton type="button" variant="outline" size="xs" disabled={isPending} onClick={() => restore(store)}>
                <ArchiveRestore aria-hidden />
                {t("restore")}
              </SellerButton>
            }
          />
        ))}
      </Rows>
    </SectionCard>
  );
}
