"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { buildWhatsAppUrl } from "@workspace/ui/lib/contact";
import { INDUSTRY_LABELS, LEAD_SORTS, LEAD_STATUSES, LEADS_PAGE_SIZE, type LeadExportRow, type LeadFilter, type LeadRow, type LeadStatus } from "@workspace/lib/sales/leads";
import { AdminTable, EmptyState, NameLink, Panel, PanelBody, Pill, StatusBadge, date, dateTime, statusMeta, type AdminTableColumn, type DataTableFilter } from "@/components/admin-ui";
import { FilterControls } from "@/components/admin-ui/filter-bar.client";
import { AdminPager, buildHref } from "../../../_components/admin-pager";
import { useTableUrlState } from "../../../_components/data-table/use-table-url-state";
import { AskDialog } from "../../_components/ask-dialog.client";
import { DUE_LABELS, LEAD_ERRORS, LEAD_FIELD_LABELS, LEADS_COPY, SORT_LABELS } from "../../_lib/leads.copy";
import type { LeadsPage } from "../_lib/leads-pages.server";
import { saveSheet } from "../_lib/save-file.client";
import { exportLeadsAction, searchLeadsAction } from "../leads.server";
import { AssignDialog } from "./assign-dialog.client";

const text = LEADS_COPY.list;
const PATH = "/sales/leads";
const COLUMNS: AdminTableColumn[] = [
  { id: "lead", header: text.columns.lead },
  { id: "contact", header: text.columns.contact },
  { id: "about", header: text.columns.about },
  { id: "status", header: text.columns.status },
  { id: "owner", header: text.columns.owner },
  { id: "followUp", header: text.columns.followUp },
  { id: "added", header: text.columns.added },
];
/** What narrows the list, besides the search. */
const NARROWS = ["status", "ownerId", "industry", "city", "due"] as const;

type Found = { key: string; rows: LeadRow[]; total: number; counts: Record<LeadStatus, number> } | { key: string; failed: true };

/** The leads of a filter in the address. What is typed in the search box stays out of it, and asks the server by itself. */
export function LeadsList({ page, filter, today }: { page: LeadsPage; filter: LeadFilter; today: string }) {
  const router = useRouter();
  const url = useTableUrlState();
  const [search, setSearch] = useState("");
  const [searchPage, setSearchPage] = useState(1);
  const [found, setFound] = useState<Found | null>(null);
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<"assign" | "export" | null>(null);

  const words = search.trim();
  const filterKey = JSON.stringify(filter);
  const key = JSON.stringify([filterKey, words, searchPage, round]);
  useEffect(() => {
    if (!words) return;
    let isWanted = true;
    searchLeadsAction({ ...(JSON.parse(filterKey) as LeadFilter), search: words, page: searchPage })
      .then((answer) => isWanted && setFound(answer.ok ? { key, rows: answer.rows, total: answer.total, counts: answer.counts } : { key, failed: true }))
      .catch(() => isWanted && setFound({ key, failed: true }));
    return () => {
      isWanted = false;
    };
  }, [key, filterKey, words, searchPage]);

  const isLoading = words !== "" && found?.key !== key;
  const hasFailed = words !== "" && !isLoading && found !== null && "failed" in found;
  // The list before stays while the next one is on its way.
  const shown = words && found && !("failed" in found) ? found : page;
  const pages = words ? Math.max(1, Math.ceil(shown.total / LEADS_PAGE_SIZE)) : page.pages;
  const isNarrowed = words !== "" || NARROWS.some((name) => filter[name]);
  const choosable = shown.rows.filter((row) => !row.forgotten).map((row) => row.id);
  const chosen = picked.filter((id) => choosable.includes(id));

  const filters: DataTableFilter[] = [
    { type: "select", id: "status", title: text.filters.status, allLabel: text.allStatuses, options: LEAD_STATUSES.map((value) => ({ value, label: `${statusMeta("lead", value).label} (${shown.counts[value].toLocaleString("en-US")})` })) },
    { type: "select", id: "ownerId", title: text.filters.ownerId, allLabel: text.everybody, options: [{ value: "none", label: text.noPerson }, ...page.people.map(({ id, name }) => ({ value: id, label: name }))] },
    { type: "select", id: "industry", title: text.filters.industry, allLabel: text.allIndustries, options: Object.entries(INDUSTRY_LABELS).map(([value, { en }]) => ({ value, label: en })) },
    { type: "select", id: "due", title: text.filters.due, allLabel: text.anyDay, options: Object.entries(DUE_LABELS).map(([value, label]) => ({ value, label })) },
    { type: "select", id: "sort", title: text.filters.sort, defaultValue: "newest", options: LEAD_SORTS.map((value) => ({ value, label: SORT_LABELS[value] })) },
  ];
  const change = (run: () => void) => {
    setSearchPage(1);
    setPicked([]);
    run();
  };
  const changed = () => {
    setPicked([]);
    setRound((now) => now + 1);
    router.refresh();
  };

  return (
    <>
      <FilterControls
        search={{ value: search, onChange: (next) => change(() => setSearch(next)), placeholder: text.search, debounceMs: 350 }}
        filters={filters}
        getValue={({ id }) => [url.get(id)].filter(Boolean)}
        setValue={({ id }, values) => change(() => url.setParams({ [id]: values }))}
        isFiltered={isNarrowed}
        onClear={() =>
          change(() => {
            setSearch("");
            url.setParams(Object.fromEntries(NARROWS.map((name) => [name, null])));
          })
        }
        actions={
          shown.total > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen("export")} disabled={isLoading || hasFailed}>
              {text.export}
            </Button>
          )
        }
      />
      <Panel>
        <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
          <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-2 px-2 pb-2 text-sm">
            <p role="status" className="text-muted-foreground">
              {isLoading ? text.searching : hasFailed ? text.searchFailed : chosen.length ? text.picked(chosen.length) : text.total(shown.total)}
              {filter.city && <> · {text.city(filter.city)}</>}
            </p>
            {!hasFailed && choosable.length > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setPicked(chosen.length === choosable.length ? [] : choosable)}>
                {chosen.length === choosable.length ? text.unpick : text.pickAll}
              </Button>
            )}
            {chosen.length > 0 && (
              <Button type="button" variant="secondary" size="sm" onClick={() => setOpen("assign")} disabled={isLoading}>
                {text.assign}
              </Button>
            )}
          </div>
          {hasFailed ? null : shown.rows.length === 0 ? (
            <EmptyState title={isNarrowed ? text.noMatch : text.empty} hint={isNarrowed ? text.noMatchHint : text.emptyHint} />
          ) : (
            <div aria-busy={isLoading} className={isLoading ? "opacity-60" : undefined}>
              <AdminTable
                columns={COLUMNS}
                rows={shown.rows.map((row) => ({
                  id: row.id,
                  cells: cellsOf(row, today, chosen.includes(row.id), (on) => setPicked(on ? [...chosen, row.id] : chosen.filter((id) => id !== row.id))),
                }))}
              />
            </div>
          )}
          {words ? (
            !hasFailed && <SearchPager page={Math.min(searchPage, pages)} pages={pages} onChange={setSearchPage} />
          ) : (
            <AdminPager page={page.page} pages={pages} href={(next) => buildHref(PATH, { ...Object.fromEntries(NARROWS.map((name) => [name, filter[name]])), sort: filter.sort, page: next })} />
          )}
        </PanelBody>
      </Panel>
      {open === "assign" && <AssignDialog leadIds={chosen} receivers={page} onClose={() => setOpen(null)} onDone={changed} />}
      {open === "export" && (
        <AskDialog open onClose={() => setOpen(null)} title={text.exportTitle(shown.total)} text={text.exportText} confirmLabel={text.export} run={() => exportAll({ ...filter, search: words || null }, today)} />
      )}
    </>
  );
}

/** As `AdminPager`, for pages that aren't in the address. */
function SearchPager({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  const [, startTransition] = useTransition();
  if (pages <= 1) return null;
  const to = (next: number) => startTransition(() => onChange(next));
  return (
    <div className="mt-4 flex items-center justify-end gap-2 text-sm">
      <span className="text-muted-foreground">
        Page {page} of {pages}
      </span>
      <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => to(page - 1)}>
        Previous
      </Button>
      <Button type="button" size="sm" variant="outline" disabled={page >= pages} onClick={() => to(page + 1)}>
        Next
      </Button>
    </div>
  );
}

const ownerOf = ({ owner, team }: Pick<LeadRow, "owner" | "team">) => owner?.name ?? (team ? text.team(team.name) : null);

function cellsOf(row: LeadRow, today: string, isPicked: boolean, onPick: (on: boolean) => void) {
  const name = row.businessName ?? row.contactName ?? LEADS_COPY.lead.noName;
  const whatsapp = buildWhatsAppUrl(row.phoneKey);
  const owner = ownerOf(row);
  const isDue = row.nextFollowUp !== null && row.nextFollowUp <= today && row.status !== "paid" && row.status !== "not_interested";
  return {
    lead: (
      <div className="flex min-w-0 items-start gap-2.5">
        {!row.forgotten && <Checkbox checked={isPicked} onCheckedChange={(on) => onPick(on === true)} aria-label={text.pick(name)} className="mt-0.5" />}
        <div className="min-w-0">
          {row.forgotten ? (
            <Link href={`${PATH}/${row.id}`} className="text-muted-foreground hover:underline">
              {text.forgotten}
            </Link>
          ) : (
            <NameLink href={`${PATH}/${row.id}`} name={name} />
          )}
          {row.businessName && row.contactName && <bdi className="block text-xs font-normal text-muted-foreground">{row.contactName}</bdi>}
        </div>
      </div>
    ),
    contact: (
      <div className="min-w-0">
        {row.phone && (
          <div className="flex items-center gap-1.5">
            <bdi className="tabular-nums">{row.phone}</bdi>
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`${text.whatsapp}: ${name}`} className="inline-flex size-7 items-center justify-center rounded-md hover:bg-muted">
                <WhatsAppIcon className="size-4" />
              </a>
            )}
          </div>
        )}
        {row.email && <bdi className="block text-xs [overflow-wrap:anywhere] text-muted-foreground">{row.email}</bdi>}
        {!row.phone && !row.email && LEADS_COPY.none}
      </div>
    ),
    about: (
      <div className="min-w-0">
        {row.industry ? INDUSTRY_LABELS[row.industry].en : !row.city && LEADS_COPY.none}
        {row.city && (
          <Link href={buildHref(PATH, { city: row.city })} className="block text-xs text-muted-foreground hover:underline">
            <bdi>{row.city}</bdi>
          </Link>
        )}
      </div>
    ),
    status: <StatusBadge kind="lead" status={row.status} />,
    owner: owner ? <bdi>{owner}</bdi> : <span className="text-muted-foreground">{text.nobody}</span>,
    followUp: row.nextFollowUp ? isDue ? <Pill tone="warning">{date(row.nextFollowUp)}</Pill> : date(row.nextFollowUp) : LEADS_COPY.none,
    added: dateTime(row.createdAt),
  };
}

const EXPORT_COLUMNS: [string, (row: LeadExportRow) => string | number | null][] = [
  [LEAD_FIELD_LABELS.businessName, (row) => row.businessName],
  [LEAD_FIELD_LABELS.contactName, (row) => row.contactName],
  [LEAD_FIELD_LABELS.phone, (row) => row.phone],
  [LEAD_FIELD_LABELS.email, (row) => row.email],
  [LEAD_FIELD_LABELS.industry, (row) => row.industry && INDUSTRY_LABELS[row.industry].en],
  [LEAD_FIELD_LABELS.city, (row) => row.city],
  [LEAD_FIELD_LABELS.website, (row) => row.website],
  [LEAD_FIELD_LABELS.socialLinks, (row) => row.socialLinks.join("\n")],
  [LEAD_FIELD_LABELS.source, (row) => row.source],
  [LEAD_FIELD_LABELS.score, (row) => row.score],
  [LEAD_FIELD_LABELS.note, (row) => row.note],
  [text.columns.status, (row) => statusMeta("lead", row.status).label],
  [text.columns.owner, ownerOfExport],
  [LEAD_FIELD_LABELS.nextFollowUp, (row) => row.nextFollowUp],
  [LEADS_COPY.lead.lastContacted, (row) => row.lastContactedAt && dateTime(row.lastContactedAt)],
  [text.columns.added, (row) => dateTime(row.createdAt)],
];
function ownerOfExport({ owner, team }: LeadExportRow) {
  return owner ?? (team ? text.team(team) : null);
}

/** Null when the file is saved, or what went wrong. */
async function exportAll(filter: LeadFilter, today: string): Promise<string | null> {
  const { page: _, sort: __, ...wanted } = filter;
  const answer = await exportLeadsAction(wanted);
  if (!answer.ok) return LEAD_ERRORS[answer.error];
  if (answer.rows.length === 0) return text.exportNone;
  await saveSheet(`tallaby-leads-${today}.xlsx`, EXPORT_COLUMNS.map(([name]) => name), answer.rows.map((row) => EXPORT_COLUMNS.map(([, read]) => String(read(row) ?? ""))));
  toast.success(text.exported(answer.rows.length));
  return null;
}
