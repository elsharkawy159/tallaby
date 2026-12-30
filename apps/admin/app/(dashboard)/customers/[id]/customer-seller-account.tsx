import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { planName } from "@workspace/lib/plans";
import { Panel, PanelBody, PanelHeader, Pill, StatusBadge } from "@/components/admin-ui";
import { sellerHref, sellerWalletHref } from "../../_components/entity/entity-href.lib";
import { PlatformFeeSummary } from "../../_components/entity/platform-fee.chunks";
import type { AccountRelations } from "../../_components/entity/relations.server";
import { StoreCard } from "../../_components/entity/store-card";
import { walletMoney } from "../../wallets/store-wallets.lib";

/** This customer also sells: their seller account, fee, wallet and stores. */
export function CustomerSellerAccount({ account }: { account: AccountRelations }) {
  const { seller, stores } = account;
  if (!seller) return null;
  const balance = seller.walletBalance != null ? Number(seller.walletBalance) : null;

  return (
    <Panel>
      <PanelHeader
        title="This customer is also a seller"
        action={
          <Button asChild size="sm" variant="outline">
            <Link href={sellerHref(seller.id)}>
              Open seller account
              <ArrowUpRight aria-hidden />
            </Link>
          </Button>
        }
      />
      <PanelBody className="gap-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex min-w-0 flex-col items-start gap-1">
            <p className="text-xs text-muted-foreground">Seller</p>
            <Link
              href={sellerHref(seller.id)}
              dir="auto"
              title={seller.name}
              className="max-w-full truncate text-left font-medium hover:underline"
            >
              {seller.name}
            </Link>
            <span className="flex flex-wrap gap-1.5">
              <StatusBadge kind="seller" status={seller.status ?? "pending"} />
              <Pill>{planName(seller.plan)} plan</Pill>
            </span>
          </div>
          <PlatformFeeSummary seller={seller} />
          <div className="flex min-w-0 flex-col items-start gap-1">
            <p className="text-xs text-muted-foreground">Store wallet</p>
            <Link
              href={sellerWalletHref(seller.id)}
              className={cn(
                "text-lg font-semibold tabular-nums hover:underline",
                balance != null && balance < 0 && "text-destructive-foreground",
              )}
            >
              {balance != null ? walletMoney(balance, seller.walletCurrency) : "No wallet yet"}
            </Link>
          </div>
        </div>
        {stores.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">
              {stores.length} {stores.length === 1 ? "store" : "stores"}
            </p>
            <div className="grid gap-3 lg:grid-cols-2">
              {stores.map((store) => (
                <StoreCard key={store.id} store={store} />
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No stores yet.</p>
        )}
      </PanelBody>
    </Panel>
  );
}
