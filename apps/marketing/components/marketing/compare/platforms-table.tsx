import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BidiText } from "@/components/marketing/pages/content-blocks";
import { withPrices } from "@/components/marketing/pricing/with-prices";
import { alternativesPath, COMPARE_GROUPS, type CellStatus, type CompareRowId, type Competitor } from "@/lib/marketing/compare.lib";
import { PRICE_TOKENS } from "@/lib/marketing/pricing.lib";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { StatusIcon, TallabyChip } from "./compare-table";

/** One column per question a seller asks first; `platformsTable.columns.<id>` is its heading. */
const COLUMNS = ["freePlan", "egpPricing", "cod", "egyptGateways", "egyptCarriers", "pos", "mobileApp"] as const satisfies readonly CompareRowId[];

const OURS = new Map(COMPARE_GROUPS.flatMap((group) => group.rows.map((row) => [row.id, row.tallaby] as const)));

/** /compare: every platform in one table, Tallaby first. A dash is a fact we couldn't verify, never a "no". */
export async function PlatformsTable({ competitors, now }: { competitors: Competitor[]; now: number }) {
  const [t, page, names] = await Promise.all([getTranslations("compareHub.table"), getTranslations("comparePage"), getTranslations("competitors")]);
  const status = (value?: CellStatus) =>
    value ? (
      <StatusIcon status={value} label={page(`legend.${value}`)} />
    ) : (
      <span className="text-ink-400">
        <span aria-hidden>—</span>
        <span className="sr-only">{t("unknown")}</span>
      </span>
    );
  const sticky = "sticky start-0 z-[1] h-auto w-[150px] min-w-[150px] px-3 py-4 text-start text-[15px] font-bold whitespace-normal text-ink-900 sm:w-[190px] sm:px-5";
  const head = "h-auto min-w-[104px] px-3 py-4 text-start align-bottom text-[13.5px] font-semibold whitespace-normal text-ink-700";

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <Table className="min-w-[1080px] border-collapse">
        <TableCaption className="sr-only">{t("caption")}</TableCaption>
        <TableHeader>
          <TableRow className="border-tint-strong hover:bg-transparent">
            <TableHead scope="col" className={cn(sticky, "bg-surface align-bottom")}>
              {t("platform")}
            </TableHead>
            <TableHead scope="col" className={cn(head, "min-w-[210px]")}>
              {t("price")}
            </TableHead>
            {COLUMNS.map((id) => (
              <TableHead key={id} scope="col" className={head}>
                {t(`columns.${id}`)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow className="border-line bg-tint hover:bg-tint">
            <TableHead scope="row" className={cn(sticky, "bg-tint")}>
              <TallabyChip small />
            </TableHead>
            <TableCell className="px-3 py-4 text-sm whitespace-normal text-ink-900">{withPrices(t("tallabyPrice", PRICE_TOKENS))}</TableCell>
            {COLUMNS.map((id) => (
              <TableCell key={id} className="px-3 py-4">
                {status(OURS.get(id))}
              </TableCell>
            ))}
          </TableRow>
          {competitors.map((competitor) => {
            const href = alternativesPath(competitor, now);
            const name = names(`${competitor.id}.name`);
            return (
              <TableRow key={competitor.id} className="border-line hover:bg-transparent">
                <TableHead scope="row" className={cn(sticky, "bg-surface")}>
                  {href ? (
                    <Link href={href} className="inline-flex min-h-11 items-center text-ink-brand underline-offset-4 hover:underline">
                      {name}
                    </Link>
                  ) : (
                    name
                  )}
                </TableHead>
                <TableCell className="px-3 py-4 text-sm whitespace-normal text-ink-700">
                  {withPrices(names(`${competitor.id}.alternatives.price`, PRICE_TOKENS), (part) => (
                    <BidiText text={part} />
                  ))}
                </TableCell>
                {COLUMNS.map((id) => (
                  <TableCell key={id} className="px-3 py-4">
                    {status(competitor.facts[id]?.status)}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
