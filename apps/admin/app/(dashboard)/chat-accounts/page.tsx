import { Suspense } from "react";
import { listFailedReadings, listOutsideAccounts, listOutsidePayments, readOutsideOverview, type AdminSite } from "@workspace/chat-agent/admin/outside";
import { logServerError } from "@workspace/db/log";
import { pageCount } from "@workspace/lib/admin";
import { AdminPage, AdminTable, FilterBar, LoadError, NoAccess, PageSkeleton, Panel, PanelHeader, Pill, StatCard, StatGrid, UrlTabs, date, dateTime, money, number, pickTab } from "@/components/admin-ui";
import { checkAdminPermission } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { AccountActions, OutsideChatSwitch } from "./chat-accounts.client";
import { ACCOUNT_STATES, CHAT_TABS, ITEM_LABELS, PAYMENT_PROBLEMS, READ_REASONS, type ChatTab } from "./chat-accounts.lib";

export const metadata = pageMetadata("/chat-accounts");
export const instant = true;

const PAGE_SIZE = 30;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Accounts of chat.tallaby.com (ROADMAP.md F-206f). Chats themselves are never shown here. */
export default function ChatAccountsPage({ searchParams }: PageProps) {
  return (
    <AdminPage title={menuPage("/chat-accounts").title} description="Websites outside Tallaby that use the chat. Stores on Tallaby are on their own store page.">
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const usd = (value: number) => `$${value.toFixed(2)}`;

async function Content({ searchParams }: PageProps) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const params = await searchParams;
  const tab = pickTab(params.tab, CHAT_TABS.map(({ key }) => key));
  const q = typeof params.q === "string" ? params.q : "";
  const page = Math.max(1, Number.parseInt(String(params.page ?? "1"), 10) || 1);
  const loaded = await Promise.all([readOutsideOverview(), readList(tab, q, page)]).catch((error: unknown) => {
    logServerError("admin", "chat accounts load failed", { tab }, error);
    return null;
  });
  if (!loaded) return <LoadError message="The chat accounts could not be loaded. If this is new, migration 0259 may not be applied yet." />;
  const [overview, list] = loaded;
  return (
    <>
      <Panel>
        <PanelHeader
          title={overview.on ? "chat.tallaby.com is open" : "chat.tallaby.com is closed"}
          description={overview.on ? "Anyone can sign up and the chat shows on their websites." : "Visitors see a \"soon\" page and no outside website shows the chat."}
          action={<OutsideChatSwitch on={overview.on} />}
        />
      </Panel>
      <StatGrid>
        <StatCard label="Accounts" value={number(overview.accounts)} hint={`${number(overview.trials)} in trial, ${number(overview.paying)} paying`} />
        <StatCard label="Paid, 30 days" value={money(overview.paid)} />
        <StatCard label="Replies, 30 days" value={number(overview.replies)} />
        <StatCard label="AI cost, 30 days" value={usd(overview.aiUsd)} />
      </StatGrid>
      <UrlTabs
        baseHref="/chat-accounts"
        param="tab"
        active={tab}
        tabs={CHAT_TABS.map(({ key, label }) => ({ key, label: key === "readings" ? `${label} (${overview.failedReadings})` : key === "problems" ? `${label} (${overview.problems})` : label }))}
      />
      {tab === "accounts" && <FilterBar search={{ param: "q", placeholder: "Search by email, name or website" }} />}
      {list.table}
      <AdminPager page={page} pages={pageCount(list.total, PAGE_SIZE)} href={(next) => buildHref("/chat-accounts", { tab: tab === "accounts" ? null : tab, q, page: next })} />
    </>
  );
}

const dash = <span className="text-muted-foreground">—</span>;

function Sites({ sites }: { sites: AdminSite[] }) {
  if (!sites.length) return dash;
  return (
    <ul className="space-y-1">
      {sites.map((site) => (
        <li key={site.id}>
          <bdi className="font-medium">{site.host}</bdi>
          <span className="block text-xs text-muted-foreground">
            {site.verified ? "Code found" : "No code yet"}, {number(site.products)} products
            {site.read === "stopped" && `, ${READ_REASONS[site.reason ?? ""] ?? "reading stopped"}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

async function readList(tab: ChatTab, q: string, page: number) {
  if (tab === "readings") {
    const { rows, total } = await listFailedReadings(page);
    return {
      total,
      table: (
        <AdminTable
          columns={[{ id: "host", header: "Website" }, { id: "reason", header: "Why" }, { id: "answering", header: "Chat" }, { id: "email", header: "Account" }, { id: "endedAt", header: "Stopped" }]}
          rows={rows.map((row) => ({
            id: row.siteId,
            cells: {
              host: <bdi className="font-medium">{row.host}</bdi>,
              reason: READ_REASONS[row.reason ?? ""] ?? "Unknown",
              answering: row.answering ? "Answers from older data" : <Pill tone="warning">Knows nothing</Pill>,
              email: row.email ? <bdi>{row.email}</bdi> : dash,
              endedAt: row.endedAt ? dateTime(row.endedAt) : dash,
            },
          }))}
          emptyMessage="No reading failed."
        />
      ),
    };
  }
  if (tab === "payments" || tab === "problems") {
    const { rows, total } = await listOutsidePayments({ problems: tab === "problems", page });
    return {
      total,
      table: (
        <AdminTable
          columns={[{ id: "createdAt", header: "Date" }, { id: "email", header: "Account" }, { id: "item", header: "For" }, { id: "amount", header: "Amount", align: "end" }, { id: "state", header: "Result" }, { id: "order", header: "Paymob" }]}
          rows={rows.map((row) => ({
            id: row.id,
            cells: {
              createdAt: dateTime(row.paidAt ?? row.createdAt),
              email: row.email ? <bdi>{row.email}</bdi> : "Deleted account",
              item: ITEM_LABELS[row.item] ?? row.item,
              amount: money(row.amount),
              state: (
                <>
                  <Pill tone={row.problem ? "danger" : "success"}>{row.problem ? "Check" : "Paid"}</Pill>
                  {row.live === false && <span className="ms-1.5 text-xs text-muted-foreground">test</span>}
                  {row.problem && <span className="mt-1 block max-w-xs text-xs whitespace-normal text-muted-foreground">{PAYMENT_PROBLEMS[row.problem] ?? row.problem}</span>}
                </>
              ),
              order: row.order ? (
                <span className="text-xs">
                  order {row.order}
                  {row.transaction && <span className="block">payment {row.transaction}</span>}
                </span>
              ) : (
                "From credit"
              ),
            },
          }))}
          emptyMessage={tab === "problems" ? "No payment needs a look." : "No payments yet."}
        />
      ),
    };
  }
  const { rows, total } = await listOutsideAccounts({ q, page });
  return {
    total,
    table: (
      <AdminTable
        columns={[{ id: "account", header: "Account" }, { id: "state", header: "Plan" }, { id: "sites", header: "Websites" }, { id: "replies", header: "Replies", align: "end" }, { id: "aiUsd", header: "AI, 30 days", align: "end" }, { id: "paid", header: "Paid", align: "end" }, { id: "actions", header: <span className="sr-only">Actions</span>, align: "end" }]}
        rows={rows.map((row) => {
          const state = ACCOUNT_STATES[row.state]!;
          return {
            id: row.id,
            cells: {
              account: (
                <>
                  <bdi className="font-medium">{row.email ?? "No email"}</bdi>
                  <span className="block text-xs text-muted-foreground">Joined {dateTime(row.createdAt)}</span>
                </>
              ),
              state: (
                <>
                  <Pill tone={state.tone}>{row.plan && row.state === "paying" ? ITEM_LABELS[row.plan] : state.label}</Pill>
                  {row.until && <span className="mt-1 block text-xs text-muted-foreground">until {date(row.until)}</span>}
                  {row.credit > 0 && <span className="block text-xs text-muted-foreground">{money(row.credit)} credit</span>}
                </>
              ),
              sites: <Sites sites={row.sites} />,
              replies: number(row.replies),
              aiUsd: usd(row.aiUsd),
              paid: money(row.paid),
              actions: <AccountActions accountId={row.id} email={row.email ?? "this person"} paying={row.state === "paying"} />,
            },
          };
        })}
        emptyMessage={q ? "No account matches." : "No accounts yet."}
      />
    ),
  };
}
