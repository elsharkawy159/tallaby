import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { logServerError } from "@workspace/db/log";
import { BASIC_MONTHLY_PIASTRES, PRO_MONTHLY_PIASTRES, TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { getBillingState } from "@workspace/lib/billing/server";
import { getPlatformSettingsForAdmin, type AdminPlatformSettings } from "@workspace/lib/admin/server";
import { ORDER_GRACE_DAYS_NEW } from "@workspace/lib/billing/order-grace";
import { FEE_TRIAL_DAYS, STANDARD_FEE_MIN_PIASTRES } from "@workspace/lib/orders/platform-fee";
import { DEFAULT_PLAN, PLANS, aiCreditsMonthlyShown, planName, type PlanId } from "@workspace/lib/plans";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import type { AdminUser } from "@/lib/auth/middleware-types";
import { hasPermission } from "@/lib/auth/middleware-utils";
import {
  AdminPage,
  AdminTable,
  LoadError,
  NoAccess,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  dateTime,
  money,
  number,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import type { LastSignIn } from "../sellers/[id]/seller-facts.lib";
import { localizedText } from "../stores/stores.lib";
import { getTeamSignIns } from "./team-sign-ins.server";

export const metadata = pageMetadata("/settings");
export const instant = true;

const TEAM_COLUMNS: AdminTableColumn[] = [
  { id: "name", header: "Admin", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "lastSignIn", header: "Last sign-in", sortable: true, descFirst: true },
  { id: "createdAt", header: "Added", sortable: true, descFirst: true },
];

const PLAN_COLUMNS: AdminTableColumn[] = [
  { id: "plan", header: "Plan" },
  { id: "maxStores", header: "Stores", align: "end" },
  { id: "aiCredits", header: "AI credits / month", align: "end" },
  { id: "emails", header: "Campaign emails / month", align: "end" },
  { id: "features", header: "Features" },
];

const FEATURE_LABELS: Record<string, string> = {
  customDomain: "Custom domain",
  ai: "AI tools",
  advancedSettings: "Advanced settings",
  removeTallabyBadge: "Remove Tallaby badge",
  tallabyPay: "Tallaby Pay",
  affiliates: "Affiliates",
  developerApi: "API keys and webhooks",
  googleSheets: "Google Sheets",
  advancedReports: "Product and channel reports",
};

/**
 * Services the admin app talks to, from its environment. Only whether each is
 * set is shown; values never leave the server (the two app URLs are public).
 */
function serviceStatus() {
  const set = (...keys: string[]) => keys.every((key) => Boolean(process.env[key]?.trim()));
  return [
    { name: "Database", detail: "Shared Postgres (Supabase)", ok: set("DATABASE_URL") },
    { name: "Supabase auth", detail: "Admin sign-in", ok: set("NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY") },
    { name: "Supabase service role", detail: "Storage uploads and admin-only reads", ok: set("SUPABASE_SERVICE_ROLE_KEY") },
    {
      name: "Cache refresh",
      detail: "Admin changes show on the storefront and dashboard at once",
      ok: set("ECOMMERCE_URL", "DASHBOARD_URL", "REVALIDATE_SECRET"),
      urls: [process.env.ECOMMERCE_URL, process.env.DASHBOARD_URL].filter((url): url is string => Boolean(url)),
    },
    {
      name: "Vercel domains",
      detail: "Re-check and remove custom domains",
      ok: set("STOREFRONT_VERCEL_PROJECT_ID", "STOREFRONT_VERCEL_TOKEN"),
    },
  ];
}

/**
 * Platform settings as they are today: the signed-in admin, the admin team,
 * the business rules that live in code (plans, fee, trial) and which services
 * are configured. Read-only; each rule links to where it is changed.
 */
export default function SettingsPage() {
  return (
    <AdminPage
      width="narrow"
      title={menuPage("/settings").title}
      description="Your account, the admin team and the rules every seller is on. Plans, the fee and the trial are set in code, so they are shown here, not edited."
    >
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <SettingsContent />
      </Suspense>
    </AdminPage>
  );
}

function Facts({ facts }: { facts: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 text-sm">
      {facts.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd dir="auto" className="min-w-0 text-left [overflow-wrap:anywhere]">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const LINK = "font-medium text-primary-ink hover:underline";
const egp = (piastres: number) => money(piastres / 100);
const signInText = (signIn: LastSignIn | undefined) =>
  signIn?.state === "known" ? dateTime(signIn.at) : signIn?.state === "never" ? "Never" : "Unknown";

async function SettingsContent() {
  const me = await getCurrentAdminUser();
  return (
    <>
      <Panel>
        <PanelHeader title="Your account" description="The admin you are signed in as." />
        <PanelBody>
          <Facts
            facts={[
              ["Name", me.fullName?.trim() || "—"],
              ["Email", me.email],
              ["Role", <span key="role" className="capitalize">{me.role.replaceAll("_", " ")}</span>],
              ["Member since", dateTime(me.createdAt)],
            ]}
          />
        </PanelBody>
      </Panel>
      {hasPermission(me.role, "canManageSettings") ? <PlatformSettings me={me} /> : <NoAccess to="see the team and the platform's settings" />}
    </>
  );
}

async function PlatformSettings({ me }: { me: AdminUser }) {
  let data: AdminPlatformSettings;
  let billingLive: boolean;
  try {
    data = await getPlatformSettingsForAdmin();
    ({ billingLive } = await getBillingState());
  } catch (error) {
    logServerError("admin", "settings load failed", {}, error);
    return <LoadError message="Settings could not be loaded." />;
  }
  const signIns = await getTeamSignIns();
  const fee = egp(STANDARD_FEE_MIN_PIASTRES);

  return (
    <>
      <Panel>
        <PanelHeader title="Admin team" description="Everyone who can open this admin." />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={TEAM_COLUMNS}
            defaultSort={{ id: "createdAt", desc: false }}
            emptyMessage="No admins."
            rows={data.team.map((admin) => {
              const signIn = signIns.get(admin.id);
              const status = admin.isSuspended ? "Suspended" : admin.isVerified ? "Active" : "Not verified";
              return {
                id: admin.id,
                sortValues: {
                  name: admin.fullName || admin.email,
                  status,
                  lastSignIn: signIn?.state === "known" ? signIn.at : null,
                  createdAt: admin.createdAt,
                },
                cells: {
                  name: (
                    <div className="max-w-64">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-medium" title={admin.fullName ?? undefined}>
                          {admin.fullName || admin.email || "Admin"}
                        </span>
                        {admin.id === me.id && <Pill tone="primary">You</Pill>}
                      </span>
                      {admin.fullName && admin.email && (
                        <span className="block truncate text-xs text-muted-foreground" title={admin.email}>
                          {admin.email}
                        </span>
                      )}
                    </div>
                  ),
                  status: <Pill tone={admin.isSuspended ? "danger" : admin.isVerified ? "success" : "warning"}>{status}</Pill>,
                  lastSignIn: <span className="whitespace-nowrap text-muted-foreground">{signInText(signIn)}</span>,
                  createdAt: <span className="whitespace-nowrap text-muted-foreground">{dateTime(admin.createdAt)}</span>,
                },
              };
            })}
          />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader
          title="Seller fee"
          description={billingLive ? "Taken from the store wallet when an order is placed." : "Taken from the store wallet when an order is delivered."}
        />
        <PanelBody>
          <Facts
            facts={[
              [
                "Fee",
                billingLive
                  ? `${fee} per seller per order on Free. None on Plus (${egp(BASIC_MONTHLY_PIASTRES)} a month) or Pro (${egp(PRO_MONTHLY_PIASTRES)} a month).`
                  : `${fee} per seller per delivered order, shipping excluded`,
              ],
              [
                "Free trial",
                billingLive ? `None. Every seller tops up at least ${egp(TOP_UP_MIN_PIASTRES)} within ${ORDER_GRACE_DAYS_NEW} days.` : `${FEE_TRIAL_DAYS} days from the seller's first store`,
              ],
              [
                "Wallets",
                <span key="wallets">
                  <Link href="/wallets" className={LINK}>
                    Store wallets
                  </Link>{" "}
                  ·{" "}
                  <Link href="/store-top-ups" className={LINK}>
                    Top-ups
                  </Link>
                </span>,
              ],
            ]}
          />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader
          title="Seller plans"
          description={`New sellers start on ${planName(DEFAULT_PLAN)}. A seller's store limit can be raised on their page; that is logged.`}
        />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={PLAN_COLUMNS}
            rows={(Object.keys(PLANS) as PlanId[]).map((id) => {
              const plan = PLANS[id];
              const features = Object.entries(FEATURE_LABELS).filter(([key]) => plan[key as keyof typeof plan]);
              return {
                id,
                cells: {
                  plan: (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                      {planName(id)}
                      {id === DEFAULT_PLAN && <Pill>Default</Pill>}
                    </span>
                  ),
                  maxStores: number(plan.maxStores),
                  aiCredits: number(aiCreditsMonthlyShown(id)),
                  emails: number(plan.emailsMonthly),
                  features: <span className="block text-xs whitespace-normal text-muted-foreground">{features.map(([, label]) => label).join(", ") || "—"}</span>,
                },
              };
            })}
          />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="Platform" description="What Tallaby has today." />
        <PanelBody>
          <Facts
            facts={[
              ["Sellers", <Link key="sellers" href="/sellers" className={LINK}>{number(data.counts.sellers)}</Link>],
              ["Stores", <Link key="stores" href="/stores" className={LINK}>{number(data.counts.stores)}</Link>],
              ["Templates shown", number(data.counts.templates)],
              ["Default template", data.defaultTemplate ? localizedText(data.defaultTemplate.name) : "None set"],
            ]}
          />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="Connected services" description="Whether each service this app needs is set. Secret values are never shown." />
        <PanelBody>
          <ul className="divide-y text-sm">
            {serviceStatus().map((service) => (
              <li key={service.name} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="font-medium">{service.name}</p>
                  <p className="text-xs text-muted-foreground">{service.detail}</p>
                  {service.urls?.map((url) => (
                    <p key={url} className="font-mono text-xs [overflow-wrap:anywhere] text-muted-foreground" dir="ltr">
                      {url}
                    </p>
                  ))}
                </div>
                <Pill tone={service.ok ? "success" : "warning"}>{service.ok ? "Set" : "Not set"}</Pill>
              </li>
            ))}
          </ul>
        </PanelBody>
      </Panel>
    </>
  );
}
