# Admin design guide

How every page of `apps/admin` looks and works. Import the parts from `@/components/admin-ui`; don't build a second copy. Reference pages: Home (`app/(dashboard)/page.tsx`), Analytics and Stores. Background: [`superpowers/specs/2026-12-25-admin-refactor-design.md`](superpowers/specs/2026-12-25-admin-refactor-design.md).

## Rules

1. **Theme tokens only.** No `bg-green-100` or `text-red-600`: they break dark mode. `components/admin-ui/palette.test.ts` fails on a new one; its list only gets shorter.
2. **Solid orange is the page's one main action** (`<Button>` default). Everything else is `variant="outline"` or `"neutral"`. A chart may use it for its second series.
3. **Selected means soft teal** (`bg-primary-soft text-primary-ink`): tabs, periods, filters.
4. **One title per page**, from `AdminPage`, with one line saying what the page is for.
5. **Money is `1,234 EGP`**, with piastres only when they aren't zero. Dates are Cairo time. An empty value is `—`. Numbers line up on the right.
6. **State lives in the URL**: search, filters, sort, page, tab, period. A page's param names never change.
7. **No typed reasons.** A destructive action asks for a plain confirmation; the audit log gets `ADMIN_DEFAULT_REASON`.
8. **Every list has** a search, a count, an empty state and an error state, and works at 360 px and in dark mode.
9. **Hiding a control is not a permission check.** The loader and the action check the admin again.

## Tokens

| Use | Classes |
|---|---|
| Page, surface, border | `bg-background`, `bg-card`, `border` |
| Text, quiet text | `text-foreground`, `text-muted-foreground` |
| Decoration only (icons), never words | `text-faint` |
| Link, selected | `text-primary-ink`, `bg-primary-soft` |
| Waiting or needs a look | `bg-accent-soft text-accent-ink` |
| Good | `text-success`, `bg-success-soft` |
| Bad | `text-destructive-foreground`, `bg-destructive-soft` |
| Bars and lines | `bg-primary`, `bg-success`, `bg-accent`, `bg-destructive`; in SVG `var(--primary)` … |

`text-destructive` is too dark to read on a dark surface; use `text-destructive-foreground` for words.

**Names.** Store and seller names are often Arabic. Cut them with `truncate` and a `title`, inside something with a `max-w-*` or `min-w-0`. The two tables cut an Arabic name at its end on their own; anywhere else add `dir="auto"` and `text-left`.

## Four page patterns

1. **List** (Stores, Sellers, Orders…): `AdminPage` → `StatGrid` with up to 4 numbers → `FilterBar` → table → pages.
2. **Detail** (seller, store, order…): `AdminPage header={<IdentityHeader …/>}` with name and status, contact, links to related records and `UrlTabs`, then a main column and a side column with facts and actions. Reference: `sellers/[id]`, `stores/[storeId]`.
3. **Review** (top-ups, requests…): waiting items first, the longest wait on top, as `ReviewCard`s with the decision on the card; finished items in a second tab, as a table.
4. **Settings** (WhatsApp, Billing…): `AdminPage width="narrow"`; each `Panel` has a title, what it does, the control, and who changed it last.

The title is static; everything that reads data sits under its own `<Suspense>`, so one slow query never holds the page.

```tsx
export const instant = true;

export default function CouponsPage({ searchParams }: PageProps) {
  return (
    <AdminPage title="Coupons" description="Discount codes across all stores">
      <Suspense fallback={<PageSkeleton />}>
        <CouponsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}
```

## Menu, titles and To do

`app/(dashboard)/_components/layout/sidebar.config.ts` is the one list of pages. The sidebar, the shared tab bars, titles, browser tabs and the search (Ctrl K) read it.

- **A new page** gets an entry there and `export const metadata = pageMetadata("/its-address")`; its heading is `menuPage("/its-address").title`. A detail page sets `metadata = { title: "Order" }`. Tests check that every page lights one link and every bell link opens a page.
- **Pages that belong together** share one link: list them in its `pages`. The layout then shows their tab bar under the top bar, on those addresses only. A page's own `UrlTabs` stay on the page.
- **The yellow badge counts work someone must do**; on Notifications, what is unread. Give the page its `todo` types. A new kind of work is a type in `packages/lib/src/admin/todo.lib.ts` with its one query in `todo.server.ts` (its count and rows both come from it), and a line in `app/(dashboard)/todo/todo.lib.ts`.
- **The green "+4" is how many came today** (sellers, orders, partners). A page asks for it with `today`; the numbers come from one query on `admin_notifications`, cached for a minute (`sidebar-today.data.ts`). A closed group shows its links' numbers.
- **Something new that happens** is a type in `packages/lib/src/notifications/notifications.lib.ts` (with a migration for the check), a topic in `admin-activity.lib.ts` and a line in `notification-bell.lib.ts`. The bell, `/notifications`, device alerts and live updates then work by themselves. Use `useLiveNotifications()`; never open a second connection.
- **When something happened** is `dateTime()`, not `date()`. Only real calendar days (a due date, an expiry) use `date()`.

## Parts

**`AdminPage`**: title, description, actions, page tabs, width.

```tsx
<AdminPage title="Blog" description="Posts on tallaby.com" actions={<Button asChild><Link href="/blog/new">New post</Link></Button>}>…</AdminPage>
```

**`Panel`, `PanelHeader`, `PanelBody`, `Note`**: the one surface. `Note` explains a number at the foot.

```tsx
<Panel>
  <PanelHeader title="Top stores" description="By GMV in this period" action={<Link href="/stores">All</Link>} />
  <PanelBody>…<Note>Item sales don't include shipping.</Note></PanelBody>
</Panel>
```

**`StatGrid`, `StatCard`**: one number each. `delta` is the change against the previous period (`OverviewKpi`). With `href` the whole card is the link; links inside `hint` still work.

```tsx
<StatGrid>
  <StatCard label="Stores" value={703} icon={Store} hint="+4 today" href="/stores" />
  <StatCard label="GMV" value={trend.gmv.current} unit="EGP" delta={trend.gmv} spark={points} />
</StatGrid>
```

**`StatusBadge`**: any status. Labels and tones are in `components/admin-ui/status.ts`; add a new database status there. An unknown one shows its own text in grey.

```tsx
<StatusBadge kind="order" status={order.status} />
```

**`Pill`**: a small label that isn't a status. Tones: `neutral`, `primary`, `warning`, `success`, `danger`.

```tsx
<Pill tone="success">First top-up</Pill>
```

**`FilterBar`**: search and filters in the URL, plus Clear. A filter's `id` is its param. `select` writes one value, `multi` (default) a comma list, `dateRange` writes `<id>From` and `<id>To`, or the names in `params`. More than 7 options get a search box. `search` is for a list too long to send (sellers): `search` asks a server action, `options` only names what the URL holds now (Products). A `select` with a `defaultValue` shows what applies while the param is absent (Customers: `Account: Registered`).

```tsx
<FilterBar
  search={{ placeholder: "Store or seller", param: "q" }}
  filters={[{ id: "site", title: "Site", type: "select", options: [{ value: "published", label: "Published" }] }]}
/>
```

**`DataTable`**: lists with selection, column choice or client sorting; it brings its own filter bar. In a column's `meta`, `align: "end"` puts numbers on the right and `sticky: true` keeps the row menu in view while a wide table scrolls.

```tsx
<DataTable columns={columns} data={rows} filterableColumns={filters} serverSide={{ rowCount: total, searchPlaceholder: "Search orders" }} />
```

**`AdminTable`**: small and server-rendered tables. `sortMode="url"` sorts on the server.

```tsx
<AdminTable columns={[{ id: "store", header: "Store" }, { id: "gmv", header: "GMV", align: "end" }]} rows={rows} />
```

Both share one header, row height, empty state and phone layout (`table-style.ts`). Under 640 px a row becomes a block: the first column is its title and the others are "label, value" lines, so give each column a text `header` (`meta.label` in a `DataTable`).

**`UrlTabs`, `pickTab`**: tabs as links; only the open tab's data loads. On a phone the row scrolls and opens at the active tab. A tab that is its own page has an `href` (Tallaby Pay). `alert` on a tab shows its count in red.

```tsx
<UrlTabs baseHref="/coupons" active={pickTab(params.tab, ["admin", "sellers"])} tabs={[{ key: "admin", label: "Ours" }, { key: "sellers", label: "Sellers'" }]} />
```

**`PeriodNav`, `PeriodRangeLabel`, `readPeriod`**: the `?range=` period, in Cairo days.

```tsx
const { key, period } = await readPeriod(searchParams);
<PeriodNav active={key} baseHref="/analytics" keep={{ tab }} />
```

**`EmptyState`, `NoAccess`, `LoadError`, `PageSkeleton`, `StatGridSkeleton`**: nothing to show, a page this role can't open (`if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />`), failed to load (with Try again), still loading (`list`, `overview`, `detail`, `form`, or a row of numbers). Log the error on the server and give `LoadError` a plain sentence.

```tsx
<EmptyState title="No coupons yet." hint="Codes made here work in every store." />
<LoadError message="The coupons could not be loaded." />
```

**`Section`**: a part of a page that loads and fails on its own. Use it instead of `<Suspense>` when a page has several independent parts (Home, Analytics, Wallets › Credits).

```tsx
<Section key={`stores-${key}`} fallback={<PageSkeleton />} error="The top stores could not be loaded.">
  <TopStoresSection period={period} />
</Section>
```

**`ConfirmAction`**: a button that calls an audited action. With `destructive` it says what will happen and asks first. With `confirm` it asks first too, but the button keeps its `variant`; add `destructive` to make only the dialog's button red.

```tsx
<ConfirmAction label="Remove" title="Remove this domain?" description="The store goes back to its subdomain." destructive payload={{ domainId }} action={removeDomainAction} />
```

**`FormAction`**: a confirmation that also asks for what the action needs: a transfer reference, or a reason the seller will read. Name the amount and the person in it. With no `fields` it is a plain confirmation. Client components only, since `run` is a function.

```tsx
<FormAction
  label="Reject"
  title={`Reject this ${money(amount)} withdrawal?`}
  description={<>{money(amount)} goes back to <bdi>{storeName}</bdi>. The seller sees your reason.</>}
  fields={[{ name: "reason", label: "Reason", multiline: true }]}
  confirmLabel="Reject"
  destructive
  run={({ reason }) => rejectPayoutAction({ payoutId, reason })}
/>
```

**`ReviewGrid`, `ReviewCard`, `NameLink`**: the waiting items of a review page: who, the amount, the facts, a `warning` to check first, then the buttons, one of them orange. `NameLink` is a linked name that cuts an Arabic one at its end.

```tsx
<ReviewGrid>
  <ReviewCard
    title={<NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName} />}
    aside={money(row.amount)}
    facts={[{ label: "Bank", value: row.bankName }]}
    actions={<PayoutActions payoutId={row.id} />}
  />
</ReviewGrid>
```

**`SettingRow`, `SaveBar`, `LastChange`**: a settings form. A row is a name, what it does and its control. The bar goes last, stays in view, says when something isn't saved and holds the one save button (`status` replaces its text in a form that sends). Read who changed a setting with `lastSettingChange(action)` (`app/(dashboard)/_lib/last-change.server.ts`). A change that touches every seller or shopper asks first and says who is affected.

```tsx
<SettingRow htmlFor="on" title="WhatsApp is on" description="Off: nobody gets a message."><Switch id="on" … /></SettingRow>
<SaveBar dirty={dirty} note={<LastChange change={lastChange} />}>
  <ConfirmAction label="Save settings" variant="default" size="default" disabled={!dirty} confirm={impact.length > 0} title="…" description={impact.join(" ")} payload={next} reasonRequired={false} action={save} />
</SaveBar>
```

**`CopyButton`**, **`RefreshButton`**: copy an order number or a code; load the page's data again, on click and every `everyMinutes`.

```tsx
<CopyButton value={order.orderNumber} />
<RefreshButton everyMinutes={10} />
```

**`money`, `number`, `percent`, `date`, `dateTime`, `time`, `ago`** (`time` goes on a second line under `date` in a narrow table):

```tsx
money("1234.50"); // 1,234.50 EGP
percent(3, 7);    // 43%
dateTime(row.createdAt); // Dec 25, 2026, 14:05
```

## Which orders count as sales

GMV, orders, the average order, active stores, top stores, buyers, products, categories, what a customer spent and a seller's sales use one condition, `packages/lib/src/admin/counted-order.server.ts`: test orders and cancelled, refunded or returned orders never count, and an online order counts once it is paid. "Order outcomes" shows every order. Money adds up EGP orders only.

## Clock and prerender

Next renders part of a page before the visit. A loader that reads the clock (`new Date()`) before any other request data first calls `await io()` from `next/cache`; `supabase/server.ts` does it for every session check. A `catch` around a loader starts with `unstable_rethrow(error)`, so an ended prerender isn't logged as a failure.
