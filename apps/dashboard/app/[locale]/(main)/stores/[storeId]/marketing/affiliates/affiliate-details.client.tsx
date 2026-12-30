"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LoaderCircle, Trash2 } from "lucide-react";
import type { AffiliateActivity } from "@workspace/lib/store-affiliates/server";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { MoneyText } from "@/components/money";
import { type BadgeTone, Modal, Note, Row, Rows, SellerButton, StatusBadge, TextAction } from "@/components/seller-ui";
import { formatDate, formatMoneyMarked, formatNumber } from "@/lib/i18n/format";
import { type AffiliateAccess, CopyButton, useAffiliateAction } from "./affiliates.client";
import type { AffiliateView } from "./affiliates.dto";
import { deleteAffiliateAction, loadAffiliateActivityAction, markAffiliatePaidAction, undoAffiliatePayoutAction } from "./affiliates.server";

const STATE_TONES: Record<AffiliateActivity["orders"][number]["state"], BadgeTone> = { pending: "warning", earned: "success", cancelled: "muted" };

type Confirming = { kind: "pay"; currency: string; piastres: number } | { kind: "undo"; payout: AffiliateActivity["payouts"][number] } | { kind: "delete" };

/** One affiliate: their link, what they earned, "Mark as paid", and their newest orders and payments. */
export function AffiliateDetails({ storeId, affiliate, can, onClose }: { storeId: string; affiliate: AffiliateView; can: AffiliateAccess; onClose: () => void }) {
  const t = useTranslations("affiliates");
  const locale = useLocale();
  const { pending, run } = useAffiliateAction();
  const [activity, setActivity] = useState<AffiliateActivity | "error" | null>(null);
  /** Goes up after a payment, to read the list again. */
  const [version, setVersion] = useState(0);
  const [confirming, setConfirming] = useState<Confirming | null>(null);

  useEffect(() => {
    let current = true;
    loadAffiliateActivityAction(storeId, affiliate.id)
      .then((result) => current && setActivity(result.success ? result.activity : "error"))
      .catch(() => current && setActivity("error"));
    return () => {
      current = false;
    };
  }, [storeId, affiliate.id, version]);

  const money = (piastres: number, currency: string) => <MoneyText locale={locale}>{formatMoneyMarked(piastres / 100, locale, { currency })}</MoneyText>;
  const day = (value: string) => formatDate(value, locale, { dateStyle: "medium", timeZone: "Africa/Cairo" });
  const changed = () => {
    setConfirming(null);
    setVersion((n) => n + 1);
  };

  const confirm = () => {
    if (confirming?.kind === "pay") run(() => markAffiliatePaidAction(storeId, affiliate.id, confirming.currency, confirming.piastres), t("paidDone"), changed);
    if (confirming?.kind === "undo") run(() => undoAffiliatePayoutAction(storeId, affiliate.id, confirming.payout.id), t("undone"), changed);
    if (confirming?.kind === "delete") run(() => deleteAffiliateAction(storeId, affiliate.id), t("deleted"), onClose);
  };

  return (
    <>
      <Modal open onOpenChange={(open) => !open && !pending && onClose()} title={<bdi>{affiliate.name}</bdi>} width={560}>
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 rounded-(--s-r-field) border border-(--s-line) px-3 py-2">
            <span dir="ltr" className="min-w-0 flex-1 break-all text-start text-[13px] text-(--s-text)">
              {affiliate.link}
            </span>
            <CopyButton text={affiliate.link} label={t("copyLink")} />
          </div>

          {affiliate.money.length === 0 ? (
            <Note>{t("noMoney")}</Note>
          ) : (
            affiliate.money.map((m) => (
              <section key={m.currency} className="flex flex-col gap-3 rounded-(--s-r-row) border border-(--s-line) p-3.5">
                <dl className="grid grid-cols-4 gap-3 max-[480px]:grid-cols-2">
                  {(["pending", "earned", "paid", "owed"] as const).map((key) => (
                    <div key={key} className="min-w-0">
                      <dt className="text-xs text-(--s-subtle)">{t(key)}</dt>
                      <dd className="break-words text-sm font-bold text-(--s-ink) tabular-nums">{money(m[key], m.currency)}</dd>
                    </div>
                  ))}
                </dl>
                {m.owed < 0 && <p className="text-xs text-(--s-subtle)">{t("negative")}</p>}
                {m.owed > 0 && can.edit && (
                  <SellerButton variant="solid" disabled={pending} onClick={() => setConfirming({ kind: "pay", currency: m.currency, piastres: m.owed })}>
                    {t("markPaid")}
                  </SellerButton>
                )}
              </section>
            ))
          )}

          {activity === null && <LoaderCircle className="mx-auto size-5 animate-spin text-(--s-subtle)" aria-label={t("loading")} />}
          {activity === "error" && <Note tone="amber">{t("errors.generic")}</Note>}
          {activity !== null && activity !== "error" && (
            <>
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-bold text-(--s-ink)">{t("recentOrders")}</h3>
                {activity.orders.length === 0 ? (
                  <p className="text-[13px] text-(--s-subtle)">{t("noOrders")}</p>
                ) : (
                  <Rows>
                    {activity.orders.map((order) => (
                      <Row
                        key={order.id}
                        title={<bdi>{order.number}</bdi>}
                        description={day(order.createdAt)}
                        end={
                          <>
                            <b className={order.state === "cancelled" ? "text-[13px] text-(--s-subtle) line-through" : "text-[13px] text-(--s-ink)"}>{money(order.piastres, order.currency)}</b>
                            <StatusBadge tone={STATE_TONES[order.state]}>{t(`states.${order.state}`)}</StatusBadge>
                          </>
                        }
                      />
                    ))}
                  </Rows>
                )}
                {affiliate.orders > activity.orders.length && <p className="text-xs text-(--s-subtle)">{t("newestOnly", { count: formatNumber(activity.orders.length, locale) })}</p>}
              </section>
              {activity.payouts.length > 0 && (
                <section className="flex flex-col gap-2">
                  <h3 className="text-sm font-bold text-(--s-ink)">{t("payments")}</h3>
                  <Rows>
                    {activity.payouts.map((payout) => (
                      <Row
                        key={payout.id}
                        title={money(payout.piastres, payout.currency)}
                        description={day(payout.createdAt)}
                        end={
                          can.edit && (
                            <TextAction disabled={pending} onClick={() => setConfirming({ kind: "undo", payout })}>
                              {t("undo")}
                            </TextAction>
                          )
                        }
                      />
                    ))}
                  </Rows>
                </section>
              )}
              {can.delete && activity.orders.length === 0 && activity.payouts.length === 0 && (
                <SellerButton variant="outline" className="self-start text-destructive" disabled={pending} onClick={() => setConfirming({ kind: "delete" })}>
                  <Trash2 aria-hidden />
                  {t("delete")}
                </SellerButton>
              )}
            </>
          )}
        </div>
      </Modal>

      <ConfirmActionDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={confirming ? t(`confirm.${confirming.kind}.title`) : ""}
        description={
          confirming &&
          t.rich(`confirm.${confirming.kind}.description`, {
            name: () => <bdi className="font-bold">{affiliate.name}</bdi>,
            amount: () =>
              confirming.kind === "delete" ? null : (
                <b>{confirming.kind === "pay" ? money(confirming.piastres, confirming.currency) : money(confirming.payout.piastres, confirming.payout.currency)}</b>
              ),
          })
        }
        confirmLabel={confirming ? t(`confirm.${confirming.kind}.action`) : ""}
        destructive={confirming?.kind === "delete"}
        pending={pending}
        onConfirm={confirm}
      />
    </>
  );
}
