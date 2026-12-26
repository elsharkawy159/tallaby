/** The admin kit. Rules and examples: docs/admin-design.md. */

export { AdminPage } from "./admin-page";
export { Panel, PanelBody, PanelHeader, Note } from "./panel";
export { StatCard, StatGrid, Delta, Sparkline } from "./stat-card";
export { Pill, StatusBadge } from "./pill";
export { statusMeta, type PillTone, type StatusKind, type StatusMeta } from "./status";
export { FilterBar } from "./filter-bar.client";
export { UrlTabs, pickTab, type UrlTab } from "./url-tabs";
export { PeriodNav, PeriodRangeLabel, readPeriod, type PeriodSearchParams } from "./period-nav";
export { EmptyState, NoAccess } from "./empty-state";
export { LoadError } from "./load-error.client";
export { Section } from "./section";
export { PageSkeleton, StatGridSkeleton } from "./page-skeleton";
export { ConfirmAction } from "./confirm-action.client";
export { FormAction, type FormActionField } from "./form-action.client";
export { NameLink, ReviewCard, ReviewGrid, type ReviewFact } from "./review-card";
export { LastChange, SaveBar, SettingRow, type SettingChange } from "./settings";
export { CopyButton, copyText } from "./copy-button.client";
export { RefreshButton } from "./refresh-button.client";
export { ago, date, dateTime, isolate, money, number, percent, time } from "./format";

// These two stay with their helpers; the kit is where pages import them from.
export { DataTable, type DataTableFilter } from "@/app/(dashboard)/_components/data-table/data-table";
export { AdminTable, type AdminTableColumn, type AdminTableRow } from "@/app/(dashboard)/_components/admin-table/admin-table";
