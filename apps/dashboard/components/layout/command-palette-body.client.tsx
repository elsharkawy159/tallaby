"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ClipboardPlus, Loader2, Package, PackagePlus, ShoppingBag, TicketPercent, Truck, Wallet, type LucideIcon } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@workspace/ui/components/command";
import { useSupportWhatsAppUrl } from "@/components/dashboard/support-chat-link.client";
import { runRequest, type LostRequest } from "@/lib/lost-request.lib";
import { storeProductsHref } from "@/lib/products/product-routes.lib";
import { buildPalettePages, type PaletteFeatures, type PaletteLabel } from "./command-palette-pages.lib";
import {
  searchDashboard,
  type DashboardSearchResults,
} from "./dashboard-search.server";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The sidebar's selected store: where Products links go (F-87c). Null when the seller has none. */
  storeId: string | null;
  /** The sidebar's feature flags for the selected store (riders, Tallaby Pay earnings, store builder) and phone alerts: pages follow the same rules. */
  features: PaletteFeatures;
}

const SEARCH_DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 2;

/**
 * The palette itself (cmdk + dashboard search). `CommandPalette` in
 * command-palette.client.tsx loads it on first open (docs/plans/dashboard-performance.md A6).
 */
export function CommandPaletteBody({ open, onOpenChange, storeId, features }: CommandPaletteProps) {
  const t = useTranslations("header");
  const tNav = useTranslations("nav");
  const tSettings = useTranslations("storeSettingsMenu");
  const tLost = useTranslations("common.lostRequest");
  const label = (l: PaletteLabel) => (l.ns === "nav" ? tNav(l.key) : tSettings(l.key));
  const pages = useMemo(() => buildPalettePages({ storeId, features }), [storeId, features]);
  const router = useRouter();
  const supportUrl = useSupportWhatsAppUrl();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DashboardSearchResults | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [lost, setLost] = useState<LostRequest | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    let cancelled = false;
    const show = (next: DashboardSearchResults | null, reason: LostRequest | null) => {
      if (cancelled) return;
      setResults(next);
      setLost(reason);
      setIsSearching(false);
    };
    if (trimmed.length < MIN_QUERY_LENGTH) return show(null, null);

    setIsSearching(true);
    const timer = setTimeout(
      () =>
        void runRequest(
          async () => {
            const next = await searchDashboard(trimmed);
            show(next, next.failed ? "failed" : null);
          },
          (reason) => show(null, reason),
        ),
      SEARCH_DEBOUNCE_MS,
    );

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleOpenChange = (next: boolean) => {
    if (!next) setQuery("");
    onOpenChange(next);
  };

  const run = (action: () => void) => {
    handleOpenChange(false);
    action();
  };

  const hasQuery = query.trim().length >= MIN_QUERY_LENGTH;

  // The common jobs first. Store ones only with a store, filled with the selected one.
  const quickActions: { id: string; label: string; href: string; icon: LucideIcon; keywords: readonly string[] }[] = [
    { id: "add-product", label: tNav("addProducts"), href: storeProductsHref(storeId, "/add"), icon: PackagePlus, keywords: ["new product", "منتج جديد"] },
    ...(storeId
      ? [
          { id: "new-order", label: t("newOrder"), href: `/stores/${storeId}/orders/new`, icon: ClipboardPlus, keywords: ["create order", "manual order", "إنشاء طلب"] },
          { id: "new-coupon", label: t("createCoupon"), href: `/stores/${storeId}/coupons?new=1`, icon: TicketPercent, keywords: ["coupon", "discount code", "كوبون", "كود خصم"] },
        ]
      : []),
    { id: "top-up", label: t("topUpWallet"), href: "/wallet?topup=1", icon: Wallet, keywords: ["top up", "balance", "رصيد", "شحن الرصيد"] },
    ...(storeId
      ? [
          {
            id: "delivery-prices",
            label: t("deliveryPrices"),
            href: `/stores/${storeId}/settings/delivery`,
            icon: Truck,
            keywords: ["shipping", "delivery", "شحن", "توصيل"],
          },
        ]
      : []),
  ];

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={t("search")}
      description={t("paletteDescription")}
      className="sui-no-sheet sm:max-w-xl"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder={t("searchPlaceholder")}
      />
      <CommandList className="max-h-[min(420px,60vh)]">
        {!isSearching && !lost && <CommandEmpty>{t("noResults")}</CommandEmpty>}

        {/* Server results are already matched; forceMount skips cmdk's own filter. */}
        {hasQuery && isSearching && (
          <div className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            {t("searching")}
          </div>
        )}

        {!isSearching && lost && <p className="px-4 py-3 text-sm text-muted-foreground">{tLost(lost)}</p>}

        {hasQuery && !!results?.orders.length && (
          <CommandGroup heading={t("orders")} forceMount>
            {results.orders.map((order) => (
              <CommandItem
                key={order.id}
                value={`order-${order.id}`}
                forceMount
                onSelect={() =>
                  run(() =>
                    // Straight to the order's own store; /orders?order= (the redirect) only when it has none.
                    router.push(order.storeId ? `/stores/${order.storeId}/orders?order=${order.id}` : `/orders?order=${order.id}`),
                  )
                }
              >
                <ShoppingBag />
                <span className="font-medium" dir="ltr">
                  #{order.orderNumber}
                </span>
                <span className="truncate text-muted-foreground">
                  {order.productName}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {hasQuery && !!results?.products.length && (
          <CommandGroup heading={t("products")} forceMount>
            {results.products.map((product) => (
              <CommandItem
                key={product.id}
                value={`product-${product.id}`}
                forceMount
                onSelect={() =>
                  run(() => router.push(storeProductsHref(results.storeId, `/${product.id}/edit`)))
                }
              >
                <Package />
                <span className="truncate">{product.title}</span>
                {product.sku && (
                  <span className="ms-auto shrink-0 text-xs text-muted-foreground" dir="ltr">
                    {product.sku}
                  </span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        <CommandGroup heading={t("quickActions")}>
          {quickActions.map((action) => (
            <CommandItem
              key={action.id}
              value={action.label}
              keywords={[...action.keywords]}
              onSelect={() => run(() => router.push(action.href))}
            >
              <action.icon />
              {action.label}
            </CommandItem>
          ))}
          <CommandItem
            value={tNav("chatWithSupport")}
            keywords={["whatsapp", "support", "help", "واتساب", "دعم"]}
            onSelect={() =>
              run(() => window.open(supportUrl, "_blank", "noopener,noreferrer"))
            }
          >
            <WhatsAppIcon />
            {tNav("chatWithSupport")}
          </CommandItem>
        </CommandGroup>

        <CommandGroup heading={t("pages")}>
          {pages.map((page) => {
            const title = label(page.label);
            const section = page.section ? label(page.section) : null;
            return (
              <CommandItem
                key={page.href}
                value={section ? `${section} ${title}` : title}
                keywords={[
                  // The path without the store id, so "delivery" or "seo" match it but a store id's letters don't.
                  storeId ? page.href.replace(storeId, "") : page.href,
                  ...page.keywords,
                  ...page.aliases.map(label),
                ]}
                onSelect={() =>
                  run(() => (page.newTab ? window.open(page.href, "_blank", "noopener,noreferrer") : router.push(page.href)))
                }
              >
                <page.icon />
                <span className="truncate">{title}</span>
                {section && <span className="ms-auto shrink-0 text-xs text-muted-foreground">{section}</span>}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
