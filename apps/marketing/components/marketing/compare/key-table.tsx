import { getTranslations } from "next-intl/server";
import { BidiText } from "@/components/marketing/pages/content-blocks";
import { withPrices } from "@/components/marketing/pricing/with-prices";
import { keyRows, type CellStatus, type Competitor } from "@/lib/marketing/compare.lib";
import { PRICE_TOKENS } from "@/lib/marketing/pricing.lib";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui/components/table";
import { CompetitorChip, StatusIcon, TallabyChip } from "./compare-table";

/** A fee is not a feature: a check or a cross beside an amount reads the wrong way round, so these rows show only the text. */
const PRICE_ROWS = new Set<string>(["monthly", "orderFee"]);

/** The alternatives page's short table: only the rows that settle the choice (`keyRows`). It fits a phone without scrolling sideways. */
export async function KeyTable({ competitor, name }: { competitor: Competitor; name: string }) {
  const [t, c] = await Promise.all([getTranslations("comparePage"), getTranslations(`competitors.${competitor.id}`)]);
  const bidi = (part: string) => <BidiText text={part} />;
  const cell = (rowId: string, status: CellStatus, text: string) => (
    <span className="flex flex-col items-start gap-1.5 sm:flex-row sm:gap-2.5">
      {!PRICE_ROWS.has(rowId) && <StatusIcon status={status} label={t(`legend.${status}`)} />}
      <span>{withPrices(text, bidi)}</span>
    </span>
  );
  const box = "w-1/2 px-3 pt-1.5 pb-4 align-top text-[13.5px] whitespace-normal text-pretty text-ink-700 sm:w-auto sm:px-5 sm:py-4 sm:text-[14.5px]";

  return (
    <Table className="table-fixed border-collapse max-sm:block">
      <TableCaption className="sr-only">{t("tableCaption", { name })}</TableCaption>
      <TableHeader className="max-sm:block">
        <TableRow className="border-tint-strong hover:bg-transparent max-sm:flex">
          <TableHead scope="col" className="h-auto w-[26%] py-3 max-sm:sr-only">
            <span className="sr-only">{t("rowsHeader")}</span>
          </TableHead>
          <TableHead scope="col" className="h-auto px-3 py-3 max-sm:w-1/2 sm:px-5">
            <TallabyChip small />
          </TableHead>
          <TableHead scope="col" className="h-auto px-3 py-3 max-sm:w-1/2 sm:px-5">
            <CompetitorChip name={name} small />
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="max-sm:block">
        {keyRows(competitor).map((row) => (
          <TableRow key={row.id} className="border-line hover:bg-transparent max-sm:flex max-sm:flex-wrap">
            <TableHead scope="row" className="h-auto px-3 pt-4 pb-1 text-start align-top text-[15px] font-bold whitespace-normal text-ink-900 max-sm:w-full sm:py-4 sm:ps-0 sm:pe-5">
              {t(`rows.${row.id}.label`)}
            </TableHead>
            <TableCell className={box}>{cell(row.id, row.tallaby, t(`rows.${row.id}.tallaby`, PRICE_TOKENS))}</TableCell>
            <TableCell className={box}>{cell(row.id, row.competitor, c(`cells.${row.id}`, PRICE_TOKENS))}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
