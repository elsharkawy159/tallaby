"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LogOut, Users } from "lucide-react";
import { storeHostname } from "@workspace/lib/storefront";
import { IconButton, Modal, Row, Rows, SellerButton, Tag } from "@/components/seller-ui";
import { Link, useRouter } from "@/i18n/navigation";
import { leaveSharedStore } from "./shared-stores.server";
import type { SharedStoreCardData } from "./stores.dto";

/** "Shared with you" on My stores (ROADMAP.md F-09c): stores other sellers added the user to, with Leave. */
export function SharedStoresSection({ stores }: { stores: SharedStoreCardData[] }) {
  const t = useTranslations("stores.shared");
  const tRoles = useTranslations("staffRoles");
  const router = useRouter();
  const [leaving, setLeaving] = useState<SharedStoreCardData | null>(null);
  const [isPending, startTransition] = useTransition();
  if (stores.length === 0) return null;

  const leave = (store: SharedStoreCardData) =>
    startTransition(async () => {
      const result = await leaveSharedStore(store.id);
      setLeaving(null);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("left", { name: store.name }));
      router.refresh();
    });

  return (
    <section className="flex flex-col gap-3" aria-labelledby="shared-stores-title">
      <div>
        <h2 id="shared-stores-title" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
          {t("title")}
        </h2>
        <p className="text-[13px] text-(--s-subtle)">{t("description")}</p>
      </div>
      <Rows>
        {stores.map((store) => (
          <Row
            key={store.id}
            start={
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-(--s-fill) text-(--s-muted)">
                <Users className="size-4" />
              </span>
            }
            title={
              <>
                <Link href={store.href} className="hover:underline">
                  <bdi>{store.name}</bdi>
                </Link>
                <Tag tone="info">{tRoles(store.role)}</Tag>
                {store.status === "archived" && <Tag>{t("archived")}</Tag>}
              </>
            }
            description={<bdi dir="ltr">{storeHostname(store.subdomain)}</bdi>}
            end={
              <>
                <SellerButton variant="mini" size="sm" asChild>
                  <Link href={store.href}>{t("open")}</Link>
                </SellerButton>
                <IconButton
                  type="button"
                  aria-label={t("leaveOf", { name: store.name })}
                  title={t("leave")}
                  onClick={() => setLeaving(store)}
                  disabled={isPending}
                >
                  <LogOut className="rtl:-scale-x-100" />
                </IconButton>
              </>
            }
          />
        ))}
      </Rows>

      <Modal
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
        title={t("leaveTitle")}
        description={leaving ? t("leaveDescription", { name: leaving.name }) : undefined}
        footer={
          <>
            <SellerButton variant="outline" type="button" onClick={() => setLeaving(null)} disabled={isPending}>
              {t("cancel")}
            </SellerButton>
            <SellerButton variant="danger" type="button" onClick={() => leaving && leave(leaving)} disabled={isPending}>
              {t("leave")}
            </SellerButton>
          </>
        }
      />
    </section>
  );
}
