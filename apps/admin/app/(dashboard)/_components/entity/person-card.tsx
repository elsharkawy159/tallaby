import Link from "next/link";
import { Mail, Phone, ShoppingCart, Store, UserRound, Wallet } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { CopyButton, Panel, PanelBody, PanelHeader, dateTime, money } from "@/components/admin-ui";
import { EntityAvatar } from "./entity-avatar";
import { EntityChipList, liveDot, storeTone } from "./entity-chip";
import { customerHref, ordersHref, sellerHref, sellerWalletHref, storeHref } from "./entity-href.lib";
import type { AccountRelations } from "./relations.server";
import { RoleBadges } from "./role-badges";
import type { StoreLive } from "./store-live.lib";

/**
 * A small profile of one account: who they are, what they are on Tallaby and
 * where to go next. The store page shows it as "Store owner", the order page
 * as "Customer", the product page as "Seller".
 */
export function PersonCard({
  title,
  account,
  excludeStoreId,
  live,
  className,
}: {
  title: string;
  account: AccountRelations;
  /** The store already on screen, left out of "Their stores". */
  excludeStoreId?: string;
  /** Whether each store is live (`getSellerStanding`); without it the dot follows the store's own status. */
  live?: Map<string, StoreLive>;
  className?: string;
}) {
  const { user, seller, stores } = account;
  const name = user.fullName || seller?.name || user.email || "Unnamed account";
  const otherStores = stores.filter((store) => store.id !== excludeStoreId);
  const balance = seller?.walletBalance != null ? Number(seller.walletBalance) : null;

  return (
    <Panel className={className}>
      <PanelHeader title={title} />
      <PanelBody className="gap-4">
        <Link href={customerHref(user.id)} className="group flex items-center gap-3 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <EntityAvatar name={name} src={user.avatarUrl} seed={user.id} size="md" />
          <div className="min-w-0">
            <p dir="auto" title={name} className="truncate text-left font-semibold group-hover:underline">
              {name}
            </p>
            <p className="text-xs text-muted-foreground">{user.createdAt ? `Joined ${dateTime(user.createdAt)}` : "Account"}</p>
          </div>
        </Link>

        <RoleBadges role={user.role} isGuest={user.isGuest} seller={seller} />

        {user.email || user.phone ? (
          <dl className="flex flex-col gap-0.5 text-sm">
            {user.email ? <Contact icon={Mail} label="Email" value={user.email} href={`mailto:${user.email}`} /> : null}
            {user.phone ? <Contact icon={Phone} label="Phone" value={user.phone} href={`tel:${user.phone}`} /> : null}
          </dl>
        ) : null}

        {otherStores.length > 0 && seller ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">{excludeStoreId ? "Their other stores" : "Their stores"}</p>
            <EntityChipList
              max={4}
              moreHref={sellerHref(seller.id, "stores")}
              items={otherStores.map((store) => {
                const state = live?.get(store.id);
                return {
                  href: storeHref(store.id),
                  name: store.name,
                  kind: "store" as const,
                  src: store.logoUrl,
                  seed: store.id,
                  tone: state ? liveDot(state) : storeTone(store.siteStatus, store.status),
                };
              })}
            />
          </div>
        ) : null}

        <nav aria-label={`${title} links`} className="grid grid-cols-2 gap-1.5 border-t pt-3 text-sm">
          <CardLink href={customerHref(user.id)} icon={UserRound} label="Profile" />
          <CardLink href={ordersHref({ customer: user.id })} icon={ShoppingCart} label="Their orders" />
          {seller ? (
            <>
              <CardLink href={sellerHref(seller.id)} icon={Store} label="Seller account" />
              <CardLink
                href={sellerWalletHref(seller.id)}
                icon={Wallet}
                label={balance != null ? money(balance, seller.walletCurrency || "EGP") : "Store wallet"}
                emphasis={balance != null && balance < 0 ? "negative" : undefined}
              />
            </>
          ) : null}
        </nav>
      </PanelBody>
    </Panel>
  );
}

function Contact({ icon: Icon, label, value, href }: { icon: typeof Mail; label: string; value: string; href: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Icon className="size-3.5 shrink-0 text-faint" aria-hidden />
      <dt className="sr-only">{label}</dt>
      <dd className="flex min-w-0 items-center gap-0.5">
        <a href={href} dir="ltr" className="truncate hover:underline">
          {value}
        </a>
        <CopyButton value={value} />
      </dd>
    </div>
  );
}

function CardLink({
  href,
  icon: Icon,
  label,
  emphasis,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  emphasis?: "negative";
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-primary-soft",
        "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        emphasis === "negative" && "text-destructive-foreground",
      )}
    >
      <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="truncate tabular-nums">{label}</span>
    </Link>
  );
}
