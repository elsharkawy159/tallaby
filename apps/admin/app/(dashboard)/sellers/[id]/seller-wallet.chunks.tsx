import Link from "next/link";
import { cn } from "@workspace/ui/lib/utils";
import { Button } from "@workspace/ui/components/button";
import { AdminTable, Panel, PanelBody, PanelHeader, StatusBadge, dateTime, money } from "@/components/admin-ui";
import { orderHref, sellerWalletHref } from "../../_components/entity/entity-href.lib";
import { entryTypeLabel, topUpCreditLabel, topUpProviderLabel } from "../../wallets/store-wallets.lib";
import { AdjustStoreWalletButton } from "../../wallets/store-wallet-actions.client";
import type { SellerWalletTab } from "./seller-admin.data";

const amountClass = (amount: string | number) => (Number(amount) < 0 ? "text-destructive-foreground" : Number(amount) > 0 ? "text-success" : undefined);

/**
 * Store wallet: signed balance, ledger check, entries, top-ups and an audited
 * adjustment (P9-01). The full ledger and history are on /wallets/sellers/[id].
 */
export function SellerWalletPanel({
  sellerId,
  sellerName,
  wallet,
  currency,
  entries,
  topUps,
  stores,
}: {
  sellerId: string;
  sellerName: string;
  wallet: SellerWalletTab["account"]["wallet"];
  currency: string;
  entries: SellerWalletTab["entries"];
  topUps: SellerWalletTab["topUps"];
  stores: { id: string; name: string }[];
}) {
  const balance = wallet?.balance ?? "0";
  const mismatch = wallet ? Number(wallet.balance) !== Number(wallet.ledgerTotal) : false;

  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <PanelHeader
          title="Store wallet"
          action={
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href={sellerWalletHref(sellerId)}>Full wallet</Link>
              </Button>
              <AdjustStoreWalletButton sellerId={sellerId} sellerName={sellerName} stores={stores} />
            </div>
          }
        />
        <PanelBody className="flex-row flex-wrap items-end gap-x-8 gap-y-3 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">Balance</div>
            <div className={cn("text-[26px] leading-tight font-bold tabular-nums", amountClass(balance))}>{money(balance, currency)}</div>
          </div>
          <div>
            <div className="mb-1 text-xs text-muted-foreground">Status</div>
            {wallet ? <StatusBadge kind="wallet" status={wallet.status} /> : "No wallet yet"}
          </div>
          {wallet && (
            <div className={mismatch ? "font-medium text-destructive-foreground" : "text-muted-foreground"}>
              Ledger total {money(wallet.ledgerTotal, currency)}
              {mismatch ? ". It does not match the balance: investigate" : ", matches the balance"}
            </div>
          )}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="Latest entries" description="The last 50 ledger entries." />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={[
              { id: "type", header: "Type", sortable: true },
              { id: "date", header: "Date", sortable: true, descFirst: true },
              { id: "store", header: "Store", sortable: true },
              { id: "reference", header: "Reference" },
              { id: "amount", header: "Amount", sortable: true, descFirst: true, align: "end" },
              { id: "after", header: "Balance after", align: "end" },
            ]}
            emptyMessage="No entries yet."
            rows={entries.map((entry) => ({
              id: entry.id,
              sortValues: {
                type: entryTypeLabel(entry.type),
                date: entry.createdAt ? Date.parse(entry.createdAt) : null,
                store: entry.storeName ?? "Account",
                amount: Number(entry.amount),
              },
              cells: {
                type: (
                  <div className="max-w-[260px] whitespace-normal">
                    <span className="font-medium">{entryTypeLabel(entry.type)}</span>
                    {entry.reason && <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{entry.reason}</div>}
                  </div>
                ),
                date: <span className="whitespace-nowrap text-muted-foreground">{dateTime(entry.createdAt)}</span>,
                store: (
                  <span className="block max-w-[180px] truncate" title={entry.storeName ?? undefined}>
                    {entry.storeName ?? "Account"}
                  </span>
                ),
                reference: (
                  <span className="text-xs">
                    {entry.orderId ? (
                      <Link href={orderHref(entry.orderId)} className="hover:underline">
                        order {entry.orderId.slice(0, 8)}
                      </Link>
                    ) : entry.referenceType ? (
                      `${entry.referenceType}:${(entry.referenceId ?? "").slice(0, 8)}`
                    ) : (
                      "—"
                    )}
                  </span>
                ),
                amount: <span className={cn("font-medium", amountClass(entry.amount))}>{money(entry.amount, entry.currency || "EGP")}</span>,
                after: money(entry.balanceAfter, entry.currency || "EGP"),
              },
            }))}
          />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="Top-ups" description="The last 20." />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={[
              { id: "provider", header: "Method", sortable: true },
              { id: "date", header: "Date", sortable: true, descFirst: true },
              { id: "status", header: "Status", sortable: true },
              { id: "amount", header: "Amount", sortable: true, descFirst: true, align: "end" },
            ]}
            emptyMessage="No top-ups."
            rows={topUps.map((topUp) => {
              const credit = topUpCreditLabel(topUp);
              return {
                id: topUp.id,
                sortValues: {
                  provider: topUpProviderLabel(topUp.provider),
                  date: Date.parse(topUp.createdAt),
                  status: topUp.status,
                  amount: Number(topUp.amount),
                },
                cells: {
                  provider: (
                    <div className="max-w-[260px]">
                      <span className="font-medium">{topUpProviderLabel(topUp.provider)}</span>
                      {topUp.providerReference && (
                        <span className="block truncate text-xs text-muted-foreground" title={topUp.providerReference}>
                          {topUp.providerReference}
                        </span>
                      )}
                    </div>
                  ),
                  date: <span className="whitespace-nowrap text-muted-foreground">{dateTime(topUp.createdAt)}</span>,
                  status: (
                    <>
                      <StatusBadge kind="topUp" status={topUp.status} />
                      {topUp.failureReason && (
                        <div className="mt-0.5 max-w-[260px] text-xs whitespace-normal text-destructive-foreground">{topUp.failureReason}</div>
                      )}
                    </>
                  ),
                  amount: (
                    <>
                      {money(topUp.amount)}
                      {credit && <div className="text-xs text-muted-foreground">Credits {credit}</div>}
                    </>
                  ),
                },
              };
            })}
          />
        </PanelBody>
      </Panel>
    </div>
  );
}
