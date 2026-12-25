import Link from "next/link";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { decimalToPiastres } from "@workspace/lib/admin";
import { cn } from "@workspace/ui/lib/utils";
import {
  AdminTable,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatusBadge,
  dateTime,
  number,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { IdentityHeader } from "../../../_components/entity/identity-header";
import { TRIAL_STATE_LABELS } from "../../../sellers/[id]/seller-admin.lib";
import { AdjustStoreWalletButton, NegativeLimitButton } from "../../store-wallet-actions.client";
import type { SellerWalletHeader } from "../../store-wallets.data";
import { entryTypeLabel, signClass, walletMoney } from "../../store-wallets.lib";

/** Exact comparison of two numeric strings (piastres, no floats). */
const sameMoney = (a: string | null | undefined, b: string | null | undefined) =>
  decimalToPiastres(a ?? "0") === decimalToPiastres(b ?? "0");

export function SellerWalletHeading({ sellerId, header }: { sellerId: string; header: SellerWalletHeader }) {
  const { seller, stores } = header.breakdown;
  return (
    <IdentityHeader
      back={{ href: "/wallets", label: "All store wallets" }}
      title={seller?.name ?? sellerId}
      badges={<StatusBadge kind="seller" status={seller?.status} />}
      subtitle={
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="[overflow-wrap:anywhere]">{seller?.email ?? "—"}</span>
          <Link href={`/sellers/${sellerId}`} className="font-semibold text-primary-ink hover:underline">
            Seller page
          </Link>
        </span>
      }
      actions={<AdjustStoreWalletButton sellerId={sellerId} sellerName={seller?.name} stores={stores} />}
    />
  );
}

function Check({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  const Icon = ok ? CircleCheck : TriangleAlert;
  return (
    <div className="flex items-start gap-2 text-sm">
      <Icon className={cn("mt-0.5 size-4 shrink-0", ok ? "text-success" : "text-destructive-foreground")} aria-hidden />
      <div>
        <div className={cn(!ok && "font-semibold text-destructive-foreground")}>{label}</div>
        <div className="text-xs text-muted-foreground tabular-nums">{detail}</div>
      </div>
    </div>
  );
}

const totalColumns = (first: string): AdminTableColumn[] => [
  { id: "name", header: first },
  { id: "count", header: "Entries", align: "end" },
  { id: "total", header: "Total", align: "end" },
];

const totalCells = (name: string, row: { count: number; total: string; currency: string }) => ({
  name: (
    <span className="block max-w-[240px] truncate" title={name}>
      {name}
    </span>
  ),
  count: number(row.count),
  total: <b className={cn("font-semibold whitespace-nowrap", signClass(row.total))}>{walletMoney(row.total, row.currency)}</b>,
});

export function SellerWalletOverview({ sellerId, header }: { sellerId: string; header: SellerWalletHeader }) {
  const { account, breakdown } = header;
  const wallet = account.wallet;
  const currency = account.walletCurrency;
  const money = (value: string) => walletMoney(value, currency);
  const balance = wallet?.balance ?? "0";
  const ledgerOk = sameMoney(balance, wallet?.ledgerTotal ?? "0");
  const mirrorOk = !wallet || sameMoney(balance, breakdown.seller?.mirrorBalance ?? "0");
  const limit = wallet?.negativeLimit ?? null;

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel>
          <PanelHeader title="Balance" action={wallet ? <StatusBadge kind="wallet" status={wallet.status} /> : <Pill>Not opened yet</Pill>} />
          <PanelBody className="gap-2">
            <div className={cn("text-3xl font-bold tracking-tight tabular-nums", signClass(balance))}>{money(balance)}</div>
            {Number(balance) < 0 && (
              <p className="text-sm text-destructive-foreground">The seller owes Tallaby {money(balance.replace(/^-/, ""))}.</p>
            )}
            {!wallet && <p className="text-xs text-muted-foreground">The wallet is made with its first entry or adjustment.</p>}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Checks" />
          <PanelBody className="gap-3">
            <Check
              ok={ledgerOk}
              label={ledgerOk ? "Balance matches the ledger" : "Balance doesn't match the ledger. Look into it before changing anything."}
              detail={`Sum of entries in ${currency}: ${money(wallet?.ledgerTotal ?? "0")}`}
            />
            <Check
              ok={mirrorOk}
              label={mirrorOk ? "The copy on the seller is in sync" : "The copy on the seller (sellers.wallet_balance) is out of sync"}
              detail={`Copy: ${money(breakdown.seller?.mirrorBalance ?? "0")}`}
            />
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Limits and fees" action={<NegativeLimitButton sellerId={sellerId} current={limit} />} />
          <PanelBody className="gap-2 text-sm">
            <div>
              Negative limit: <b className="font-semibold">{limit ? `${money(limit)} below zero` : "None (no overdraft)"}</b>
              <div className="text-xs text-muted-foreground">For ads and themes only. Platform fees always post.</div>
            </div>
            <div>
              Fee plan: <b className="font-semibold">{account.feePlan}</b>
              {account.isCommissionExempt && <Pill className="ml-2">Exempt</Pill>}
            </div>
            <div>
              Free trial: <b className="font-semibold">{TRIAL_STATE_LABELS[account.trial.state] ?? account.trial.state}</b>
              {account.trial.endsAt && (
                <span className="text-muted-foreground">
                  {" "}
                  · {account.trial.state === "active" ? "ends" : "ended"} {dateTime(account.trial.endsAt)}
                </span>
              )}
            </div>
            <Link href={`/sellers/${sellerId}#wallet`} className="text-xs text-muted-foreground hover:text-foreground hover:underline">
              Change fee plan, trial or exemption on the seller page
            </Link>
          </PanelBody>
        </Panel>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Totals by type" description="All time" />
          <PanelBody className="px-2 sm:px-2">
            <AdminTable
              columns={totalColumns("Type")}
              emptyMessage="No entries yet."
              rows={breakdown.byType.map((row) => ({
                id: `${row.type}:${row.currency}`,
                cells: totalCells(entryTypeLabel(row.type), row),
              }))}
            />
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader title="Totals by store" description="All time" />
          <PanelBody className="px-2 sm:px-2">
            <AdminTable
              columns={totalColumns("Store")}
              emptyMessage="No entries yet."
              rows={breakdown.byStore.map((row) => ({
                id: `${row.storeId ?? "account"}:${row.currency}`,
                cells: totalCells(row.storeName ?? "Account level", row),
              }))}
            />
          </PanelBody>
        </Panel>
      </div>
    </>
  );
}
