import { cache, Suspense } from "react";
import Link from "next/link";
import { Receipt, Store, TicketCheck, TicketPercent } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { logServerError } from "@workspace/db/log";
import { COUPON_STATES, isUuid, pageCount, type AdminCouponState } from "@workspace/lib/admin";
import {
  listCouponsForAdmin,
  listSellerCouponGroupsForAdmin,
  SELLER_COUPON_GROUPS_PAGE_SIZE,
  type AdminCouponRow,
  type AdminCouponScope,
  type SellerCouponGroup,
} from "@workspace/lib/admin/server";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import {
  AdminTable,
  ConfirmAction,
  EmptyState,
  FilterBar,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  StatGridSkeleton,
  StatusBadge,
  date,
  money,
  number,
  statusMeta,
  type AdminTableColumn,
  type AdminTableRow,
  type DataTableFilter,
} from "@/components/admin-ui";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { formatCouponDiscount, getCouponState } from "./coupons.lib";
import { toggleSellerCouponAction } from "./seller-coupons.server";

export const SELLER_COUPON_VIEWS = ["sellers", "list"] as const;
export type SellerCouponView = (typeof SELLER_COUPON_VIEWS)[number];

interface Props {
  scope: AdminCouponScope;
  q: string | null;
  state: AdminCouponState | null;
  sellerId: string | null;
  page: number;
  /** Seller tab only: grouped by seller (default) or one flat list. */
  view?: SellerCouponView | null;
  /** The view switch and the filters, which live in the Coupons page's URL. Without them (the seller page) a link goes there. */
  filterBar?: boolean;
}

type LinkParams = Record<string, string | number | null>;
type CouponFields = Pick<
  AdminCouponRow,
  | "id"
  | "code"
  | "name"
  | "discountType"
  | "discountValue"
  | "maximumDiscount"
  | "minimumPurchase"
  | "usageCount"
  | "usageLimit"
  | "isActive"
  | "startsAt"
  | "expiresAt"
  | "discountGiven"
>;

const FILTERS: DataTableFilter[] = [
  {
    id: "state",
    title: "State",
    type: "select",
    options: COUPON_STATES.map((value) => ({ value, label: statusMeta("coupon", value).label })),
  },
];

/** One read per request, shared by the numbers and the list. */
const loadList = cache((scope: AdminCouponScope, q: string | null, state: AdminCouponState | null, sellerId: string | null, page: number, sellerStats: boolean) =>
  listCouponsForAdmin({ scope, q, state, sellerId, page, sellerStats }),
);
const loadGroups = cache((q: string | null, state: AdminCouponState | null, page: number) =>
  listSellerCouponGroupsForAdmin({ q, state, page }),
);

/**
 * Seller or affiliate coupons: read-only except the seller on/off switch (docs/admin-saas.md §3.2).
 * Seller coupons open grouped by seller; one seller (`?seller=`) or `?view=list` shows the flat list.
 * The filter bar sits outside the list's Suspense, so typing in it is never interrupted.
 */
export function ScopedCouponsData({ scope, q, state, sellerId, page, view, filterBar = false }: Props) {
  const seller = isUuid(sellerId) ? sellerId : null;
  const grouped = scope === "seller" && !seller && view !== "list";
  const tab = scope === "seller" ? "sellers" : "affiliates";
  const link = (next: LinkParams) =>
    buildHref("/coupons", { tab, view: grouped ? null : view === "list" ? "list" : null, q, state, seller, ...next });
  // The seller page is about one seller; the Coupons page counts them all, whatever its filters.
  const sellerOnly = !filterBar && seller !== null;
  const list = { scope, q, state, seller, page, link, sellerOnly };

  return (
    <>
      <Suspense fallback={<StatGridSkeleton cards={scope === "seller" && !sellerOnly ? 4 : 3} />}>
        <Stats {...list} grouped={grouped} />
      </Suspense>
      {filterBar ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          {scope === "seller" && <ViewSwitch grouped={grouped} link={link} />}
          <div className="min-w-0 flex-1">
            <FilterBar
              search={{ param: "q", placeholder: "Code, name, seller or email" }}
              filters={FILTERS}
              // Links from a seller's row open the list with `?seller=`.
              alsoClear={["seller"]}
            />
          </div>
        </div>
      ) : (
        <Link href={link({ page: null })} className="w-fit text-[13px] text-primary-ink hover:underline">
          Search and filter in Coupons
        </Link>
      )}
      <Suspense key={JSON.stringify({ grouped, q, state, seller, page })} fallback={<PageSkeleton />}>
        {grouped ? <SellerGroups {...list} /> : <CouponList {...list} />}
      </Suspense>
    </>
  );
}

interface ListProps {
  scope: AdminCouponScope;
  q: string | null;
  state: AdminCouponState | null;
  seller: string | null;
  page: number;
  link: (next: LinkParams) => string;
  /** The numbers count this seller only. */
  sellerOnly: boolean;
}

function ViewSwitch({ grouped, link }: { grouped: boolean; link: ListProps["link"] }) {
  const views = [
    { label: "By seller", active: grouped, href: link({ view: null, seller: null, page: null }) },
    { label: "All coupons", active: !grouped, href: link({ view: "list", page: null }) },
  ];
  return (
    <nav aria-label="View" className="inline-flex w-fit shrink-0 gap-0.5 rounded-[11px] border bg-card p-[3px]">
      {views.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "flex h-[26px] items-center rounded-lg px-2.5 text-[13px] whitespace-nowrap text-muted-foreground hover:text-foreground",
            item.active && "bg-primary-soft font-semibold text-primary-ink hover:text-primary-ink",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/** They count every coupon of the tab, whatever the filters; on a seller's page, that seller's coupons. */
async function Stats({ scope, q, state, seller, page, sellerOnly, grouped }: ListProps & { grouped: boolean }) {
  await getCurrentAdminUser();
  let stats: Awaited<ReturnType<typeof loadList>>["stats"];
  try {
    ({ stats } = grouped ? await loadGroups(q, state, page) : await loadList(scope, q, state, seller, page, sellerOnly));
  } catch {
    // The list below shows and logs the error.
    return null;
  }
  const isSeller = scope === "seller";
  const allSellers = isSeller && !sellerOnly;
  return (
    <StatGrid className={allSellers ? undefined : "sm:grid-cols-3 xl:grid-cols-3"}>
      <StatCard
        label={isSeller ? "Seller coupons" : "Affiliate coupons"}
        value={stats.total}
        icon={TicketPercent}
        hint={sellerOnly ? "From this seller" : isSeller ? "From all sellers" : "From all affiliates"}
      />
      <StatCard label="Active now" value={stats.active} icon={TicketCheck} />
      {allSellers && <StatCard label="Sellers with coupons" value={stats.sellers} icon={Store} />}
      <StatCard label="Redemptions" value={stats.redemptions} icon={Receipt} hint="Times used, all time" />
    </StatGrid>
  );
}

async function CouponList({ scope, q, state, seller, page, link, sellerOnly }: ListProps) {
  await getCurrentAdminUser();
  let data: Awaited<ReturnType<typeof loadList>>;
  try {
    data = await loadList(scope, q, state, seller, page, sellerOnly);
  } catch (error) {
    logServerError("admin", "coupon list failed", { scope }, error);
    return <LoadError message="The coupons could not be loaded." />;
  }
  const { rows, total } = data;

  return (
    <Panel>
      <PanelHeader
        title={`${number(total)} ${total === 1 ? "coupon" : "coupons"}`}
        action={
          seller && (
            <Link href={link({ seller: null, view: null, page: null })} className="text-xs text-primary-ink hover:underline">
              One seller. Back to all sellers
            </Link>
          )
        }
      />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={couponColumns(scope, true)}
          emptyMessage="No coupons match these filters."
          rows={rows.map((row) => {
            const base = couponRow(row, scope);
            return {
              ...base,
              sortValues: {
                ...base.sortValues,
                owner: scope === "seller" ? row.sellerName : row.affiliateEmail,
              },
              cells: { ...base.cells, owner: <Owner row={row} scope={scope} link={link} /> },
            };
          })}
        />
        <div className="px-3">
          <AdminPager page={page} pages={pageCount(total)} href={(p) => link({ page: p })} />
        </div>
      </PanelBody>
    </Panel>
  );
}

function Owner({ row, scope, link }: { row: AdminCouponRow; scope: AdminCouponScope; link: ListProps["link"] }) {
  if (scope === "seller" && row.sellerId) {
    return (
      <div className="flex max-w-[160px] flex-col max-sm:max-w-[220px] items-start max-sm:items-end">
        <Link href={`/sellers/${row.sellerId}`} title={row.sellerName ?? undefined} className="max-w-full truncate hover:underline">
          {row.sellerName ?? "Seller"}
        </Link>
        <Link
          href={link({ seller: row.sellerId, page: null })}
          className="text-xs text-muted-foreground hover:underline"
        >
          Only this seller
        </Link>
      </div>
    );
  }
  if (!row.affiliateId) return "—";
  return (
    <Link
      href={`/affiliate/${row.affiliateId}`}
      title={row.affiliateEmail ?? undefined}
      className="block max-w-[220px] truncate hover:underline"
    >
      {row.affiliateEmail ?? "Affiliate"}
    </Link>
  );
}

/** One panel per seller with that seller's stores, totals and coupons. */
async function SellerGroups({ q, state, page, link }: ListProps) {
  await getCurrentAdminUser();
  let data: Awaited<ReturnType<typeof loadGroups>>;
  try {
    data = await loadGroups(q, state, page);
  } catch (error) {
    logServerError("admin", "seller coupon groups failed", {}, error);
    return <LoadError message="The coupons could not be loaded." />;
  }
  const { groups, totalSellers } = data;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] text-muted-foreground">
        {number(totalSellers)} {totalSellers === 1 ? "seller" : "sellers"}
        {q || state ? " match these filters" : " with coupons"}, most active coupons first. A seller coupon works in all of
        that seller&apos;s stores.
      </p>
      {groups.length === 0 ? (
        <Panel>
          <EmptyState title="No coupons match these filters." />
        </Panel>
      ) : (
        groups.map((group) => <SellerGroupPanel key={group.sellerId} group={group} link={link} />)
      )}
      <AdminPager
        page={page}
        pages={pageCount(totalSellers, SELLER_COUPON_GROUPS_PAGE_SIZE)}
        href={(p) => link({ page: p })}
      />
    </div>
  );
}

function SellerGroupPanel({ group, link }: { group: SellerCouponGroup; link: ListProps["link"] }) {
  return (
    <Panel>
      <div className="flex flex-col gap-3 border-b px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold">
            <Link
              href={`/sellers/${group.sellerId}`}
              dir="auto"
              title={group.sellerName ?? undefined}
              className="block truncate text-left hover:underline"
            >
              {group.sellerName ?? "Seller"}
            </Link>
          </h2>
          {group.sellerEmail && <p className="truncate text-xs text-muted-foreground">{group.sellerEmail}</p>}
          <div className="mt-2 flex flex-wrap gap-1">
            {group.stores.length === 0 ? (
              <span className="text-xs text-muted-foreground">No stores</span>
            ) : (
              group.stores.map((store) => (
                <Link key={store.id} href={`/stores/${store.id}`} title={store.name} className="max-w-full hover:underline">
                  <Pill className="flex max-w-[260px] items-center gap-1">
                    <span dir="auto" className="truncate">{store.name}</span>
                    {store.isPrimary && <span className="shrink-0 font-normal">Primary</span>}
                  </Pill>
                </Link>
              ))
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <GroupFigure label="Coupons" value={number(group.couponCount)} />
            <GroupFigure label="Active" value={number(group.activeCount)} />
            <GroupFigure label="Uses" value={number(group.redemptions)} />
            <GroupFigure label="Discount given" value={money(group.discountGiven)} />
          </dl>
          <Link
            href={link({ seller: group.sellerId, view: "list", page: null })}
            className="text-xs text-primary-ink hover:underline"
          >
            Open as a list
          </Link>
        </div>
      </div>
      <PanelBody className="px-0 pt-1 pb-2 sm:px-2">
        <AdminTable
          columns={couponColumns("seller", false)}
          emptyMessage="No coupons match these filters."
          rows={group.coupons.map((coupon) => couponRow(coupon, "seller"))}
        />
      </PanelBody>
    </Panel>
  );
}

function couponColumns(scope: AdminCouponScope, withOwner: boolean): AdminTableColumn[] {
  return [
    { id: "code", header: "Code", sortable: true },
    ...(withOwner
      ? [{ id: "owner", header: scope === "seller" ? "Seller (all stores)" : "Affiliate", sortable: true }]
      : []),
    { id: "discount", header: "Discount" },
    { id: "used", header: "Used", sortable: true, descFirst: true, align: "end" },
    { id: "discountGiven", header: "Discount given", sortable: true, descFirst: true, align: "end" },
    { id: "state", header: "State", sortable: true },
    { id: "expiresAt", header: "Dates", sortable: true },
    ...(scope === "seller" ? [{ id: "actions", header: "", align: "end" as const }] : []),
  ];
}

/** Cells shared by the flat list and the per-seller tables (no owner column). */
function couponRow(row: CouponFields, scope: AdminCouponScope): AdminTableRow {
  const couponState = getCouponState({
    isActive: row.isActive ?? false,
    startsAt: row.startsAt,
    expiresAt: row.expiresAt,
  });
  return {
    id: row.id,
    sortValues: {
      code: row.code,
      used: row.usageCount ?? 0,
      discountGiven: Number(row.discountGiven ?? 0),
      state: statusMeta("coupon", couponState).label,
      expiresAt: row.expiresAt,
    },
    cells: {
      code: (
        <div className="max-w-[165px]">
          <span className="block truncate font-mono text-[13px] font-medium" title={row.code}>{row.code}</span>
          <span className="block truncate text-xs text-muted-foreground" title={row.name}>{row.name}</span>
        </div>
      ),
      discount: (
        <div className="whitespace-nowrap">
          {formatCouponDiscount({
            discountType: row.discountType,
            discountValue: row.discountValue,
            maximumDiscount: row.maximumDiscount,
          })}
          {row.minimumPurchase && (
            <div className="text-xs text-muted-foreground">Min. order {money(row.minimumPurchase)}</div>
          )}
        </div>
      ),
      used: (
        <>
          {number(row.usageCount ?? 0)}
          {row.usageLimit ? ` / ${number(row.usageLimit)}` : ""}
        </>
      ),
      discountGiven: money(row.discountGiven),
      state: <StatusBadge kind="coupon" status={couponState} />,
      expiresAt: (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          <span className="sm:block">{date(row.startsAt)}</span>
          <span className="sm:block"> → {date(row.expiresAt)}</span>
        </span>
      ),
      actions:
        scope !== "seller" ? null : row.isActive ? (
          <ConfirmAction
            label="Deactivate"
            title={`Deactivate ${row.code}?`}
            description="Customers can no longer use this coupon in any of this seller's stores. The seller is not notified automatically."
            confirmLabel="Deactivate"
            destructive
            payload={{ couponId: row.id, active: false }}
            action={toggleSellerCouponAction}
          />
        ) : (
          <ConfirmAction
            label="Reactivate"
            title={`Reactivate ${row.code}?`}
            confirmLabel="Reactivate"
            payload={{ couponId: row.id, active: true }}
            action={toggleSellerCouponAction}
          />
        ),
    },
  };
}

function GroupFigure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

