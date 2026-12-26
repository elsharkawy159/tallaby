import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { logServerError } from "@workspace/db/log";
import { isUuid } from "@workspace/lib/admin";
import { REFERRAL_QUALIFYING_TOP_UP_PIASTRES } from "@workspace/lib/billing";
import { getReferrerDetailForAdmin, type AdminReferredRow } from "@workspace/lib/admin/server";
import {
  AdminPage,
  AdminTable,
  LoadError,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  date,
  money,
  number,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { ReverseCommissionsAction } from "../referrals.client";

export const metadata = { title: "Referrer" };
export const instant = true;

interface PageProps {
  params: Promise<{ sellerId: string }>;
}

/** One referrer: who they brought, what each topped up, and fraud tools (F-37). */
export default function ReferrerPage({ params }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <ReferrerContent params={params} />
    </Suspense>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "seller", header: "Seller" },
  { id: "phone", header: "Phone" },
  { id: "signedUp", header: "Signed up" },
  { id: "stores", header: "Stores", align: "end" },
  { id: "toppedUp", header: "Topped up", align: "end" },
  { id: "commission", header: "Commission", align: "end" },
  { id: "reversed", header: "Reversed", align: "end" },
  { id: "actions", header: "", align: "end" },
];

async function ReferrerContent({ params }: PageProps) {
  await getCurrentAdminUser();
  const { sellerId } = await params;
  if (!isUuid(sellerId)) notFound();
  let detail: Awaited<ReturnType<typeof getReferrerDetailForAdmin>>;
  try {
    detail = await getReferrerDetailForAdmin(sellerId);
  } catch (error) {
    logServerError("admin", "referrer load failed", { sellerId }, error);
    return <LoadError message="This referrer could not be loaded." />;
  }
  if (!detail) notFound();

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: "/referrals?view=referrers", label: "Referrers" }}
          avatar={{ kind: "person", name: detail.name, seed: detail.sellerId }}
          title={
            <Link href={`/sellers/${detail.sellerId}`} className="hover:underline">
              {detail.name}
            </Link>
          }
          subtitle={
            <>
              Code <span className="font-mono">{detail.code ?? "—"}</span> · phone <span className="font-mono">{detail.phone ?? "—"}</span>
            </>
          }
        />
      }
    >
      <StatGrid>
        <StatCard label="Referred" value={detail.counts.referred} />
        <StatCard label={`Reached ${money(REFERRAL_QUALIFYING_TOP_UP_PIASTRES / 100)}`} value={detail.counts.qualified} />
      </StatGrid>
      <Panel>
        <PanelHeader title="Referred sellers" />
        <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={COLUMNS}
            emptyMessage="This seller hasn't referred anyone."
            rows={detail.referred.map((row) => ({ id: row.sellerId, cells: cells(row) }))}
          />
        </PanelBody>
      </Panel>
    </AdminPage>
  );
}

function cells(row: AdminReferredRow) {
  return {
    seller: (
      <div className="min-w-0 sm:max-w-[260px]">
        <NameLink href={`/sellers/${row.sellerId}`} name={row.name} className="font-medium" />
        {(row.samePhone || row.excludedAt) && (
          <span className="mt-1 flex flex-wrap gap-1">
            {row.samePhone && <Pill tone="danger">Same phone</Pill>}
            {row.excludedAt && <Pill>Excluded {date(row.excludedAt)}</Pill>}
          </span>
        )}
      </div>
    ),
    phone: <span className="font-mono text-xs">{row.phone ?? "—"}</span>,
    signedUp: <span className="whitespace-nowrap">{date(row.signedUpAt)}</span>,
    stores: number(row.stores),
    toppedUp: money(row.toppedUp),
    commission: money(row.commission),
    reversed: money(row.reversed),
    actions: !row.excludedAt && <ReverseCommissionsAction referredSellerId={row.sellerId} name={row.name} commission={row.commission} />,
  };
}
