import { Suspense } from "react";
import Link from "next/link";
import { CASE_KINDS } from "@workspace/lib/sales";
import type { CaseRow } from "@workspace/lib/sales/server";
import { AdminPage, EmptyState, NameLink, PageSkeleton, Pill, ReviewCard, ReviewGrid, StatusBadge, UrlTabs, date, dateTime, type ReviewFact } from "@/components/admin-ui";
import { AdminPager, buildHref } from "../../_components/admin-pager";
import { menuPage, pageMetadata } from "../../_components/layout/sidebar.config";
import { salesContent } from "../_components/sales-content";
import { CONFLICTS_COPY as text } from "../_lib/conflicts.copy";
import { DecideCase } from "./_components/decide-case.client";
import { loadConflicts } from "./_lib/conflicts-pages.server";

export const metadata = pageMetadata("/sales/conflicts");
export const instant = true;

const PATH = "/sales/conflicts";
type Search = Record<string, string | string[] | undefined>;

export default function ConflictsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <AdminPage title={menuPage("/sales/conflicts").title} description={text.intro}>
      <Suspense fallback={<PageSkeleton />}>
        <ConflictsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL params: `kind` (all without it) and `page`. */
async function ConflictsContent({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const kind = CASE_KINDS.find((item) => item === params.kind);
  return salesContent(
    "conflicts",
    (actorId) => loadConflicts(actorId, { kind, page: Math.max(1, Math.trunc(Number(params.page)) || 1) }),
    ({ rows, counts, page, pages, people }) => (
      <>
        <UrlTabs
          baseHref={PATH}
          param="kind"
          active={kind ?? "all"}
          tabs={[{ key: "all", label: text.all, count: CASE_KINDS.reduce((sum, item) => sum + counts[item], 0) }, ...CASE_KINDS.map((item) => ({ key: item, label: text.kinds[item], count: counts[item] }))]}
        />
        {rows.length === 0 ? (
          <EmptyState title={text.empty} hint={text.emptyHint} />
        ) : (
          <ReviewGrid>
            {rows.map((row) => (
              <CaseCard key={row.caseId} row={row} people={people} />
            ))}
          </ReviewGrid>
        )}
        <AdminPager page={page} pages={pages} href={(to) => buildHref(PATH, { kind, page: to > 1 ? to : null })} />
      </>
    ),
  );
}

function warningOf({ isOwn, isOwnTeam, kind, merchant, employee, lead }: CaseRow): string | null {
  if (isOwn) return text.warnings.own;
  if (!merchant) return text.warnings.noMerchant;
  if (kind !== "left" && employee?.status === "ended") return text.warnings.left;
  if (isOwnTeam) return text.warnings.ownTeam;
  return kind === "phone_match" && lead && lead.createdAt > merchant.registeredAt ? text.warnings.leadLater : null;
}

/** One case: the merchant, then the employee and what their claim is, then the decision. */
function CaseCard({ row, people }: { row: CaseRow; people: { id: string; name: string }[] }) {
  const { kind, merchant, employee, lead, request } = row;
  const { labels } = text;
  const owner = merchant && (merchant.owner.kind === "none" ? text.nobody : merchant.owner.kind === "partner" ? text.partner(merchant.owner.name ?? "") : merchant.owner.name);
  const facts: ReviewFact[] = [
    ...(merchant
      ? [
          { label: labels.now, value: owner },
          { label: labels.registered, value: dateTime(merchant.registeredAt) },
          { label: labels.paid, value: merchant.paidAt ? dateTime(merchant.paidAt) : text.notPaid },
          ...(merchant.email ? [{ label: labels.email, value: merchant.email }] : []),
          ...(merchant.phone ? [{ label: labels.phone, value: <bdi dir="ltr">{merchant.phone}</bdi> }] : []),
        ]
      : []),
  ];
  const claim: ReviewFact[] = [
    ...(row.claim ? [{ label: labels.claim, value: text.claims[row.claim] ?? row.claim }] : []),
    ...(request
      ? [
          { label: labels.typed, value: request.merchant },
          { label: labels.why, value: <span className="whitespace-pre-line">{request.reason}</span> },
          { label: labels.asked, value: dateTime(row.since) },
        ]
      : []),
    ...(lead
      ? [
          { label: labels.lead, value: lead.businessName ?? lead.contactName ?? lead.email },
          ...(lead.email ? [{ label: labels.email, value: lead.email }] : []),
          { label: labels.leadAdded, value: dateTime(lead.createdAt) },
          { label: labels.lastContact, value: lead.lastContactedAt ? dateTime(lead.lastContactedAt) : text.never },
        ]
      : []),
    ...(employee ? [{ label: labels.joined, value: date(employee.joinedOn) }] : []),
    ...(employee?.endedOn ? [{ label: labels.left, value: date(employee.endedOn) }] : []),
  ];
  const canGive = !row.isOwnTeam && merchant !== null && employee !== null && (kind === "left" || employee.status !== "ended");

  return (
    <ReviewCard
      title={merchant ? <NameLink href={`/sellers/${merchant.id}`} name={merchant.name} /> : text.noMerchant}
      subtitle={text.about[kind]}
      aside={<Pill>{text.kinds[kind]}</Pill>}
      warning={warningOf(row)}
      actions={!row.isOwn && <DecideCase row={{ caseId: row.caseId, revision: row.revision, kind, merchant: merchant?.name ?? null, employee: employee?.name ?? null }} canGive={canGive} people={people} />}
    >
      {merchant && <Facts facts={facts} />}
      <section className="space-y-2 border-t pt-3">
        <h3 className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
          {employee ? (
            <>
              <Link href={`/sales/people/${employee.id}`} className="min-w-0 [overflow-wrap:anywhere] hover:underline">
                <bdi>{employee.name}</bdi>
              </Link>
              <StatusBadge kind="salesMember" status={employee.status} />
            </>
          ) : (
            text.noEmployee
          )}
        </h3>
        <Facts facts={claim} />
      </section>
    </ReviewCard>
  );
}

function Facts({ facts }: { facts: ReviewFact[] }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
      {facts.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 [overflow-wrap:anywhere]">
            <bdi>{value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}
