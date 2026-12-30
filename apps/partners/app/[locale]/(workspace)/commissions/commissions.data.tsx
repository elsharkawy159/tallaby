import { Percent, SearchX } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { listCommissionChoices, listPartnerCommissions, PARTNER_PAGE_SIZE, type PartnerCommission } from "@workspace/lib/partners/server";
import { toPiastres } from "@workspace/lib/referrals";
import { cn } from "@workspace/ui/lib/utils";
import { FilterForm } from "@/components/filter-form.client";
import { ListLink, ListRegion } from "@/components/list-link.client";
import { MerchantName } from "@/components/merchant-parts";
import { Pager } from "@/components/pager";
import { Button, Card, DataTable, EmptyState, Field, SelectInput, StatusBadge, type Column } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatDate, formatEgp, formatMonth } from "@/lib/i18n/format.lib";
import { COMMISSION_STATES, pageOf, type commissionsQuery } from "@/lib/list-query.lib";
import { programNumbers } from "@/lib/program.lib";

const PATH = "/commissions";

/** The partner's commissions, by month, merchant and state. */
export async function CommissionsData({ partnerId, query }: { partnerId: string; query: ReturnType<typeof commissionsQuery> }) {
  const { month, merchantId, status } = query;
  const [t, tStages, locale, choices, { rows, total }] = await Promise.all([
    getTranslations("commissions"),
    getTranslations("stages"),
    getLocale(),
    listCommissionChoices(partnerId),
    listPartnerCommissions(partnerId, query),
  ]);
  const filtered = Boolean(month || merchantId || status);
  if (total === 0 && !filtered) {
    return (
      <Card>
        <EmptyState
          icon={Percent}
          title={t("empty.title")}
          description={t("empty.body")}
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/overview">{t("empty.action")}</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  const egp = (amount: string) => formatEgp(toPiastres(amount), locale);
  const { rate } = programNumbers(locale);
  // Most partners never have a cancelled commission: nothing about it until there is one.
  const states = choices.cancelled || Boolean(status);
  const reasonColumn: Column<PartnerCommission> = {
    key: "reason",
    header: t("columns.reason"),
    phone: "wide",
    className: "[overflow-wrap:anywhere] min-[721px]:min-w-40",
    cell: (row) => (row.status === "reversed" && row.reason ? <bdi>{row.reason}</bdi> : null),
  };
  const columns: Column<PartnerCommission>[] = [
    { key: "store", header: t("columns.store"), phone: "title", cell: (row) => (row.merchantName ? <MerchantName name={row.merchantName} /> : <span className="font-semibold text-(--s-muted)">{t("nameless")}</span>) },
    { key: "date", header: t("columns.date"), phone: "half", className: "whitespace-nowrap", cell: (row) => formatDate(row.createdAt, locale) },
    { key: "paid", header: t("columns.paid"), phone: "half", className: "whitespace-nowrap", cell: (row) => egp(row.paid) },
    { key: "share", header: t("columns.share"), phone: "half", cell: (row) => (row.kind === "percent" ? rate : t("signupBonus")) },
    { key: "amount", header: t("columns.amount"), phone: "half", className: "font-semibold whitespace-nowrap text-(--s-ink)", cell: (row) => (row.status === "reversed" ? <s className="font-normal text-(--s-subtle)">{egp(row.amount)}</s> : egp(row.amount)) },
    {
      key: "state",
      header: t("columns.state"),
      phone: "end",
      cell: (row) => <StatusBadge tone={row.status === "earned" ? "success" : "danger"}>{t(row.status)}</StatusBadge>,
    },
    ...(rows.some((row) => row.status === "reversed") ? [reasonColumn] : []),
  ];

  return (
    <Card>
      <FilterForm path={PATH} values={{ month, merchantId, status }} aria-label={t("filters")} className={cn("grid items-end gap-3 p-(--s-pad-card) max-[720px]:grid-cols-1 max-[600px]:p-3.5", states ? "grid-cols-[1fr_1fr_1fr_auto]" : "grid-cols-[1fr_1fr_auto]")}>
        <Field label={t("month")} htmlFor="filter-month">
          <SelectInput id="filter-month" name="month" defaultValue={month ?? ""}>
            <option value="">{t("allMonths")}</option>
            {[...new Set(month ? [...choices.months, month] : choices.months)].map((value) => (
              <option key={value} value={value}>
                {formatMonth(value, locale, "long")}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label={t("merchant")} htmlFor="filter-merchant">
          <SelectInput id="filter-merchant" name="merchantId" defaultValue={merchantId ?? ""}>
            <option value="">{t("allMerchants")}</option>
            {/* Someone else's, or one with no commission: the menu must not say "all" over an empty list. */}
            {merchantId && !choices.merchants.some(({ id }) => id === merchantId) && <option value={merchantId}>{t("otherMerchant")}</option>}
            {choices.merchants.map(({ id, name }) => (
              <option key={id} value={id}>
                {name || tStages("unnamed")}
              </option>
            ))}
          </SelectInput>
        </Field>
        {states && (
          <Field label={t("state")} htmlFor="filter-state">
            <SelectInput id="filter-state" name="status" defaultValue={status ?? ""}>
              <option value="">{t("allStates")}</option>
              {COMMISSION_STATES.map((value) => (
                <option key={value} value={value}>
                  {t(value)}
                </option>
              ))}
            </SelectInput>
          </Field>
        )}
        <Button type="submit" variant="outline" className="h-(--s-h-field)">
          {t("apply")}
        </Button>
      </FilterForm>
      <ListRegion label={t("title")}>
        {total === 0 ? (
          <EmptyState
            icon={SearchX}
            title={t("noMatch.title")}
            description={t("noMatch.body")}
            action={
              <Button asChild variant="outline" size="sm">
                <ListLink href={PATH}>{t("showAll")}</ListLink>
              </Button>
            }
          />
        ) : (
          <DataTable label={t("title")} columns={columns} rows={rows} />
        )}
      </ListRegion>
      <Pager path={PATH} filters={{ month, merchantId, status }} {...pageOf(query.page, total, PARTNER_PAGE_SIZE)} />
    </Card>
  );
}
