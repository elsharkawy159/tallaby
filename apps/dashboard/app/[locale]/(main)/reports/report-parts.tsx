import { getTranslations } from "next-intl/server";
import type { LucideIcon } from "lucide-react";
import { IconTile, SellerButton } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import type { ReportFormat } from "./report-page";

/** Small pieces the Reports pages share (ROADMAP.md F-197). */

export const REPORT_CARD_BODY = "px-5 pt-4 max-[600px]:px-4";

export type ShareRow = {
  key: string;
  icon: LucideIcon;
  label: React.ReactNode;
  description?: React.ReactNode;
  piastres: number;
  /** 0..1 of the whole; null when the whole is 0. */
  share: number | null;
  /** Under the bar. */
  children?: React.ReactNode;
};

/** Amounts as parts of a whole: name, amount, share and a bar in one colour. */
export function ShareList({ rows, format, shareText }: { rows: ShareRow[]; format: ReportFormat; shareText: (percent: string) => string }) {
  return (
    <ul className={`grid gap-x-7 gap-y-4 ${REPORT_CARD_BODY} min-[860px]:grid-cols-2`}>
      {rows.map((row) => (
        <li key={row.key} className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <IconTile icon={row.icon} tone="neutral" />
              <div className="min-w-0">
                <p className="truncate text-(length:--s-fs-md) font-bold text-(--s-text)">{row.label}</p>
                {row.description && <p className="text-xs text-(--s-subtle)">{row.description}</p>}
              </div>
            </div>
            <div className="shrink-0 text-end">
              <p className="font-montserrat text-(length:--s-fs-md) font-bold text-(--s-ink) tabular-nums">
                {format.money(row.piastres)} {format.unit}
              </p>
              <p className="text-xs text-(--s-subtle)">{shareText(format.percent(row.share))}</p>
            </div>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-(--s-fill)" aria-hidden>
            <div className="h-full rounded-full bg-(--s-primary)" style={{ width: `${Math.max((row.share ?? 0) * 100, 1)}%` }} />
          </div>
          {row.children}
        </li>
      ))}
    </ul>
  );
}

/** The page a list really shows: one past its end falls back to the first, as the queries do. */
export const shownPage = (page: number, size: number, total: number) => ((page - 1) * size < total ? page : 1);

/** "1-25 of 80" with previous and next links. Nothing for a list that fits one page. */
export async function ReportPager({
  page,
  size,
  total,
  format,
  href,
}: {
  page: number;
  size: number;
  total: number;
  format: ReportFormat;
  href: (page: number) => string;
}) {
  if (total <= size) return null;
  const t = await getTranslations("reports.pager");
  const to = Math.min(page * size, total);
  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 text-[13px] text-(--s-muted) max-[600px]:px-4">
      <span className="tabular-nums">{t("range", { from: format.count((page - 1) * size + 1), to: format.count(to), total: format.count(total) })}</span>
      <span className="flex gap-2">
        {page > 1 && (
          <SellerButton asChild size="sm" variant="outline">
            <Link href={href(page - 1)}>{t("previous")}</Link>
          </SellerButton>
        )}
        {to < total && (
          <SellerButton asChild size="sm" variant="outline">
            <Link href={href(page + 1)}>{t("next")}</Link>
          </SellerButton>
        )}
      </span>
    </nav>
  );
}
